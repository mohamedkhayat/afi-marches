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


def test_recording_each_event_moves_the_dossier_through_the_phases():
    c = TestClient(create_app("sqlite://", today=date(2026, 11, 28)))
    d = c.post("/api/passation/dossiers", json={"object": "x", "category": "travaux", "amount_ttc": 300_000}).json()
    ev = lambda kind, value, **kw: c.post(f"/api/dossiers/{d['id']}/events", json={"kind": kind, "value": value, **kw})
    phase = lambda: c.get(f"/api/dossiers/{d['id']}").json()["phase"]
    assert c.get(f"/api/dossiers/{d['id']}").json()["next_events"] == ["tunepsInsertion"]
    assert ev("tunepsInsertion", "2026-12-15").status_code == 422  # not in the future
    assert ev("tunepsInsertion", "2026-11-28").json()["phase"] == 1
    assert ev("tunepsInsertion", "2026-11-28").status_code == 422  # already recorded: correct it instead
    assert ev("eval_sent", "2026-11-01").status_code == 422  # before the publication
    ev("opening", "2026-11-28"); ev("eval_sent", "2026-11-28")
    assert phase() == 2
    ev("eval_received", "2026-11-28")
    v = ev("dossier_complet", "2026-11-28").json()
    assert v["phase"] == 3 and any(e["rule_id"] == "avis_controle" for e in v["echeances"])  # art. 72, 20 days
    assert ev("cm_date", "2026-11-28").status_code == 422  # the commission's decision is required
    assert ev("cm_date", "2026-11-28", decision="approuvé").json()["phase"] == 4
    assert ev("signature", "2026-11-28").json()["phase"] == 5
    assert [h["action"] for h in c.get(f"/api/dossiers/{d['id']}/history").json()].count("record") == 7


def test_publication_may_come_before_the_planned_date():
    c = TestClient(create_app("sqlite://", today=date(2026, 11, 28)))
    d = c.post("/api/passation/dossiers", json={"object": "x", "category": "travaux", "amount_ttc": 300_000}).json()
    r = c.post(f"/api/dossiers/{d['id']}/events", json={"kind": "tunepsInsertion", "value": "2026-11-27"})
    assert r.status_code == 200 and r.json()["phase"] == 1


def test_a_simulated_ordre_d_arret_moves_the_contractual_end_and_the_delay():
    from datetime import date
    from afi import execution
    base = {"start": date(2026, 1, 1), "duration_days": 200, "physical_pct": 40, "amount_ttc": 1_000_000,
            "penalty_per_day": 0.001, "penalty_cap": 0.05}
    today = date(2026, 5, 11)  # 130 days in
    plain = execution.analyse(base, today)
    stopped = execution.analyse({**base, "suspensions": [{"from": date(2026, 3, 1), "to": date(2026, 3, 31)},
                                                         {"from": date(2026, 6, 1), "to": date(2026, 6, 11)}]}, today)
    assert plain["contractual_end"] == date(2026, 7, 20) and plain["suspended_days"] == 0
    assert stopped["contractual_end"] == date(2026, 8, 29) and stopped["suspended_days"] == 40  # the future stop counts too
    assert (plain["delay_days"], stopped["delay_days"]) == (125, 50) and stopped["time_pct"] < plain["time_pct"]


def test_every_phase_not_reached_gets_an_estimate_from_the_law_or_the_afi_hypotheses():
    from afi import forecast
    rows = forecast.track({"plan": date(2026, 12, 15)}, date(2026, 11, 28))
    est = [r["estimate"] for r in rows]
    assert rows[0]["real"] == "2026-12-15" and est[1] == "2026-12-15"  # publication planned in the plan
    assert est[2] == "2027-01-14" and "art. 53" in rows[2]["source"]  # + 30 j de publicité
    assert est[4] == "2027-02-18" and "art. 72" in rows[4]["source"]  # report + 20 j
    late = forecast.track({"plan": date(2026, 1, 5)}, date(2026, 11, 28))
    assert late[1]["late"] and late[2]["estimate"] == "2026-12-28"  # the next phases start from today


def test_a_phase_before_a_recorded_one_gets_no_estimate():
    from afi import forecast
    rows = forecast.track({"plan": date(2026, 3, 3), "cm_date": date(2026, 7, 14), "signature": date(2026, 11, 28)}, date(2026, 11, 28))
    assert rows[5]["estimate"] is None and rows[7]["estimate"] == "2026-12-05"
