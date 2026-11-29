"""Transmissions to the commissions (story 113): a log kept by people, never a sending by the app."""
from datetime import date

from fastapi.testclient import TestClient

from afi.api import create_app
from afi.db import Dossier, make_sessionmaker


def test_a_return_needs_its_reserves_and_the_complete_resending_restarts_the_20_days(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    app = create_app(url, today=date(2026, 11, 28))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Fournitures synthétiques"))
        s.commit()
    with TestClient(app) as c:
        base, cm = "/api/dossiers/1/transmissions", "commission de contrôle des marchés (fictive)"
        assert c.post(base, json={"commission": cm, "kind": "avis", "on": "2026-10-01"}).status_code == 422  # nothing sent yet
        sent = c.post(base, json={"commission": cm, "kind": "envoi", "on": "2026-10-01", "pieces": ["rapport d'évaluation", "offres"]}).json()
        assert sent["avis_attendu"] == "2026-10-21"
        assert c.post(base, json={"commission": cm, "kind": "retour_incomplet", "on": "2026-10-10"}).status_code == 422
        c.post(base, json={"commission": cm, "kind": "retour_incomplet", "on": "2026-10-10", "reserves": "PV d'ouverture manquant"})
        assert c.post(base, json={"commission": cm, "kind": "renvoi_complet", "on": "2026-10-05"}).status_code == 422  # before the return
        again = c.post(base, json={"commission": cm, "kind": "renvoi_complet", "on": "2026-10-15"}).json()
        assert again["avis_attendu"] == "2026-11-04"
        c.post(base, json={"commission": cm, "kind": "avis", "on": "2026-11-02", "decision": "approuvé"})
        items = c.get(base).json()["items"]
        assert [i["kind"] for i in items] == ["envoi", "retour_incomplet", "renvoi_complet", "avis"]
