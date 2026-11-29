"""Tableau de bord (SPEC module 27): KPIs, échéancier, plan execution, À traiter, alarms, non-programmés, role filter."""
from datetime import date

from fastapi.testclient import TestClient

from afi import dashboard
from afi.api import create_app


def view(id_, ref, charge, phase, rows, hors_plan=False):
    return {"id": id_, "ref": ref, "objet": ref, "charge": charge, "phase": phase, "hors_plan": hors_plan, "echeances": rows}


def row(rule_id, due, state="ok", category="reglementaire"):
    return {"rule_id": rule_id, "label_fr": rule_id, "label_ar": rule_id, "due": due, "state": state, "category": category, "alert": True}


TODAY = date(2026, 11, 28)
VIEWS = [view(1, "AO 11/2026", "S. Ben Ali", 2, [row("j120", "2026-12-09", "soon", "contractuel"), row("eval_report", "2026-09-03", "late")]),
         view(2, "AO 22/2026", "Autre chargé", 0, [row("j60", "2026-12-20")], hors_plan=True)]
PLAN = [{"numero": "1", "objet": "x", "dossier_ref": "AO 11/2026", "planned": {"ouverture": "2026-07-16"}, "real": {}, "slippage_days": 25, "launched": True},
        {"numero": "2", "objet": "y", "dossier_ref": None, "planned": {"ouverture": "2026-10-01"}, "real": {}, "slippage_days": 58, "launched": False},
        {"numero": "3", "objet": "z", "dossier_ref": None, "planned": {"ouverture": "2027-02-01"}, "real": {}, "slippage_days": None, "launched": False}]
RANKING = [{"ref": "AO 11/2026", "score": 50, "reasons": []}, {"ref": "AO 22/2026", "score": 15, "reasons": []}]


def test_the_dg_sees_the_whole_portfolio_with_kpis_from_the_rules():
    board = dashboard.dashboard(VIEWS, RANKING, PLAN, [], [], "dg", "Directeur Général", TODAY)
    kpis = board["kpis"]
    assert kpis["en_retard"] == 1 and kpis["sous_7j"] == 0 and kpis["sous_30j"] == 2 and kpis["offres_expirant"] == 1
    assert kpis["execution_plan"] == {"lancees": 1, "prevues": 2, "taux": 50}  # line 3 is not due yet
    assert [w["semaine"] for w in board["echeancier"]] == ["2026-12-07", "2026-12-14"]
    assert [row["ref"] for row in board["a_traiter"]["critiques"]] == ["AO 11/2026", "AO 22/2026"]
    assert board["non_programmes"] == [{"dossier_id": 2, "ref": "AO 22/2026", "objet": "AO 22/2026", "action": "proposer l'inscription au plan"}]
    assert board["plan_execution"]["lignes"][0]["slippage_days"] == 58  # worst slippage first


def test_a_charge_sees_only_their_dossiers():
    board = dashboard.dashboard(VIEWS, RANKING, PLAN, [], [{"id": 1, "dossier_id": 2, "ref": "AO 22/2026", "modele": "convocation"}],
                                "charge", "S. Ben Ali", TODAY)
    assert [row["ref"] for row in board["a_traiter"]["critiques"]] == ["AO 11/2026"] and board["a_traiter"]["brouillons"] == []
    assert board["non_programmes"] == [] and sum(p["n"] for p in board["kpis"]["par_phase"]) == 1


def test_the_route_answers_on_an_empty_portfolio():
    body = TestClient(create_app("sqlite://", today=TODAY)).get("/api/dashboard", params={"role": "dg"}).json()
    assert body["kpis"]["en_retard"] == 0 and body["echeancier"] == [] and body["updated_at"]


def test_a_draft_is_named_from_the_catalogue_never_by_its_modele_id():
    from afi.dashboard import draft_labels
    assert draft_labels("prorogation")["label"] == "Demande de prorogation"
    cdc = draft_labels("cahier_des_charges")
    assert cdc["label"].startswith("Cahier des charges") and cdc["label_ar"] == "كراس الشروط"
    assert draft_labels("modele_inconnu")["label"] == "Modele inconnu"
