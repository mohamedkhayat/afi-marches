"""Execution data saved per lot (story 85): what a person enters is stored, audited, and analysed by execution.analyse."""
from datetime import date

from fastapi.testclient import TestClient

from afi.api import create_app
from afi.db import Dossier, Lot, make_sessionmaker


def test_saved_execution_is_analysed_and_logged(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    app = create_app(url, today=date(2026, 11, 28))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Travaux synthétiques", lots=[Lot(num=1, amount=1000.0)]))
        s.commit()
    with TestClient(app) as c:
        first = c.get("/api/dossiers/1/execution").json()
        assert first["lots"][0]["saved"] is None and first["lots"][0]["analysis"] is None
        # the contract's own example: 40 % done at 65 % of a 200-day delay
        body = {"start": "2026-07-21", "duration_days": 200, "physical_pct": 40, "amount_ttc": 1000,
                "penalty_per_day": 0.001, "penalty_cap": 0.05, "suspensions": []}
        saved = c.put("/api/lots/1/execution", json=body).json()
        assert saved["saved"]["duration_days"] == 200 and saved["analysis"]["gap_pts"] == 25
        assert c.put("/api/lots/1/execution", json={**body, "physical_pct": 140}).status_code == 422
        assert c.put("/api/lots/9/execution", json=body).status_code == 404
        assert any(h["action"] == "execution" for h in c.get("/api/dossiers/1/history").json())
