"""Draft text changes remain proposals until staff accept them."""
from datetime import datetime

from sqlalchemy import update

from . import language
from .client import default_client, request_json
from .models import Draft, Proposal
from ..db import Audit


def propose_edit(session, draft, slot, instruction, *, client=None):
    if slot not in draft.slots or not draft.slots[slot].get("value"):
        raise ValueError("Complétez le champ avant de proposer une reformulation")
    current = str(draft.slots[slot]["value"])
    masked, values = language.mask(current)
    result = request_json(client or default_client(),
        'Rewrite the selected passage following the instruction. Preserve protected markers exactly. Return {"text":""}.',
        {"passage": masked, "instruction": instruction})
    if result.get("status") == "unavailable":
        raise RuntimeError("agent_indisponible")
    replacement = language.restore(result["text"], values)
    proposal = Proposal(dossier_id=draft.dossier_id, kind="edit", target=slot,
        current={"value": current}, proposed={"value": replacement},
        source={"draft_id": draft.id, "slot": slot, "quote": current, "instruction": instruction, "anchor": "draft", "page": 1},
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
    if draft.slots[slot].get("value") != proposal.current["value"]:
        raise ValueError("Le passage a changé depuis cette proposition")
    claim = session.execute(update(Proposal).where(Proposal.id == proposal.id, Proposal.status == "pending").values(status=statuses[action]))
    if claim.rowcount != 1:
        raise ValueError("Cette proposition a déjà été traitée")
    proposed = value if action == "correct" else proposal.proposed["value"]
    if action in {"accept", "correct"}:
        if not isinstance(proposed, str) or not proposed.strip():
            raise ValueError("Texte vide")
        draft.slots = {**draft.slots, slot: {"value": proposed, "source": "révision validée par le chargé", "confirmed": True}}
        draft.status = "pending_review"
    proposal.status, proposal.actor, proposal.reason = statuses[action], actor, reason
    proposal.decided_at = datetime.now()
    session.add(Audit(actor=actor, action=action, dossier_id=proposal.dossier_id, target=f"proposal:{proposal.id}",
                      before=proposal.current["value"], after=proposed, reason=reason))
    return proposal
