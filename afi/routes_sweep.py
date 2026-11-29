"""Morning sweep routes (SPEC module 14): run it now, read the last run's trace, the « Brouillons prêts » inbox,
approve or dismiss a prepared draft. Nothing here sends, signs or notifies anything."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import live, sweep

ACTOR = "S. Ben Ali"


class Dismissal(BaseModel):
    reason: str | None = Field(None, max_length=2000)


def router(db, now):
    r = APIRouter(prefix="/api")

    @r.post("/sweep/run")
    def run(s=Depends(db)):
        result = sweep.run_view(sweep.run_sweep(s, now(), trigger="bouton", hub=live.HUB))
        s.commit()
        return {"run": result, "inbox": sweep.inbox(s)}

    @r.get("/sweep/latest")
    def latest(s=Depends(db)):
        row = s.scalar(select(sweep.SweepRun).order_by(sweep.SweepRun.id.desc()))
        return {"run": sweep.run_view(row) if row else None, "inbox": sweep.inbox(s)}

    def decision(verb):
        def handler(id: int, body: Dismissal = Dismissal(), s=Depends(db)):
            try:
                link = sweep.decide(s, id, verb, ACTOR, body.reason)
            except LookupError as error:
                raise HTTPException(404, str(error)) from error
            except ValueError as error:
                raise HTTPException(409, str(error)) from error
            s.commit()
            return {"status": link.status, "inbox": sweep.inbox(s)}
        return handler

    r.add_api_route("/drafts/{id}/approve", decision("approve"), methods=["POST"])
    r.add_api_route("/drafts/{id}/dismiss", decision("dismiss"), methods=["POST"])
    return r
