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


def test_referentiel_and_simulation_export_as_word():
    from datetime import date
    from io import BytesIO
    from docx import Document
    from afi import rules
    from fastapi.testclient import TestClient
    from afi.api import create_app
    c = TestClient(create_app("sqlite://", today=date(2026, 11, 28)))
    ref = Document(BytesIO(c.get("/api/referentiel.docx").content))
    text = "\n".join(cell.text for t in ref.tables for row in t.rows for cell in row.cells)
    assert all(r["fr"] in text for r in rules.RULES.values())  # every rule of the engine, from the same data
    assert ("fondement à confirmer" in text) == any(not r.get("source_confirmed") for r in rules.RULES.values())
    sim = Document(BytesIO(c.get("/api/simulate.docx?meeting=2026-12-20").content))
    body = "\n".join(p.text for p in sim.paragraphs)
    assert "Réunion le 20/12/2026" in body and "aucune donnée modifiée" in body and "Aucune offre" in body
