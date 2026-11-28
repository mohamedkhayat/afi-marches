"""Transmissions to the commissions (BF10, story 113): each sending of a dossier to a commission recorded with its date and
pieces, a return as incomplete with its reserves, the complete resending and the avis received. A log kept by people:
the app records what happened, it never transmits anything itself. A « complete » resending is when art. 72's 20 days start."""
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import JSON, Date, DateTime, ForeignKey, String, Text, select
from sqlalchemy.orm import Mapped, mapped_column

from .db import Audit, Base, Dossier

KINDS = {"envoi": "Dossier transmis", "retour_incomplet": "Retourné incomplet (réserves)", "renvoi_complet": "Renvoyé complet",
         "avis": "Avis reçu"}
ACTOR = "S. Ben Ali"


class Transmission(Base):
    __tablename__ = "transmission"
    id: Mapped[int] = mapped_column(primary_key=True)
    dossier_id: Mapped[int] = mapped_column(ForeignKey("dossier.id"))
    commission: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(20))
    on: Mapped[date] = mapped_column(Date)
    pieces: Mapped[list] = mapped_column(JSON, default=list)
    reserves: Mapped[str | None] = mapped_column(Text)
    decision: Mapped[str | None] = mapped_column(String(60))
    actor: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


class TransmissionIn(BaseModel):
    commission: str = Field(min_length=1, max_length=120)
    kind: str
    on: date
    pieces: list[str] = Field(default_factory=list)
    reserves: str | None = Field(None, max_length=4000)
    decision: str | None = Field(None, max_length=60)


def view(row):
    out = {"id": row.id, "commission": row.commission, "kind": row.kind, "label": KINDS[row.kind], "on": row.on.isoformat(),
           "pieces": row.pieces, "reserves": row.reserves, "decision": row.decision, "actor": row.actor}
    if row.kind in ("envoi", "renvoi_complet"):  # art. 72: the avis is due 20 days after a complete dossier is received
        out["avis_attendu"] = (row.on + timedelta(days=20)).isoformat()
    return out


def record(session, dossier, body, actor=ACTOR):
    if body.kind not in KINDS:
        raise ValueError("Type de transmission inconnu : " + ", ".join(KINDS))
    if body.kind == "retour_incomplet" and not (body.reserves or "").strip():
        raise ValueError("Un retour incomplet s'enregistre avec ses réserves")
    history = list(session.scalars(select(Transmission).where(Transmission.dossier_id == dossier.id, Transmission.commission == body.commission)))
    if body.kind != "envoi" and not history:
        raise ValueError("Enregistrez d'abord la transmission du dossier à cette commission")
    if history and body.on < max(row.on for row in history):
        raise ValueError("La date précède le dernier échange avec cette commission")
    row = Transmission(dossier_id=dossier.id, commission=body.commission, kind=body.kind, on=body.on, pieces=body.pieces,
                       reserves=body.reserves, decision=body.decision, actor=actor)
    session.add(row)
    session.add(Audit(actor=actor, action="transmission", dossier_id=dossier.id, target=f"transmission:{body.kind}",
                      after=f"{body.commission} · {body.on.isoformat()}", reason=body.reserves))
    session.flush()
    return row


def router(db):
    r = APIRouter(prefix="/api")

    def dossier_or_404(s, id_):
        dossier = s.get(Dossier, id_)
        if dossier is None:
            raise HTTPException(404, "Dossier introuvable")
        return dossier

    @r.get("/dossiers/{id_}/transmissions")
    def transmissions(id_: int, s=Depends(db)):
        dossier_or_404(s, id_)
        rows = s.scalars(select(Transmission).where(Transmission.dossier_id == id_).order_by(Transmission.on, Transmission.id))
        return {"kinds": KINDS, "items": [view(row) for row in rows]}

    @r.post("/dossiers/{id_}/transmissions")
    def add(id_: int, body: TransmissionIn, s=Depends(db)):
        dossier = dossier_or_404(s, id_)
        try:
            row = record(s, dossier, body)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        s.commit()
        return view(row)

    return r
