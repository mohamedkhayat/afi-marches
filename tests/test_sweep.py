"""Morning sweep (SPEC module 14, stories 117–122) on synthetic dossiers: drafts for open alerts with a modèle, a trace,
no duplicates, « aucun modèle : action manuelle », approve and dismiss."""
from datetime import date, datetime, timedelta

from fastapi.testclient import TestClient

from afi import sweep
from afi.api import create_app
from afi.db import DateRef, Dossier, make_sessionmaker

TODAY = date(2026, 11, 28)


def seeded(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    app = create_app(url, today=TODAY)
    with make_sessionmaker(url)() as s:
        # opened 10/09: J120 − 45 (date limite + 75) passed on 25/11, J120 (date limite + 120) still ahead → prorogation
        s.add(Dossier(ref="AO EXEMPLE 1/2026", objet="Fournitures synthétiques",
                      dates=[DateRef(kind="opening", value=date(2026, 9, 10), confirmed=True)]))
        # opened 01/06: J120 long passed → no prorogation, manual action instead
        s.add(Dossier(ref="AO EXEMPLE 2/2026", objet="Travaux synthétiques",
                      dates=[DateRef(kind="opening", value=date(2026, 6, 1), confirmed=True)]))
        s.commit()
    return app


def test_the_sweep_drafts_once_per_alert_and_writes_its_trace(tmp_path):
    with TestClient(seeded(tmp_path)) as c:
        first = c.post("/api/sweep/run").json()
        refs = {row["ref"]: row for row in first["inbox"]}
        assert "AO EXEMPLE 1/2026" in refs and refs["AO EXEMPLE 1/2026"]["modele"] == "prorogation"
        kinds = {step["kind"] for step in first["run"]["steps"]}
        assert {"règles", "alerte", "modèle", "contrôle", "brouillon"} <= kinds
        expired = [step for step in first["run"]["steps"] if step["dossier"] == "AO EXEMPLE 2/2026"]
        assert expired and not any(step["kind"] == "brouillon" for step in expired)  # J120 passed: no prorogation drafted
        assert any(step.get("rule") == "j120" and step["detail"] == "aucun modèle : action manuelle" for step in expired)
        second = c.post("/api/sweep/run").json()
        assert second["run"]["drafts"] == [] and len(second["inbox"]) == len(first["inbox"])
        assert any(step["kind"] == "doublon" for step in second["run"]["steps"])
        assert c.get("/api/sweep/latest").json()["run"]["id"] == second["run"]["id"]


def test_approve_and_dismiss_empty_the_inbox_and_nothing_is_validated_with_empty_fields(tmp_path):
    with TestClient(seeded(tmp_path)) as c:
        inbox = c.post("/api/sweep/run").json()["inbox"]
        first = inbox[0]["draft_id"]
        approved = c.post(f"/api/drafts/{first}/approve").json()
        assert approved["status"] == "retenu" and first not in [row["draft_id"] for row in approved["inbox"]]
        assert c.get(f"/api/dossiers/{inbox[0]['dossier_id']}").status_code == 200
        drafts = c.get("/api/dossiers/" + inbox[0]["ref"].replace("/", "%2F") + "/drafts").json()
        assert next(d for d in drafts if d["id"] == first)["status"] == "pending_review"  # fields still to complete
        assert c.post(f"/api/drafts/{first}/dismiss", json={"reason": "déjà fait"}).status_code == 409
        if len(inbox) > 1:
            gone = c.post(f"/api/drafts/{inbox[1]['draft_id']}/dismiss", json={"reason": "déjà traité par courrier"}).json()
            assert gone["status"] == "écarté"


def test_the_7h30_run_happens_once_a_day(tmp_path):
    seeded(tmp_path)
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    with make_sessionmaker(url)() as s:
        assert not sweep.due_now(s, TODAY, datetime(2026, 11, 28, 7, 0))
        assert sweep.due_now(s, TODAY, datetime(2026, 11, 28, 7, 31))
        sweep.run_sweep(s, TODAY, trigger="7h30")
        assert not sweep.due_now(s, TODAY, datetime(2026, 11, 28, 9, 0))
        assert sweep.due_now(s, TODAY + timedelta(days=1), datetime(2026, 11, 29, 7, 45))


def test_on_the_seeded_tracker_the_sweep_drafts_the_prorogations_of_ao_10_14_15(client):
    """SPEC « Testing Decisions »: AO 10, 14 and 15/2026 have J120 − 45 passed on 28/11 while J120 has not."""
    first = client.post("/api/sweep/run").json()
    prorogations = {row["ref"] for row in first["inbox"] if row["modele"] == "prorogation"}
    assert {"AO 10/2026", "AO 14/2026", "AO 15/2026"} <= prorogations
    assert client.post("/api/sweep/run").json()["run"]["drafts"] == []
