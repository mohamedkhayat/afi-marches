"""Draft text changes remain proposals until staff accept them."""
from datetime import datetime
import json
import re

from sqlalchemy import update

from . import language
from .client import default_client, request_json
from .models import Draft, Proposal
from ..db import Audit


MARKER = re.compile(r"\{\{\w+\}\}")


def modele_paragraphs(modele):
    """The modèle's text paragraphs, numbered as the letter view and the export number them (§1, §2…)."""
    from docx import Document
    from .draft import MODELES
    definitions = json.loads((MODELES / "slots.json").read_text(encoding="utf-8"))
    return [p.text for p in Document(MODELES / definitions[modele]["file"]).paragraphs
            if p.text.strip() and p.text.strip() != "PROJET À VALIDER"]


def current_text(draft, target):
    """A field's value, or a paragraph's text (its override, else the modèle's, with its {{fields}})."""
    if target.startswith("§"):
        paragraphs = modele_paragraphs(draft.modele)
        index = int(target[1:]) if target[1:].isdigit() else 0
        if not 1 <= index <= len(paragraphs):
            raise ValueError("Paragraphe inconnu")
        return str((draft.slots.get(target) or {}).get("value") or paragraphs[index - 1])
    if target not in draft.slots:
        raise ValueError("Champ inconnu")
    return draft.slots[target].get("value")


def propose_edit(session, draft, slot, instruction, *, client=None, context=None):
    """The agent proposes; the chargé accepts, corrects, refuses or regenerates. Three cases:
    an empty field gets a suggested value from the dossier and the selected documents (context);
    a filled field or a paragraph (« §3 ») is rewritten following the instruction, its {{fields}} and figures kept."""
    current = current_text(draft, slot)
    if current in (None, ""):
        result = request_json(client or default_client(),
            'Suggest the value of one field of an administrative letter from the dossier facts and documents only. '
            "A date may come from the dossier's échéances or dates even if provisional: propose it and say in \"reason\" where "
            'it comes from and that it is provisional. If nothing supports a value, return an empty text and say why in '
            '"reason". Never invent a name, an address or an amount. Write "reason" in French. Dates as dd/mm/yyyy. '
            'Return {"text":"", "reason":""}.',
            {"field": slot, "instruction": instruction, "context": context or {}})
        if result.get("status") == "unavailable":
            raise RuntimeError("agent_indisponible")
        replacement = str(result.get("text") or "").strip()
        note = str(result.get("reason") or "").strip()
        if not replacement:
            raise ValueError(note or "Aucune valeur trouvée dans le dossier ni dans les documents choisis")
    else:
        note, cite = "", None
        masked, values = language.mask(current)
        result = request_json(client or default_client(),
            'Rewrite the selected passage following the instruction. Preserve protected markers and every {{field}} '
            'placeholder exactly. Use only facts from the passage and the context documents. When the new text relies on '
            'a context document, name it in "cite" with its filename and page. Return {"text":"", "cite":{"filename":"", "page":1}}.',
            {"passage": masked, "instruction": instruction, "context": context or {}})
        if result.get("status") == "unavailable":
            raise RuntimeError("agent_indisponible")
        replacement = language.restore(result["text"], values)
        if sorted(MARKER.findall(replacement)) != sorted(MARKER.findall(current)):
            raise ValueError("La reformulation a changé les champs du modèle")
        cited = result.get("cite") if isinstance(result.get("cite"), dict) else {}
        given = {d.get("filename") for d in (context or {}).get("documents", [])}
        if cited.get("filename") in given:  # a citation of a document the agent was not given is dropped
            cite = {"filename": cited["filename"], "page": cited.get("page") if isinstance(cited.get("page"), int) else None}
    proposal = Proposal(dossier_id=draft.dossier_id, kind="edit", target=slot,
        current={"value": current}, proposed={"value": replacement},
        source={"draft_id": draft.id, "slot": slot, "quote": current or "", "instruction": instruction, "anchor": "draft", "page": 1,
                "note": note, "cite": None if current in (None, "") else cite},
        confidence_reason="ambiguity")
    session.add(proposal)
    session.flush()
    return proposal


