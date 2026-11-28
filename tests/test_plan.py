"""Plan prévisionnel (SPEC module 28): back-planning, proposals, révisions, diff, export, art. 8, 11 and 12."""
from datetime import date
from io import BytesIO

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from afi import plan
from afi.api import create_app
from afi.db import DateRef, Dossier, make_sessionmaker

TODAY = date(2026, 11, 28)
NEED = {"object": "Acquisition de 50 ordinateurs", "category": "etudes_tic", "amount_ttc": 150000,
        "financement": "budget AFI 2027", "debut_souhaite": "2027-06-01"}


def test_the_nine_milestones_are_back_planned_from_the_wished_start_with_their_sources():
    jalons, sources = plan.back_plan(date(2027, 6, 1))
    assert list(jalons) == list(plan.MILESTONES) and jalons["commencement"] == "2027-06-01"
    days = lambda a, b: (date.fromisoformat(jalons[b]) - date.fromisoformat(jalons[a])).days
    assert days("publication", "ouverture") == 30 and "art. 53" in sources["ouverture"]
    assert days("evaluation", "avis_commission_eval") == 20 and "art. 72" in sources["avis_commission_eval"]
    assert "interne AFI" in sources["attribution"]  # a planning hypothesis is never presented as a legal delay
    urgent, _ = plan.back_plan(date(2027, 6, 1), urgent=True)
    assert (date.fromisoformat(urgent["ouverture"]) - date.fromisoformat(urgent["publication"])).days == 15


def test_a_new_project_asks_for_what_is_missing_then_proposes_a_line():
    assert plan.propose_line({"object": "Acquisition de 50 ordinateurs"}, TODAY)["missing"] == [
        "category", "amount_ttc", "financement", "debut_souhaite"]
    proposed = plan.propose_line(NEED, TODAY)
    ligne = proposed["ligne"]
    assert proposed["missing"] == [] and ligne["type"] == "consultation" and ligne["mode"] == "procédure simplifiée"
    assert ligne["procedure"] == "Procédure simplifiée" and ligne["cout_estime_kdt"] == 150.0
    assert ligne["jalons"]["commencement"] == "2027-06-01" and ligne["commission"] == "cas"
    above = plan.propose_line({**NEED, "amount_ttc": 250000}, TODAY)["ligne"]
    assert above["type"] == "AO" and above["mode"] == "appel d'offres ouvert"


def test_diff_and_financing_are_pure():
    before = [{"numero": "1", "objet": "A", "cout_estime_kdt": 100, "financement": "budget", "status": "active", "jalons": {}}]
    after = [{**before[0], "cout_estime_kdt": 120, "change_reason": "devis actualisé"},
             {"numero": "2", "objet": "B", "cout_estime_kdt": 50, "financement": "BEI", "status": "active", "jalons": {}}]
    result = plan.diff(before, after)
    assert [row["numero"] for row in result["added"]] == ["2"] and result["removed"] == []
    assert result["changed"] == [{"numero": "1", "field": "cout_estime_kdt", "before": 100, "after": 120, "reason": "devis actualisé"}]
    assert plan.financing(before) == {"budget": 100} and plan.financing(after) == {"budget": 120, "BEI": 50}


