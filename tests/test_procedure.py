"""Procedure check, passation, execution and DG routes (workstream A). Bounds of art. 50 are in test_acceptance.py."""
from datetime import date

from fastapi.testclient import TestClient

from afi import passation, procedure
from afi.api import create_app


def test_below_the_art50_floor_names_no_commission():
    p = procedure.check_procedure("travaux", 199_999)
    assert not p["eligible"] and p["commission"] is None


def test_planning_is_dated_from_today_and_sourced():
    p = passation.prepare({"object": "x", "category": "travaux", "amount_ttc": 600_000}, date(2026, 11, 28))
    steps = {s["rule_id"]: s for s in p["planning"]}
    assert p["procedure"]["commission"] == "co"
    assert p["planning"][2]["date"] == "2026-12-28"  # date limite = publication + 30 j (art. 53)
    assert steps["conv_co"]["date"] == "2026-12-23"  # 3 j ouvrables before Mon 28/12
    assert steps["j120"]["date"] == "2027-04-27"


def test_routes_validate_and_answer():
    c = TestClient(create_app("sqlite://", today=date(2026, 5, 31)))
    assert c.post("/api/procedure/check", json={"category": "inconnue", "amount_ttc": 1}).status_code == 422
    a = c.post("/api/execution/analyse", json={"start": "2026-01-01", "duration_days": 200, "physical_pct": 40,
               "amount_ttc": 1_000_000, "penalty_per_day": 0.001, "penalty_cap": 0.05,
               "suspensions": [{"from": "2026-03-01", "to": "2026-03-21"}]}).json()
    assert a["time_pct"] == 65 and a["projected_end"] == "2026-12-12"  # 130 j active + 20 suspended; 325 j at this pace
    assert c.get("/api/dg/critical").json() == []


def test_date_limite_never_on_a_weekend_and_no_plan_below_the_floor():
    p = passation.prepare({"object": "x", "category": "travaux", "amount_ttc": 600_000}, date(2026, 11, 27))
    assert p["planning"][2]["date"] == "2026-12-28"  # 27/12 is a Sunday: moved to Monday
    assert passation.prepare({"object": "x", "category": "travaux", "amount_ttc": 1}, date(2026, 11, 27))["planning"] == []


def test_a_prepared_need_is_saved_as_a_programme_dossier():
    c = TestClient(create_app("sqlite://", today=date(2026, 11, 28)))
    need = {"object": "Acquisition de 50 ordinateurs", "category": "etudes_tic", "amount_ttc": 150_000}
    assert c.post("/api/passation/dossiers", json={**need, "amount_ttc": None}).status_code == 422
    r = c.post("/api/passation/dossiers", json=need).json()
    assert r["ref"] == "Projet 01/2026"
    assert c.post("/api/passation/dossiers", json=need).json()["ref"] == "Projet 02/2026"
    d = c.get(f"/api/dossiers/{r['id']}").json()
    assert d["phase"] == 0 and d["amount"] == 150_000
    plan = d["dates"][0]
    assert plan["kind"] == "plan" and plan["value"] == "2026-11-28" and not plan["confirmed"]
    assert c.get(f"/api/dossiers/{r['id']}/history").json()[0]["action"] == "create"
