"""Routes for procedure check, passation, execution and DG ranking (workstream A). Thin: the logic is in pure modules."""
from datetime import date

from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import criteria, dg, execution, passation, procedure, rules, simulate, store
from .db import Dossier

ACTOR = "S. Ben Ali"  # shortcut: mocked user, as afi.api.ACTOR (spec: no real auth for the demo)


class ProcedureCheck(BaseModel):
    category: str
    amount_ttc: float = Field(ge=0)


class Need(BaseModel):
    object: str
    category: str | None = None
    amount_ttc: float | None = Field(None, ge=0)
    lots: int | None = None
    urgent: bool = False


class Event(BaseModel):
    kind: str
    value: date
    decision: str | None = None


class Simulation(BaseModel):
    meeting: date


class CriteriaCheck(BaseModel):
    cdc_id: int
    report_id: int


class OffersCheck(BaseModel):
    cdc_id: int
    offer_ids: list[int]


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

    @r.post("/passation/dossiers")
    def create_dossier(body: Need, s=Depends(db)):
        """The chargé keeps the prepared need: a programmé dossier with its plan date (provisional) and estimate."""
        need = body.model_dump()
        if need["category"] not in procedure.THRESHOLDS or need["amount_ttc"] is None:
            raise HTTPException(422, "nature et montant estimé requis")
        dos = store.create_from_need(s, need, passation.prepare(need, now()), ACTOR, now())
        return {"id": dos.id, "ref": dos.ref}

    @r.post("/dossiers/{id_}/events")
    def record(id_: int, body: Event, s=Depends(db)):
        dos = s.get(Dossier, id_)
        if not dos:
            raise HTTPException(404, "introuvable")
        try:
            store.record_event(s, dos, body.kind, body.value, body.decision, ACTOR, now())
        except ValueError as e:
            raise HTTPException(422, str(e))
        return store.dossier_view(dos, now())

    @r.post("/execution/analyse")
    def analyse(body: Marche):
        return execution.analyse(body.model_dump(by_alias=True), now())

    @r.post("/dossiers/{id_}/checks/criteria")
    def check_criteria(id_: int, body: CriteriaCheck):
        try:
            return criteria.check_criteria(body.cdc_id, body.report_id)
        except ImportError:  # B's extraction not merged yet
            raise HTTPException(503, "agent indisponible : extraction des critères non disponible")

    @r.post("/dossiers/{id_}/checks/offers")
    def check_offers(id_: int, body: OffersCheck):
        try:
            from .agent.extract import extract_criteria, extract_offers  # workstream B
        except ImportError:
            raise HTTPException(503, "agent indisponible : extraction des offres non disponible")
        return criteria.score_offers(extract_criteria(body.cdc_id), extract_offers(body.offer_ids))

    def views(s):
        today = now()
        return [store.dossier_view(d, today) for d in s.scalars(select(Dossier).order_by(Dossier.id))]

    DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    @r.get("/referentiel.docx")
    def referentiel_docx():
        """Stories 126–127: the delay reference as a Word document generated from the rules."""
        from . import referentiel as ref
        return Response(ref.referentiel_docx(now()), media_type=DOCX,
                        headers={"Content-Disposition": f'attachment; filename="referentiel-delais-{now()}.docx"'})

    @r.get("/simulate.docx")
    def simulation_docx(meeting: date, s=Depends(db)):
        """Story 125: the simulation saved as a dated document (assumptions, rules used, results)."""
        from . import referentiel as ref
        return Response(ref.simulation_docx(simulate.simulate(views(s), meeting, now())), media_type=DOCX,
                        headers={"Content-Disposition": f'attachment; filename="simulation-reunion-{meeting}.docx"'})

    @r.get("/referentiel")
    def referentiel():
        """Delay reference (§13.2 #4), generated from the same rules the engine computes with."""
        return list(rules.RULES.values())

    @r.get("/dg/critical")
    def critical(s=Depends(db)):
        return dg.critical(views(s))

    @r.get("/dg/synthese")
    def synthese(format: str = "docx", s=Depends(db)):
        """« Synthèse pour la DG » (story 150): B's synthese_dg modèle filled from the ranking, marked PROJET À VALIDER."""
        from .agent import draft  # B's modèle filler
        if format not in ("docx", "pdf"):
            raise HTTPException(422, "format : docx ou pdf")
        today = now()
        row = SimpleNamespace(modele="synthese_dg", slots=dg.synthese(dg.critical(views(s)), today), status="pending_review")
        try:
            content = draft.export(row, format)
        except RuntimeError as e:  # PDF needs Word or LibreOffice on the server
            raise HTTPException(503, str(e))
        mime = "application/pdf" if format == "pdf" else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        return Response(content, media_type=mime, headers={"Content-Disposition": f'attachment; filename="synthese-dg-{today}.{format}"'})

    @r.post("/simulate")
    def simulation(body: Simulation, s=Depends(db)):
        return simulate.simulate(views(s), body.meeting, now())

    return r
