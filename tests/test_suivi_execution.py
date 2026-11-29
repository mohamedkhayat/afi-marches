"""Execution data saved per lot (story 85): what a person enters is stored, audited, analysed by execution.analyse, and
each décompte gets its legal deadlines (art. 101, 103)."""
from datetime import date

from fastapi.testclient import TestClient

from afi import suivi_execution as sx
from afi.api import create_app
from afi.db import Dossier, Lot, make_sessionmaker

BODY = {"duration_days": 200, "physical_pct": 40, "amount_ttc": 1000, "penalty_per_day": 0.001, "penalty_cap": 0.05,
        "ordres_service": [{"n": "OS 1", "date": "2026-07-21", "kind": "commencement"}]}


def _app(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    app = create_app(url, today=date(2026, 11, 28))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Travaux synthétiques", lots=[Lot(num=1, amount=1000.0)]))
        s.commit()
    return app


def test_saved_execution_is_analysed_and_logged(tmp_path):
    with TestClient(_app(tmp_path)) as c:
        first = c.get("/api/dossiers/1/execution").json()
        assert first["lots"][0]["saved"] is None and first["lots"][0]["analysis"] is None
        # the contract's own example: 40 % done at 65 % of a 200-day delay
        saved = c.put("/api/lots/1/execution", json=BODY).json()
        assert saved["saved"]["duration_days"] == 200 and saved["analysis"]["gap_pts"] == 25
        assert saved["receptions"]["provisoire"] == "2027-02-06" and saved["receptions"]["provisoire_estimee"]
        assert c.put("/api/lots/1/execution", json={**BODY, "physical_pct": 140}).status_code == 422
        assert c.put("/api/lots/1/execution", json={**BODY, "ordres_service": []}).status_code == 422  # no commencement
        assert c.put("/api/lots/9/execution", json=BODY).status_code == 404
        assert any(h["action"] == "execution" for h in c.get("/api/dossiers/1/history").json())


def test_each_decompte_gets_its_constatation_mandatement_and_paiement(tmp_path):
    body = {**BODY, "decomptes": [{"n": 1, "montant": 300, "recu_le": "2026-11-02", "constate_le": "2026-11-06"},
                                  {"n": 2, "montant": 200, "recu_le": "2026-11-25"}],
            "ordres_service": BODY["ordres_service"] + [{"n": "OS 2", "date": "2026-09-01", "kind": "arret"},
                                                        {"n": "OS 3", "date": "2026-09-11", "kind": "reprise"}]}
    with TestClient(_app(tmp_path)) as c:
        v = c.put("/api/lots/1/execution", json=body).json()
        due = {(e["decompte"], e["rule_id"]): e for e in v["echeances"]}
        assert due[(1, "constat_travaux")]["state"] == "done"  # art. 101: 8 j, constaté
        assert due[(1, "mandatement")]["due"] == "2026-12-06"  # art. 103: 30 j from the constatation
        assert due[(2, "constat_travaux")]["due"] == "2026-12-03" and due[(2, "mandatement")]["estimated"]
        assert v["analysis"]["suspended_days"] == 10
        bad = {**body, "ordres_service": BODY["ordres_service"] + [{"n": "OS 2", "date": "2026-09-11", "kind": "reprise"}]}
        assert c.put("/api/lots/1/execution", json=bad).status_code == 422  # a reprise needs an arrêt first


def test_records_saved_before_the_ordres_de_service_still_read():
    old = {"start": "2026-07-21", "duration_days": 200, "physical_pct": 40, "amount_ttc": 1000, "penalty_per_day": 0.001,
           "penalty_cap": 0.05, "paid_ttc": None, "suspensions": [{"from": "2026-09-01", "to": "2026-09-11"}]}
    x = sx.ExecutionIn.model_validate(sx.normalise(old))
    assert [o.kind for o in x.ordres_service] == ["commencement", "arret", "reprise"]


def test_a_lot_with_no_data_gets_proposed_values_from_the_dossier(tmp_path):
    from afi.db import DateRef
    url = "sqlite:///" + (tmp_path / "p.db").as_posix()
    app = create_app(url, today=date(2026, 11, 28))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Travaux d'aménagement (fictifs)", contract_days=120,
                      lots=[Lot(num=1, amount=50_000.0)], dates=[DateRef(kind="signature", value=date(2026, 11, 2), confirmed=True)]))
        s.commit()
    with TestClient(app) as c:
        p = c.get("/api/dossiers/1/execution").json()["lots"][0]["proposed"]
    v = p["values"]
    assert v["type_prestation"] == "travaux" and v["amount_ttc"] == 50_000 and v["duration_days"] == 120
    assert v["ordres_service"][0]["date"] == "2026-11-09"  # signature + 7 j (plan hypothesis)
    assert p["contractual_end"] == "2027-03-09" and p["missing"] == ["physical_pct"]  # the avancement is never guessed
