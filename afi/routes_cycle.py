"""Routes for procedure check, passation, execution and DG ranking (workstream A). Thin: the logic is in pure modules."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import dg, execution, passation, procedure, store
from .db import Dossier


class ProcedureCheck(BaseModel):
    category: str
    amount_ttc: float = Field(ge=0)


class Need(BaseModel):
    object: str
    category: str | None = None
    amount_ttc: float | None = Field(None, ge=0)
    lots: int | None = None
    urgent: bool = False


class Suspension(BaseModel):
    from_: date = Field(alias="from")
    to: date


class Marche(BaseModel):
    start: date
    duration_days: int = Field(gt=0)
    physical_pct: float = Field(ge=0, le=100)
    amount_ttc: float = Field(gt=0)
    penalty_per_day: float = Field(ge=0)
    penalty_cap: float = Field(ge=0)
    paid_ttc: float | None = Field(None, ge=0)
    suspensions: list[Suspension] = []
    difficulties: list[str] = []


def router(db, now) -> APIRouter:
    """db: the app's session dependency; now: its frozen-or-real today."""
    r = APIRouter(prefix="/api")

    @r.post("/procedure/check")
    def check(body: ProcedureCheck):
        if body.category not in procedure.THRESHOLDS:
            raise HTTPException(422, f"catégorie inconnue : {body.category}")
        return procedure.check_procedure(body.category, body.amount_ttc)

    @r.post("/passation/prepare")
    def prepare(body: Need):
        if body.category and body.category not in procedure.THRESHOLDS:
            raise HTTPException(422, f"catégorie inconnue : {body.category}")
        return passation.prepare(body.model_dump(), now())

    @r.post("/execution/analyse")
    def analyse(body: Marche):
        return execution.analyse(body.model_dump(by_alias=True), now())

    @r.get("/dg/critical")
    def critical(s=Depends(db)):
        today = now()
        return dg.critical([store.dossier_view(d, today) for d in s.scalars(select(Dossier).order_by(Dossier.id))])

    return r