def _num(value):
    if not isinstance(value, (int, float)):
        return str(value)
    text = f"{value:,.0f}" if float(value).is_integer() else f"{value:,.2f}"
    return text.replace(",", " ").replace(".", ",")


def propose_from_offers(session, draft, offer_ids, cdc_id=None, *, client=None):
    """Story 199: the PV d'ouverture's « plis reçus » and the evaluation report's « tableau comparatif », proposed from the
    offers already joined to the dossier (and the cahier's published criteria). Proposals only: the chargé accepts,
    corrects or refuses each one; the attribution is never proposed."""
    from .checks import compare_offers
    from .extract import extract_offers
    made = []

    def propose(slot, text, note):
        proposal = Proposal(dossier_id=draft.dossier_id, kind="edit", target=slot, current={"value": current_text(draft, slot)},
                            proposed={"value": text}, confidence_reason="ambiguity",
                            source={"draft_id": draft.id, "slot": slot, "quote": "", "instruction": note, "anchor": "draft",
                                    "page": 1, "note": note, "offer_ids": list(offer_ids)})
        session.add(proposal)
        made.append(proposal)

    if not offer_ids:
        raise ValueError("Choisissez les offres jointes au dossier")
    if "plis_recus" in draft.slots:
        offers = extract_offers(offer_ids, session=session, client=client)
        lines = [f"{o['supplier_label']} : {_num(o['prices'].get('TTC'))} TND TTC" if o.get("prices", {}).get("TTC") is not None
                 else o["supplier_label"] for o in offers]
        propose("plis_recus", f"{len(offers)} pli(s) reçu(s) : " + " ; ".join(lines) + ".",
                "Lu dans les offres jointes (libellé et prix TTC cités) : à vérifier contre les plis physiques")
    if "tableau_comparatif" in draft.slots:
        if cdc_id is None:
            raise ValueError("Choisissez aussi le cahier des charges : la notation suit ses critères publiés")
        result = compare_offers(cdc_id, offer_ids, session=session, client=client)
        rows = [f"{r['supplier_label']} : " + ", ".join(f"{n} {_num(v) if v is not None else '—'}" for n, v in r["notes"].items())
                + f" ; total {_num(r['total'])}/100" for r in result.get("table", [])]
        if not rows:
            raise ValueError("Aucune offre notée sur les critères publiés")
        propose("tableau_comparatif", "\n".join(rows),
                "Notation sur les critères et pondérations publiés (proposition) : la commission note, classe et décide")
    if not made:
        raise ValueError("Ce modèle n'a pas de champ à remplir depuis les offres")
    session.flush()
    return made


def decide(session, proposal, action, actor, value=None, reason=None):
    statuses = {"accept": "accepted", "correct": "corrected", "refuse": "refused", "regenerate": "regenerated"}
    if proposal.status != "pending":
        raise ValueError("Cette proposition a déjà été traitée")
    draft = session.get(Draft, proposal.source["draft_id"])
    slot = proposal.source["slot"]
    if current_text(draft, slot) != proposal.current["value"]:
        raise ValueError("Le passage a changé depuis cette proposition")
    claim = session.execute(update(Proposal).where(Proposal.id == proposal.id, Proposal.status == "pending").values(status=statuses[action]))
    if claim.rowcount != 1:
        raise ValueError("Cette proposition a déjà été traitée")
    proposed = value if action == "correct" else proposal.proposed["value"]
    if action in {"accept", "correct"}:
        if not isinstance(proposed, str) or not proposed.strip():
            raise ValueError("Texte vide")
        if slot.startswith("§") and sorted(MARKER.findall(proposed)) != sorted(MARKER.findall(proposal.current["value"])):
            raise ValueError("Gardez les champs du modèle ({{…}}) dans le paragraphe")
        draft.slots = {**draft.slots, slot: {"value": proposed, "source": "révision validée par le chargé", "confirmed": True}}
        draft.status = "pending_review"
    proposal.status, proposal.actor, proposal.reason = statuses[action], actor, reason
    proposal.decided_at = datetime.now()
    session.add(Audit(actor=actor, action=action, dossier_id=proposal.dossier_id, target=f"proposal:{proposal.id}",
                      before=proposal.current["value"], after=proposed, reason=reason))
    return proposal
