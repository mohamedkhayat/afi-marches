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
