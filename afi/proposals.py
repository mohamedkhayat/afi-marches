"""Human decisions on extracted dates, with conflict checks and audit records."""
from datetime import date, datetime

from sqlalchemy import select, update

from .agent.models import Proposal
from .db import Audit, DateRef


def view(proposal):
    return {key: getattr(proposal, key) for key in (
        "id", "dossier_id", "document_id", "kind", "target", "current", "proposed",
        "source", "confidence_reason", "status", "actor", "reason")}


def propose_date(session, document, kind, value, quote, page, confidence_reason):
    prior = session.scalar(select(Proposal).where(
        Proposal.document_id == document.id, Proposal.target == kind, Proposal.status == "pending",
        Proposal.proposed == {"value": value}))
    if prior:
        return prior
    reference = session.scalar(select(DateRef).where(DateRef.dossier_id == document.dossier_id, DateRef.kind == kind))
    anchor = next(p.get("anchor", "page") for p in document.pages if p["page"] == page)
    source = {"document_id": document.id, "page": page, "quote": quote, "anchor": anchor}
    created = reference is None
    if created:
        reference = DateRef(dossier_id=document.dossier_id, kind=kind, value=date.fromisoformat(value),
                            raw=value, confirmed=False, source=f"Document {document.id}, p. {page}", doubt="À confirmer")
        session.add(reference)
        session.flush()
    proposal = Proposal(dossier_id=document.dossier_id, document_id=document.id, kind="date_reference", target=kind,
                        current={"value": reference.value.isoformat() if reference.value else None,
                                 "date_id": reference.id, "confirmed": reference.confirmed},
                        proposed={"value": value}, source=source, confidence_reason=confidence_reason)
    proposal.current = {**proposal.current, "created": created}
    session.add(proposal)
    session.flush()
    return proposal


def decide(session, proposal, action, actor, value=None, reason=None):
    if proposal.kind == "edit":
        from .agent import edit
        return edit.decide(session, proposal, action, actor, value, reason)
    statuses = {"accept": "accepted", "correct": "corrected", "refuse": "refused", "regenerate": "regenerated"}
    status = statuses[action]
    if proposal.status == status and action != "correct":
        return proposal
    if proposal.status != "pending":
        raise ValueError("Cette proposition a déjà été traitée")
    chosen = date.fromisoformat(value or proposal.proposed["value"]) if action in {"accept", "correct"} else None
    reference = session.get(DateRef, proposal.current["date_id"])
    if chosen and ((reference.value.isoformat() if reference.value else None) != proposal.current["value"]
                   or reference.confirmed != proposal.current["confirmed"]):
        raise ValueError("La date a changé depuis cette proposition. Relisez le dossier.")
    claimed = session.execute(update(Proposal).where(Proposal.id == proposal.id, Proposal.status == "pending").values(status=status))
    if claimed.rowcount != 1:
        raise ValueError("Cette proposition a déjà été traitée")
    before = reference.value.isoformat() if reference.value else None
    if action == "refuse" and proposal.current.get("created") and not reference.confirmed and before == proposal.current["value"]:
        reference.value = None
        reference.doubt = "Extraction refusée"
    if chosen:
        reference.value = chosen
        reference.confirmed = True
        reference.corrected = action == "correct"
        reference.doubt = None
        reference.source = (f"Document {proposal.document_id}, p. {proposal.source['page']}"
                            if proposal.document_id else "Correction confirmée dans la conversation")
        reference.decided_by, reference.decided_at = actor, datetime.now()
        reference.reason = (reason or "").strip() or None
    proposal.status, proposal.actor, proposal.reason = status, actor, (reason or "").strip() or None
    proposal.decided_at = datetime.now()
    session.add(Audit(actor=actor, action=action, dossier_id=proposal.dossier_id, target=f"proposal:{proposal.id}",
                      before=before, after=chosen.isoformat() if chosen else status, reason=proposal.reason))
    return proposal


def correct_from_conversation(session, dossier, kind, value, message, actor):
    chosen = date.fromisoformat(value)
    spellings = {chosen.isoformat(), chosen.strftime("%d/%m/%Y"), chosen.strftime("%d-%m-%Y")}
    if not any(spelling in message for spelling in spellings):
        raise ValueError("La date corrigée doit figurer dans votre message")
    reference = session.scalar(select(DateRef).where(DateRef.dossier_id == dossier.id, DateRef.kind == kind))
    if reference is None:
        raise ValueError("La date à corriger est absente du dossier")
    proposal = Proposal(dossier_id=dossier.id, kind="date_reference", target=kind,
        current={"value": reference.value.isoformat() if reference.value else None,
                 "date_id": reference.id, "confirmed": reference.confirmed},
        proposed={"value": value}, source={"page": 1, "quote": message, "anchor": "conversation"},
        confidence_reason="none")
    session.add(proposal)
    session.flush()
    return decide(session, proposal, "correct", actor, value, "Correction explicite dans la conversation")
