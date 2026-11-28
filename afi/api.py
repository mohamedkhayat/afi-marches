"""HTTP API (JSON) + static front end. Run: uv run uvicorn afi.api:app --reload"""
import os
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import importer, live, routes_cycle, store
from .db import DateRef, Dossier, ImportBatch, make_sessionmaker
from .routes_chat import build_router
from .routes_drafts import router as drafts_router

ACTOR = "S. Ben Ali"  # shortcut: mocked user (spec: no real auth for the demo)


class Correct(BaseModel):
    value: date
    reason: str | None = None


class Commit(BaseModel):
    confirm_green: bool = True


def create_app(db_url: str | None = None, today: date | None = None) -> FastAPI:
    Session = make_sessionmaker(db_url or os.environ.get("AFI_DB", "sqlite:///afi.db"))
    fixed_today = today or (date.fromisoformat(os.environ["AFI_TODAY"]) if os.environ.get("AFI_TODAY") else None)
    app = FastAPI(title="AFI Marchés", lifespan=live.lifespan(Session, lambda: now()))
    app.add_middleware(live.PublishWrites)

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
    def confirm(id_: int, s=Depends(db)):
        d = get(s, DateRef, id_)
        store.confirm_date(s, d, ACTOR)
        return store.dossier_view(d.dossier, now())

    @app.post("/api/dates/{id_}/correct")
    def correct(id_: int, body: Correct, s=Depends(db)):
        d = get(s, DateRef, id_)
        store.correct_date(s, d, body.value, ACTOR, body.reason)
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

    app.include_router(live.router())
    app.include_router(routes_cycle.router(db, now))
    app.include_router(build_router(Session, now))
    app.include_router(drafts_router())
    static = Path(__file__).parent / "static"
    app.mount("/", StaticFiles(directory=static, html=True), name="static")
    return app


app = create_app()
