"""Execution data saved per lot (story 85, workstream A): the ordre de service de commencement, the delay, the
avancement physique, the amount paid by décomptes, the penalty clause and the ordres d'arrêt / de reprise. A person
enters or confirms every value; the analysis is execution.analyse on what was saved, never on an example."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import JSON, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from . import execution
from .db import Audit, Base, Dossier, Lot
from .routes_cycle import ACTOR, Marche


class LotExecution(Base):
    __tablename__ = "lot_execution"
    id: Mapped[int] = mapped_column(primary_key=True)
    lot_id: Mapped[int] = mapped_column(ForeignKey("lot.id"), unique=True)
    data: Mapped[dict] = mapped_column(JSON)
    updated_by: Mapped[str] = mapped_column(String(80))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


def summary(data):
    """One readable line for the audit log."""
    return (f"OS du {data['start']} · {data['duration_days']} j · avancement {data['physical_pct']} % · "
            f"pénalité {data['penalty_per_day'] * 1000:g} ‰/j plafonnée à {data['penalty_cap'] * 100:g} % · "
            f"{len(data.get('suspensions') or [])} arrêt(s)")


def lot_view(s, lot, today):
    row = s.query(LotExecution).filter_by(lot_id=lot.id).one_or_none()
    out = {"lot_id": lot.id, "num": lot.num, "attributaire": lot.attributaire, "amount": lot.amount, "saved": None, "analysis": None}
    if row:
        out["saved"] = {**row.data, "updated_by": row.updated_by, "updated_at": row.updated_at.isoformat(timespec="minutes")}
        out["analysis"] = execution.analyse(Marche.model_validate(row.data).model_dump(by_alias=True), today)
    return out


def router(db, now) -> APIRouter:
    r = APIRouter(prefix="/api")

    @r.get("/dossiers/{id_}/execution")
    def dossier_execution(id_: int, s=Depends(db)):
        dossier = s.get(Dossier, id_)
        if dossier is None:
            raise HTTPException(404, "Dossier introuvable")
        return {"phase_execution": any(d.kind == "signature" and d.value for d in dossier.dates),
                "lots": [lot_view(s, lot, now()) for lot in dossier.lots]}

    @r.put("/lots/{lot_id}/execution")
    def save(lot_id: int, body: Marche, s=Depends(db)):
        lot = s.get(Lot, lot_id)
        if lot is None:
            raise HTTPException(404, "Lot introuvable")
        data = body.model_dump(mode="json", by_alias=True)
        row = s.query(LotExecution).filter_by(lot_id=lot_id).one_or_none()
        before = row.data if row else None
        if row:
            row.data, row.updated_by, row.updated_at = data, ACTOR, datetime.now()
        else:
            s.add(LotExecution(lot_id=lot_id, data=data, updated_by=ACTOR))
        s.add(Audit(actor=ACTOR, action="execution", dossier_id=lot.dossier_id, target=f"lot {lot.num} : suivi d'exécution",
                    before=None if before is None else summary(before), after=summary(data)))
        s.commit()
        return lot_view(s, lot, now())

    return r