def test_the_plan_changes_only_by_a_validated_revision_and_round_trips_its_file(tmp_path):
    url = "sqlite:///" + (tmp_path / "plan.db").as_posix()
    client = TestClient(create_app(url, today=TODAY))
    # révision 0: the file of the adopted plan (here written by our own export)
    with make_sessionmaker(url)() as session:
        seed = plan.PlanVersion(year=2027, revision=0, status="validé")
        seed.lignes.append(plan.PlanLigne(numero="1", type="AO", objet="Travaux de voirie", cout_estime_kdt=900,
                                          financement="budget AFI 2027", jalons=plan.back_plan(date(2027, 3, 1))[0]))
        content = plan.export(seed)
    imported = client.post("/api/plan/import", data={"year": "2027"},
                           files={"file": ("plan.xlsx", content)}).json()
    assert imported["revision"] == 0 and imported["status"] == "validé" and imported["lignes"][0]["objet"] == "Travaux de voirie"

    draft = client.post("/api/plan/revisions", json={"year": 2027, "reason": "nouveau projet informatique"}).json()
    assert draft["revision"] == 1 and draft["status"] == "brouillon"
    ligne = client.post("/api/plan/propose", json=NEED).json()["ligne"]
    client.post(f"/api/plan/revisions/{draft['id']}/lignes", json={"ligne": ligne, "reason": "besoin du service informatique"})
    client.patch(f"/api/plan/revisions/{draft['id']}/lignes/1", json={"changes": {"cout_estime_kdt": 950}, "reason": "devis"})
    overview = client.get("/api/plan", params={"year": 2027}).json()
    assert [row["objet"] for row in overview["diff"]["added"]] == ["Acquisition de 50 ordinateurs"]
    assert overview["diff"]["changed"][0] == {"numero": "1", "field": "cout_estime_kdt", "before": 900, "after": 950, "reason": "devis"}
    assert overview["financement"]["avant"] == {"budget AFI 2027": 900} and overview["financement"]["apres"] == {"budget AFI 2027": 1100}

    validated = client.post(f"/api/plan/revisions/{draft['id']}/validation").json()
    assert validated["status"] == "validé" and validated["validated_on"] == "2026-11-28"
    refused = client.patch(f"/api/plan/revisions/{draft['id']}/lignes/1", json={"changes": {"cout_estime_kdt": 1}, "reason": "x"})
    assert refused.status_code == 409  # a validated version no longer changes
    assert client.post(f"/api/plan/versions/{draft['id']}/publication", json={"day": "2026-12-01"}).json()["published_on"] == "2026-12-01"

    book = load_workbook(BytesIO(client.get(f"/api/plan/versions/{draft['id']}/export").content))
    assert book.sheetnames == ["Appels d'offres", "Consultations"]
    assert [row[1] for row in book["Consultations"].iter_rows(min_row=3, values_only=True)] == ["Acquisition de 50 ordinateurs"]
    assert [line["numero"] for line in plan.import_xlsx(client.get(f"/api/plan/versions/{draft['id']}/export").content)] == ["1", "2"]


def test_plan_echeances_and_the_art12_warning():
    version = plan.PlanVersion(year=2027, revision=0, status="validé", published_on=date(2027, 1, 10))
    version.lignes.append(plan.PlanLigne(numero="1", type="AO", objet="Voirie", status="active", dossier_ref="AO 01/2027",
                                         jalons={"publication": "2027-03-01"}))
    echeances = {row["rule_id"]: row for row in plan.plan_echeances(version, date(2027, 1, 5))}
    assert echeances["plan_notification"]["due"] == "2027-02-28" and "art. 8" in echeances["plan_notification"]["source"]
    assert echeances["plan_publication"]["due"] == "2027-01-30" and echeances["plan_publication"]["state"] == "done"
    early = {"ref": "AO 01/2027", "phase": 1, "dates": [{"kind": "opening", "value": "2027-01-14"}]}
    unplanned = {"ref": "AO 09/2027", "phase": 1, "dates": []}
    warnings = {row["ref"]: row["kind"] for row in plan.warnings_art12([early, unplanned], [version])}
    assert warnings == {"AO 01/2027": "plan_delai_7j", "AO 09/2027": "hors_plan_publie"}


def test_planned_against_real_milestones():
    lignes = [{"numero": "1", "objet": "Voirie", "dossier_ref": "AO 03/2026", "status": "active",
               "jalons": {"publication": "2026-04-01", "ouverture": "2026-05-01"}},
              {"numero": "2", "objet": "Ascenseurs", "dossier_ref": None, "status": "active",
               "jalons": {"publication": "2026-09-01", "ouverture": "2026-10-01"}}]
    views = [{"ref": "AO 03/2026", "dates": [{"kind": "opening", "value": "2026-05-12"}]}]
    rows = {row["numero"]: row for row in plan.execution_du_plan(lignes, views, date(2026, 11, 28))}
    assert rows["1"]["slippage_days"] == 11 and rows["1"]["launched"]
    assert rows["2"]["slippage_days"] == 58 and not rows["2"]["launched"]  # still not opened: the delay keeps growing


def test_amine_asks_for_the_missing_fields_then_files_a_draft_revision():
    from afi.agent import pilotage
    sessions = make_sessionmaker("sqlite://")
    with sessions() as session:
        asked = pilotage.plan_nouveau_projet({"object": "Acquisition de 50 ordinateurs"}, session=session, today=TODAY)
        assert asked["missing"] == ["category", "amount_ttc", "financement", "debut_souhaite"]
        filed = pilotage.plan_nouveau_projet(NEED, session=session, today=TODAY)
        assert filed["status"] == "projet_de_revision" and filed["year"] == 2027
        version = plan.draft(session, 2027)
        assert version.status == "brouillon" and [row.objet for row in version.lignes] == ["Acquisition de 50 ordinateurs"]
        assert plan.current(session, 2027) is None  # nothing validated: a person validates the révision
