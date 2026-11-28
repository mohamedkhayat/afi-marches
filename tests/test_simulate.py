"""DG simulation: offers expiring before a meeting, on the seeded tracker; nothing is written."""


def test_meeting_after_j120_lists_the_dossier_and_writes_nothing(client):
    before = client.get("/api/portfolio").json()
    r = client.post("/api/simulate", json={"meeting": "2026-12-15"}).json()
    refs = {x["ref"]: x for x in r["expiring"]}
    assert "AO 11/2026" in refs and refs["AO 11/2026"]["j120"] == "2026-12-09"  # opening 10/08 + 1 + 120
    assert refs["AO 11/2026"]["prorogation_by"] == "2026-11-27"  # J120 − 45 already passed: ask today
    assert all(x["j120"] >= "2026-11-27" for x in r["expiring"])
    assert client.get("/api/portfolio").json() == before
    assert client.post("/api/simulate", json={"meeting": "2026-11-28"}).json()["expiring"] == []
