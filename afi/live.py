"""Real time (SPEC module 29): an in-process hub, the server-sent event stream and the rules tick.

Events are small, {type, id, at, actor?, summary_fr, summary_ar}; clients refetch what they display. Write routes run in
FastAPI's thread pool, so `publish` is thread-safe: each subscriber is an asyncio queue fed through its own loop."""
import asyncio
from datetime import date, datetime
import json
import os
import threading

HEARTBEAT_SECONDS = 20
LIFETIME_SECONDS = 60  # an endless stream blocks uvicorn shutdown and --reload; the page reconnects


class Hub:
    def __init__(self):
        self._subscribers = []  # (loop, queue)
        self._lock = threading.Lock()
        self.history = []  # the last events, for a client that reconnects and for tests

    def subscribe(self):
        queue = asyncio.Queue(maxsize=200)
        entry = (asyncio.get_running_loop(), queue)
        with self._lock:
            self._subscribers.append(entry)
        return entry

    def unsubscribe(self, entry):
        with self._lock:
            if entry in self._subscribers:
                self._subscribers.remove(entry)

    def publish(self, type_, id_=None, summary_fr="", summary_ar="", actor=None):
        event = {"type": type_, "id": id_, "at": datetime.now().isoformat(timespec="seconds"), "actor": actor,
                 "summary_fr": summary_fr, "summary_ar": summary_ar or summary_fr}
        with self._lock:
            self.history = (self.history + [event])[-50:]
            subscribers = list(self._subscribers)
        for loop, queue in subscribers:
            try:
                loop.call_soon_threadsafe(_offer, queue, event)
            except RuntimeError:  # the client's loop is closed: it left
                self.unsubscribe((loop, queue))
        return event


def _offer(queue, event):
    if not queue.full():  # a client that stopped reading loses events; it refetches on reconnect anyway
        queue.put_nowait(event)


HUB = Hub()


async def stream(hub=HUB):
    """`text/event-stream`: one `data:` line per event, a `ping` every HEARTBEAT_SECONDS so the page knows it is live."""
    entry = hub.subscribe()
    _, queue = entry
    try:
        yield "retry: 3000\n\n"
        yield f"event: ping\ndata: {json.dumps({'at': datetime.now().isoformat(timespec='seconds')})}\n\n"
        end = asyncio.get_running_loop().time() + LIFETIME_SECONDS
        while asyncio.get_running_loop().time() < end:
            try:
                event = await asyncio.wait_for(queue.get(), timeout=HEARTBEAT_SECONDS)
            except asyncio.TimeoutError:
                yield f"event: ping\ndata: {json.dumps({'at': datetime.now().isoformat(timespec='seconds')})}\n\n"
                continue
            yield f"data: {json.dumps(event, ensure_ascii=False, default=str)}\n\n"
    finally:
        hub.unsubscribe(entry)


# Writes that the routes do not describe themselves still tell the clients to refetch.
EVENT_OF_PATH = (("/api/dates/", "echeance"), ("/api/proposals/", "dossier"), ("/api/drafts/", "draft"),
                 ("/api/import/", "dossier"), ("/api/plan", "plan"), ("/api/alarmes", "alarme"), ("/api/contacts", "alarme"),
                 ("/api/canaux", "alarme"), ("/api/dossiers/", "dossier"), ("/api/passation/", "dossier"))


def event_type(path):
    return next((kind for prefix, kind in EVENT_OF_PATH if path.startswith(prefix)), None)


class Tick:
    """Every `AFI_TICK_SECONDS` (default 300, 0 = off) and at start-up: recompute the échéances of every dossier, publish
    those whose state changed (a date becomes late at noon, not at 8:00) and hand the échéances to the listeners
    (the alarms of module 30)."""

    def __init__(self, sessions, today, hub=HUB, listeners=()):
        self.sessions, self.today, self.hub = sessions, today, hub
        self.listeners = list(listeners)
        self.states = {}
        self._stop = threading.Event()
        self._thread = None

    def run_once(self):
        from sqlalchemy import select
        from . import store
        from .db import Dossier
        today = self.today()
        changed = []
        with self.sessions() as session:
            views = [store.dossier_view(row, today) for row in session.scalars(select(Dossier).order_by(Dossier.id))]
            for view in views:
                for row in view["echeances"]:
                    key = f"{view['id']}:{row['rule_id']}"
                    if key in self.states and self.states[key] != row["state"]:
                        changed.append((view, row))
                    self.states[key] = row["state"]
            for listener in self.listeners:
                listener(session, views, today)
            session.commit()
        for view, row in changed:
            self.hub.publish("echeance", view["id"], f"{view['ref']} : {row['label_fr']} — {_STATE_FR.get(row['state'], row['state'])}",
                             f"{view['ref']} : {row['label_ar']}")
        return changed

    def start(self):
        seconds = float(os.getenv("AFI_TICK_SECONDS", "300"))
        if seconds <= 0 or self._thread:
            return

        def loop():
            while not self._stop.is_set():
                try:
                    self.run_once()
                except Exception as error:  # a failed tick must never stop the next one
                    print("tick:", type(error).__name__, error, flush=True)
                self._stop.wait(seconds)
        self._thread = threading.Thread(target=loop, name="afi-tick", daemon=True)
        self._thread.start()

    def stop(self):
        self._stop.set()


_STATE_FR = {"late": "en retard", "soon": "proche", "ok": "dans les délais", "done": "fait"}


def today_from_env(fixed: date | None = None):
    return lambda: fixed or date.today()
