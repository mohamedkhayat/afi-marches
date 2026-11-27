"""HTTP API on the real tracker: import, portfolio, confirm/correct with audit."""
import pytest


def by_ref(c):
    return {i["ref"]: i for i in c.get("/api/portfolio").json()["items"]}


def test_import_preview_counts(client):
    p = client.preview
    assert p["summary"]["dossiers"] == 38 and p["summary"]["lots"] == 51
    refs = {d["ref"]: d for d in p["dossiers"]}
    assert len(refs["AO 04/2026"]["lots"]) == 10 and len(refs["AO 11/2026"]["lots"]) == 3
    assert refs["Plan 23"]["received"] is False
    broken = [d["ref"] for d in p["dossiers"] if any(f["kind"] == "formule" for f in d["flags"])]
    assert broken == ["AO 06/2026", "AO 07/2026", "AO 08/2026"]
    assert refs["AO 06/2026"]["flags"][0]["text"].endswith("07/10/2026")


def test_unstarted_rows_raise_no_doubt(client):
    for d in client.preview["dossiers"]:
        if not d["received"]:
            assert not d["flags"] and all(x["status"] == "green" for x in d["dates"].values())


def test_commit_report_and_double_commit_refused(client):
    r = client.report
    assert r["dossiers"] == 38 and r["lots"] == 51 and r["provisional"] == client.preview["summary"]["orange"]
    assert client.post(f"/api/import/{client.preview['id']}/commit").status_code == 409


def test_portfolio_kpis_match_the_tracker(client):
    k = client.get("/api/portfolio").json()["kpi"]
    assert k["total"] == 38 and k["programmes"] == 16
    assert k["infructueux"] == 2 and k["non_programmes"] == 3
    assert k["j120_expired"] == 8  # approved by the CA on 24/09/2026, offers already expired


def test_phases(client):
    items = by_ref(client)
    assert items["AO 11/2026"]["phase"] == 2 and items["AO 11/2026"]["provisional"]
    assert items["AO 19/2026"]["phase"] == 1
    assert items["AO 01/2025"]["phase"] == 4 and items["AO 01/2025"]["state"] == "late"
    assert items["AO 09/2026"]["next"]["rule_id"] == "relance"


def test_confirm_clears_provisional(client):
    dos_id = by_ref(client)["AO 11/2026"]["id"]
    d = client.get(f"/api/dossiers/{dos_id}").json()
    opening = next(x for x in d["dates"] if x["kind"] == "opening")
    assert not opening["confirmed"] and "ambigu" in opening["doubt"]
    after = client.post(f"/api/dates/{opening['id']}/confirm").json()
    assert not after["provisional"]
    assert client.get(f"/api/dossiers/{dos_id}/history").json()[-1]["action"] == "confirm"


@pytest.mark.parametrize("reason", [None, "PV d'ouverture, page 1"])
def test_correct_recomputes_and_logs_optional_reason(client, reason):
    dos_id = by_ref(client)["AO 11/2026"]["id"]
    d = client.get(f"/api/dossiers/{dos_id}").json()
    opening = next(x for x in d["dates"] if x["kind"] == "opening")
    after = client.post(f"/api/dates/{opening['id']}/correct", json={"value": "2026-08-12", "reason": reason}).json()
    j120 = next(e for e in after["echeances"] if e["rule_id"] == "j120")
    assert j120["due"] == "2026-12-11"
    h = client.get(f"/api/dossiers/{dos_id}/history").json()[-1]
    assert (h["action"], h["before"], h["after"], h["reason"]) == ("correct", "2026-08-10", "2026-08-12", reason)


def test_unknown_dossier_404(client):
    assert client.get("/api/dossiers/9999").status_code == 404
