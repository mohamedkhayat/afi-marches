"""Real time (module 29): an in-process publisher, the SSE stream and the rules tick.

Events are small, clients refetch what they display. Every successful write under /api publishes one,
so the write flows (A's and B's) need no change.
"""
import asyncio
import json
import os
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from . import store

HEARTBEAT_S = 20
LIFETIME_S = 60  # an open stream blocks uvicorn shutdown and --reload; the browser reconnects in 3 s
_subs: set[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = set()
QUIET = ("/preview", "/transcribe", "/api/agent/ask")  # writes nothing a screen shows


def publish(type_: str, id_=None, summary_fr: str = "", summary_ar: str = "", actor: str | None = None) -> dict:
    ev = dict(type=type_, id=id_, at=datetime.now().isoformat(timespec="seconds"), actor=actor,
              summary_fr=summary_fr, summary_ar=summary_ar)
    for loop, q in list(_subs):
        loop.call_soon_threadsafe(q.put_nowait, ev)  # safe from the threadpool and the loop alike
    return ev


def kind_of(path: str) -> str:
    if "/plan" in path:
        return "plan"
    if any(k in path for k in ("/alarmes", "/contacts", "/canaux")):
        return "alarme"
    if "/drafts" in path or "/modeles" in path:
        return "draft"
    return "dossier"


class PublishWrites:
    """ASGI middleware: a 2xx POST/PUT/PATCH/DELETE under /api announces a change."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD", "OPTIONS") \
                or not scope["path"].startswith("/api/") or any(q in scope["path"] for q in QUIET):
            return await self.app(scope, receive, send)
        status = {}

        async def wrapped(msg):
            if msg["type"] == "http.response.start":
                status["code"] = msg["status"]
            await send(msg)

        await self.app(scope, receive, wrapped)
        if status.get("code", 500) < 400:
            publish(kind_of(scope["path"]), scope["path"], "Modification enregistrée", "تم تسجيل تعديل")


def snapshot(s, today) -> dict[str, tuple]:
    return {i["ref"]: (i["state"], (i["next"] or {}).get("rule_id"), (i["next"] or {}).get("due"))
            for i in store.portfolio(s, today)["items"]}


def changes(before: dict, after: dict) -> list[str]:
    return [ref for ref, v in after.items() if before.get(ref) != v]


def tick(Session, now, last: dict | None) -> dict:
    """Recompute échéances and publish what moved since the last tick (nothing on the first one)."""
    with Session() as s:
        snap = snapshot(s, now())
    for ref in changes(last, snap) if last is not None else []:
        state = snap[ref][0]
        publish("echeance", ref, f"{ref} : échéance {state}", f"{ref} : تغيّر الأجل")
    return snap


def lifespan(Session, now):
    seconds = int(os.environ.get("AFI_TICK_SECONDS", "300"))

    async def loop():
        last = None
        while True:
            try:
                last = await asyncio.to_thread(tick, Session, now, last)
            except Exception as e:  # a failed tick must not stop the next ones
                print(f"tick: {e!r}")
            await asyncio.sleep(seconds)

    @asynccontextmanager
    async def span(app):
        task = asyncio.create_task(loop())
        yield
        task.cancel()

    return span


def router() -> APIRouter:
    r = APIRouter()

    @r.get("/api/stream")
    async def stream(request: Request):
        q: asyncio.Queue = asyncio.Queue()
        sub = (asyncio.get_running_loop(), q)
        _subs.add(sub)

        async def events():
            try:
                yield 'retry: 3000\ndata: {"type": "ping"}\n\n'  # online at once
                end = asyncio.get_running_loop().time() + LIFETIME_S
                while asyncio.get_running_loop().time() < end and not await request.is_disconnected():
                    try:
                        ev = await asyncio.wait_for(q.get(), HEARTBEAT_S)
                    except asyncio.TimeoutError:
                        ev = dict(type="ping", at=datetime.now().isoformat(timespec="seconds"))
                    yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"
            finally:
                _subs.discard(sub)

        return StreamingResponse(events(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

    return r
