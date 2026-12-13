"""Administration › Modèles: Amine's model providers (local, private or Tailscale only), their keys, and which model each role uses.
Keys are kept outside the repository (agent/providers.py) and never sent back whole. Same shapes as Dalila's agent de l'AFI page."""
import time

from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from .agent import providers
from .agent.client import ModelClient, Settings


def router():
    r = APIRouter(prefix="/api/modeles")

    @r.get("")
    def overview():
        return providers.overview()

    @r.post("/fournisseurs")
    def save(body: dict):
        try:
            return providers.upsert(body)
        except ValueError as e:
            raise HTTPException(422, str(e))

    @r.delete("/fournisseurs/{pid}")
    def remove(pid: str):
        try:
            providers.delete(pid)
        except KeyError:
            raise HTTPException(404, "fournisseur inconnu")
        return providers.overview()

    @r.get("/fournisseurs/{pid}/liste")
    async def models(pid: str):
        try:
            return await run_in_threadpool(providers.list_models, pid)
        except KeyError:
            raise HTTPException(404, "fournisseur inconnu")

    @r.post("/activer")
    def activate(body: dict):
        try:
            return providers.activate(str(body.get("provider") or providers.ENV_ID), body.get("models") or {})
        except KeyError:
            raise HTTPException(404, "fournisseur inconnu")
        except ValueError as e:
            raise HTTPException(422, str(e))

    @r.post("/essai")
    async def trial(body: dict | None = None):
        """One short question to the chosen model. On the team's GPU the client checks /running first and never swaps out
        someone else's model: a busy GPU comes back as « GPU occupé », not as a load."""
        settings = Settings()
        role = (body or {}).get("role") or "main"
        model = {"main": settings.model, "judge": settings.judge, "ocr": settings.ocr}.get(role, settings.model)
        t0 = time.perf_counter()
        res = await run_in_threadpool(lambda: ModelClient(settings).complete([{"role": "user", "content": "Réponds seulement : OK"}], model=model))
        ms = round((time.perf_counter() - t0) * 1000)
        if res.status == "ok":
            return {"ok": True, "model": model, "ms": ms, "reponse": res.text[:200]}
        return {"ok": False, "model": model, "ms": ms, "error": {"gpu_busy": "GPU occupé par un autre travail", "missing_api_key": "clé manquante",
                                                                  "endpoint_not_private": "adresse non privée"}.get(res.code, res.code)}

    return r
