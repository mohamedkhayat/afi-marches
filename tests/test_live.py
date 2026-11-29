"""Real time (SPEC module 29): the hub, the announcement of writes and the rules tick."""
import asyncio
from datetime import date

from fastapi.testclient import TestClient

from afi import live
from afi.api import create_app
from afi.db import DateRef, Dossier, make_sessionmaker


def test_a_published_event_reaches_every_open_stream():
    async def scenario():
        hub = live.Hub()
        first, second = hub.subscribe(), hub.subscribe()
        hub.publish("dossier", 1, "AO 11/2026 : date d'ouverture confirmée par S. Ben Ali")
        events = [await asyncio.wait_for(entry[1].get(), 1) for entry in (first, second)]
        hub.unsubscribe(first)
        hub.publish("plan", None, "Révision 1 validée")
        assert first[1].empty() and (await asyncio.wait_for(second[1].get(), 1))["type"] == "plan"
        return events
    events = asyncio.run(scenario())
    assert [event["summary_fr"] for event in events] == ["AO 11/2026 : date d'ouverture confirmée par S. Ben Ali"] * 2


def test_the_stream_starts_with_a_heartbeat():
    async def first_chunks():
        generator = live.stream(live.Hub())
        chunks = [await generator.__anext__(), await generator.__anext__()]
        await generator.aclose()
        return chunks
    retry, ping = asyncio.run(first_chunks())
    assert retry.startswith("retry:") and ping.startswith("event: ping")


def test_confirming_a_date_is_announced_with_the_dossier_and_the_actor(tmp_path):
    url = "sqlite:///" + (tmp_path / "live.db").as_posix()
    client = TestClient(create_app(url, today=date(2026, 11, 28)))
    with make_sessionmaker(url)() as session:
        dossier = Dossier(ref="AO EXEMPLE/2026", objet="Exemple",
                          dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=False)])
        session.add(dossier)
        session.commit()
        date_id = dossier.dates[0].id
    live.HUB.history = []  # history keeps the last 50 events: count from empty
    before = 0
    assert client.post(f"/api/dates/{date_id}/confirm").status_code == 200
    assert len(live.HUB.history) == before + 1  # the route's precise event, not a second generic one
    event = live.HUB.history[-1]
    assert event["type"] == "dossier" and event["summary_fr"] == "AO EXEMPLE/2026 : date d'ouverture confirmée par S. Ben Ali"


def test_a_write_the_route_does_not_describe_is_still_announced():
    client = TestClient(create_app("sqlite://", today=date(2026, 11, 28)))
    live.HUB.history = []
    before = 0
    client.post("/api/passation/prepare", json={"object": "50 ordinateurs"})
    assert len(live.HUB.history) == before + 1 and live.HUB.history[-1]["type"] == "dossier"
    client.get("/api/portfolio")
    assert len(live.HUB.history) == before + 1  # reading announces nothing


def test_the_tick_publishes_an_echeance_that_becomes_late():
    sessions = make_sessionmaker("sqlite://")
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Exemple",
                            dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]))
        session.commit()
    day = {"today": date(2026, 9, 1)}
    hub, seen = live.Hub(), []
    tick = live.Tick(sessions, lambda: day["today"], hub, listeners=[lambda session, views, today: seen.append(today)])
    assert tick.run_once() == []  # the first pass only learns the states
    day["today"] = date(2026, 10, 11)  # J60 (10/10) has passed
    changed = tick.run_once()
    assert any(row["rule_id"] == "j60" for _, row in changed)
    assert any("AO EXEMPLE/2026" in event["summary_fr"] and "en retard" in event["summary_fr"] for event in hub.history)
    assert seen == [date(2026, 9, 1), date(2026, 10, 11)]  # the alarms listen to every pass


def test_event_types_follow_the_write_paths():
    assert live.event_type("/api/dates/3/confirm") == "echeance"
    assert live.event_type("/api/plan/versions/2/validate") == "plan"
    assert live.event_type("/api/chat") is None  # a conversation changes no shared data
