"""Real time (module 29): writes announce themselves, the tick publishes only what moved."""
import asyncio

from afi import live


def listen():
    loop = asyncio.new_event_loop()
    q = asyncio.Queue()
    live._subs.add((loop, q))

    def drain():
        loop.run_until_complete(asyncio.sleep(0))  # run the call_soon_threadsafe callbacks
        out = []
        while not q.empty():
            out.append(q.get_nowait())
        return out

    return drain, lambda: (live._subs.discard((loop, q)), loop.close())


def test_a_write_publishes_and_a_read_does_not(client):
    drain, stop = listen()
    try:
        client.get("/api/portfolio")
        assert drain() == []
        dossier = client.get("/api/portfolio").json()["items"][0]
        d = next(x for x in client.get(f"/api/dossiers/{dossier['id']}").json()["dates"] if x["value"])
        assert client.post(f"/api/dates/{d['id']}/confirm").status_code == 200
        [ev] = drain()
        assert ev["type"] == "dossier" and ev["id"] == f"/api/dates/{d['id']}/confirm" and ev["at"]
        client.post("/api/dates/999999/confirm")  # 404: nothing changed, nothing announced
        assert drain() == []
    finally:
        stop()


def test_kind_of_routes():
    assert live.kind_of("/api/drafts/3/validate") == "draft"
    assert live.kind_of("/api/plan/versions/1/validate") == "plan"
    assert live.kind_of("/api/alarmes/test") == "alarme"
    assert live.kind_of("/api/dates/4/correct") == "dossier"


def test_tick_publishes_only_changes(monkeypatch):
    snaps = iter([{"AO 1": ("ok", "j60", "2026-12-01"), "AO 2": ("soon", "j90", "2026-12-02")},
                  {"AO 1": ("late", "j60", "2026-12-01"), "AO 2": ("soon", "j90", "2026-12-02")}])
    monkeypatch.setattr(live, "snapshot", lambda s, today: next(snaps))

    class S:
        def __enter__(self): return self
        def __exit__(self, *a): pass

    drain, stop = listen()
    try:
        last = live.tick(S, lambda: None, None)
        assert drain() == []  # start-up: baseline only
        live.tick(S, lambda: None, last)
        [ev] = drain()
        assert ev["type"] == "echeance" and ev["id"] == "AO 1"
    finally:
        stop()
