"""GET /api/dashboard (SPEC module 27): the Tableau de bord for a role."""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select

from . import alarmes, dashboard, dg, plan, store
from .agent.models import Draft
from .db import Dossier

USERS = {"charge": "S. Ben Ali", "chef_service": "Chef du service des marchés", "dg": "Directeur Général"}


def router(db, now):
    r = APIRouter(prefix="/api")

    @r.get("/dashboard")
    def board(role: str = "charge", s=Depends(db)):
        today = now()
        dossiers = list(s.scalars(select(Dossier).order_by(Dossier.id)))
        views = [store.dossier_view(row, today) for row in dossiers]
        refs = {row.id: row.ref for row in dossiers}
        version = plan.current(s, today.year)
        plan_rows = plan.execution_du_plan([plan.ligne_dict(row) for row in version.lignes], views, today) if version else []
        outbox = [alarmes.view(row) for row in s.scalars(select(alarmes.Alarme).order_by(alarmes.Alarme.created_at.desc()))]
        drafts = [{"id": row.id, "dossier_id": row.dossier_id, "ref": refs.get(row.dossier_id, "?"), "modele": row.modele,
                   "created_at": row.created_at.isoformat(timespec="seconds") if row.created_at else None}
                  for row in s.scalars(select(Draft).where(Draft.status == "pending_review").order_by(Draft.created_at.desc()))]
        since = (datetime.now() - timedelta(hours=24)).isoformat(timespec="seconds")  # the alarms of the last 24 hours
        return dashboard.dashboard(views, dg.critical(views), plan_rows, outbox, drafts, role, USERS.get(role, USERS["charge"]),
                                   today, since)

    return r
