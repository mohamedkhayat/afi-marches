"""HTTP API (JSON) + static front end. Run: uv run uvicorn afi.api:app --reload"""
import os
import threading
from datetime import date
from pathlib import Path

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import routes_health, routes_models
from . import alarmes, alerts, importer, live, routes_alarmes, routes_cycle, routes_dashboard, routes_plan, routes_sweep, store, suivi_execution, sweep, transmissions, veille, library
from .agent import legal
from .db import DateRef, Dossier, ImportBatch, make_sessionmaker
from .routes_chat import build_router
from .routes_drafts import router as drafts_router

ACTOR = "S. Ben Ali"  # shortcut: mocked user (spec: no real auth for the demo)


class Correct(BaseModel):
    value: date
    reason: str | None = None


class Commit(BaseModel):
    confirm_green: bool = True


DATE_KINDS_FR = {"opening": "date d'ouverture", "eval_sent": "envoi pour évaluation", "eval_received": "réception du rapport",
                 "signature": "signature", "tunepsInsertion": "publication TUNEPS"}


def create_app(db_url: str | None = None, today: date | None = None) -> FastAPI:
    Session = make_sessionmaker(db_url or os.environ.get("AFI_DB", "sqlite:///afi.db"))
    fixed_today = today or (date.fromisoformat(os.environ["AFI_TODAY"]) if os.environ.get("AFI_TODAY") else None)
    tick = live.Tick(Session, lambda: fixed_today or date.today(), listeners=[alarmes.on_tick, sweep.on_tick, veille.on_tick])

    @asynccontextmanager
    async def lifespan(app):
        tick.start()  # recompute the échéances every AFI_TICK_SECONDS (module 29)
        threading.Thread(target=legal.warm, name="afi-embeddings", daemon=True).start()  # first question not slow
        yield
        tick.stop()

    app = FastAPI(title="AFI Marchés", lifespan=lifespan)
    app.state.tick = tick

    @app.middleware("http")
    async def announce(request: Request, call_next):
        """After a successful write, tell every open screen to refetch (a route may already have said it better)."""
        response = await call_next(request)
        kind = live.event_type(request.url.path)
        if request.method != "GET" and kind and response.status_code < 400 and not getattr(request.state, "announced", False):
            live.HUB.publish(kind, None, "Mise à jour", "تحديث", ACTOR)
        return response

    @app.get("/api/stream")
    async def stream():
        return StreamingResponse(live.stream(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

    def db():
        with Session() as s:
            yield s

    def now() -> date:
        return fixed_today or date.today()

    def get(s, model, id_):
        obj = s.get(model, id_)
        if not obj:
            raise HTTPException(404, "introuvable")
        return obj

    @app.get("/api/portfolio")
    def portfolio(s=Depends(db)):
        return store.portfolio(s, now())

    @app.get("/api/dossiers/{id_}")
    def dossier(id_: int, s=Depends(db)):
        return store.dossier_view(get(s, Dossier, id_), now())

    @app.get("/api/dossiers/{id_}/history")
    def history(id_: int, s=Depends(db)):
        get(s, Dossier, id_)
        return store.history(s, id_)

    @app.post("/api/dates/{id_}/confirm")
    def confirm(id_: int, request: Request, s=Depends(db)):
        d = get(s, DateRef, id_)
        store.confirm_date(s, d, ACTOR)
        label = DATE_KINDS_FR.get(d.kind, d.kind)
        live.HUB.publish("dossier", d.dossier_id, f"{d.dossier.ref} : {label} confirmée par {ACTOR}", d.dossier.ref, ACTOR)
        request.state.announced = True
        return store.dossier_view(d.dossier, now())

    @app.post("/api/dates/{id_}/correct")
    def correct(id_: int, body: Correct, request: Request, s=Depends(db)):
        d = get(s, DateRef, id_)
        store.correct_date(s, d, body.value, ACTOR, body.reason)
        label = DATE_KINDS_FR.get(d.kind, d.kind)
        live.HUB.publish("dossier", d.dossier_id, f"{d.dossier.ref} : {label} corrigée par {ACTOR}", d.dossier.ref, ACTOR)
        request.state.announced = True
        return store.dossier_view(d.dossier, now())

    @app.post("/api/import/preview")
    async def import_preview(file: UploadFile, s=Depends(db)):
        try:
            p = importer.preview(await file.read(), now())
        except KeyError:
            raise HTTPException(422, f"feuille « {importer.SHEET} » introuvable dans ce fichier")
        b = ImportBatch(filename=file.filename or "tracker.xlsx", preview=p)
        s.add(b)
        s.commit()
        return {"id": b.id, **p}

    @app.post("/api/import/{id_}/commit")
    def import_commit(id_: int, body: Commit = Commit(), s=Depends(db)):
        try:
            return store.commit_import(s, get(s, ImportBatch, id_), ACTOR, body.confirm_green)
        except ValueError as e:
            raise HTTPException(409, str(e))

    app.include_router(routes_cycle.router(db, now))
    app.include_router(routes_alarmes.router(db, now))
    app.include_router(routes_plan.router(db, now))
    app.include_router(routes_dashboard.router(db, now))
    app.include_router(routes_sweep.router(db, now))
    app.include_router(transmissions.router(db))
    app.include_router(veille.router(db, now))
    app.include_router(alerts.router(db, now))
    app.include_router(routes_models.router())
    app.include_router(routes_health.router(db, now))
    app.include_router(library.router(db, now))
    app.include_router(suivi_execution.router(db, now))
    app.include_router(build_router(Session, now))
    app.include_router(drafts_router())
    static = Path(__file__).parent / "static"
    app.mount("/", StaticFiles(directory=static, html=True), name="static")
    return app


app = create_app()
