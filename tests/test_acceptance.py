"""The eight acceptance criteria of the brief (§13.3 « Critères de recette »), one block each.
Tests for modules that do not exist yet skip (importorskip) or xfail(strict): when the module lands,
they run, and an XPASS fails until the marker is removed."""
import json
import re
from datetime import date, timedelta
from pathlib import Path

import pytest

from afi import importer, rules
from afi.api import create_app

ROOT = Path(__file__).parent.parent
DATA = ROOT / "data"
ARTICLES = {r["id"]: r for r in map(json.loads, (DATA / "legal" / "articles.jsonl").read_text(encoding="utf-8").splitlines())}
RULES = json.loads((DATA / "rules.json").read_text(encoding="utf-8"))
THRESHOLDS = json.loads((DATA / "thresholds.json").read_text(encoding="utf-8"))
COMMISSIONS = json.loads((DATA / "commissions.json").read_text(encoding="utf-8"))
CITE = re.compile(r"art\. (\d+)")


# 1. Exactitude juridique: every legal reference points to a precise provision in a controlled version.
def test_library_rows_are_versioned():
    for r in ARTICLES.values():
        assert r["text_fr"] and r["version"] and r["date_effet"] and r["source_url"], r["id"]


def test_amended_articles_carry_their_new_version():
    for n in (53, 77):
        old = ARTICLES[f"2014-1039/art{n}"]
        assert old["amended_by"] == "2018-416"
        assert old["id"] in ARTICLES[f"2014-1039/art{n}@2018-416"]["replaces"]


def test_structure_graph_is_complete_and_points_inside_the_decree():
    heading = re.compile(r"(^|\n)(TITRE|Chapitre|Section|Sous\s*[-–]\s*[Ss]ection)\b|الرائد الرسمي للجمهورية التونسية –– 18 مارس")
    for r in ARTICLES.values():
        assert r["path_fr"] and all(c in ARTICLES for c in r["cites"]), r["id"]
        assert not heading.search(r["text_fr"]), r["id"]  # structure goes to path_fr, never into the text
    assert "2014-1039/art102" in ARTICLES["2014-1039/art103"]["cites"]
    assert ARTICLES["2014-1039/art104"]["path_fr"][-1] == "Sous-section 3 – Le règlement définitif"
    toc, leaves = json.loads((DATA / "legal" / "toc.json").read_text(encoding="utf-8")), []
    walk = lambda n: leaves.append(n["article"]) if "article" in n else [walk(c) for c in n["children"]]
    walk(toc)
    assert leaves == [f"2014-1039/art{n}" for n in range(1, 195)]


def test_regulatory_rules_cite_articles_that_exist():
    for r in RULES:
        if r["category"] == "reglementaire":
            cited = CITE.findall(r["source"])
            assert cited, r["id"]
            assert all(f"2014-1039/art{n}" in ARTICLES for n in cited), r["id"]


def test_legal_answer_cites_only_retrieved_articles():
    legal = pytest.importorskip("afi.agent.legal")  # workstream B
    a = legal.answer("Quel est le délai de soumission du règlement définitif ?")
    assert a["citations"] and set(a["citations"]) <= set(a["retrieved"]) <= set(ARTICLES)


# 2. Distinction des organes: purchase, opening, evaluation and control commissions never merge.
def test_commissions_are_distinct_and_sourced():
    ids = [c["id"] for c in COMMISSIONS]
    assert len(ids) == len(set(ids)) and {"cas", "co", "ce", "cicm", "csca"} <= set(ids)
    assert all(CITE.search(c["article"]) for c in COMMISSIONS)


@pytest.mark.parametrize("t", THRESHOLDS, ids=lambda t: t["category"])
def test_simplified_procedure_goes_to_commission_dachats(t):
    proc = pytest.importorskip("afi.procedure")  # workstream A
    assert proc.check_procedure(t["category"], t["floor_ttc"])["commission"] == "cas"
    assert proc.check_procedure(t["category"], t["ceiling_ttc"] + 1)["commission"] != "cas"


# 3. Seuils de procédure simplifiée: the four art. 50 categories, tested at the bounds.
def test_thresholds_match_the_decree_text():
    art50 = ARTICLES["2014-1039/art50"]["text_fr"]
    found = [tuple(int(x.replace(".", "").replace(" ", "")) for x in m)
             for m in re.findall(r"\(([\d. ]+)\) dinars à [^(]*\(([\d. ]+)\) dinars", art50)]
    assert found == [(t["floor_ttc"], t["ceiling_ttc"]) for t in THRESHOLDS]


BOUNDS = [(t["category"], amount, ok) for t in THRESHOLDS for amount, ok in
          ((t["floor_ttc"] - 1, False), (t["floor_ttc"], True), (t["ceiling_ttc"], True), (t["ceiling_ttc"] + 1, False))]


@pytest.mark.parametrize("category,amount,eligible", BOUNDS)
def test_art50_bounds(category, amount, eligible):
    proc = pytest.importorskip("afi.procedure")  # workstream A
    assert proc.check_procedure(category, amount)["eligible"] is eligible


# 4. Délais: every échéance has a trigger, a source and a verifiable calculation.
def test_every_rule_has_trigger_source_and_method():
    for r in RULES:
        assert r["trigger"] and r["source"] and r["base"], r["id"]
        assert r["mode"] in ("calendaires", "ouvrables") and isinstance(r["days"], int), r["id"]
        assert r["category"] in ("reglementaire", "contractuel", "interne"), r["id"]
    assert {r["id"]: r["category"] for r in RULES}["j120"] == "contractuel"


def test_computed_echeances_show_their_steps():
    facts = {"opening": rules.Fact(date(2026, 8, 10)), "eval_sent": rules.Fact(date(2026, 9, 1))}
    for e in rules.compute(facts, today=date(2026, 11, 27)):
        assert e.basis and e.steps and e.steps[-1]["date"] == e.due.strftime("%d/%m/%Y"), e.rule_id


# 5. Article 104: the 90-day and the 20-day delays, each with its own trigger.
def test_art104_each_delay_fires_on_its_own_trigger():
    t, rd, pieces = date(2026, 11, 27), date(2026, 3, 2), date(2026, 6, 1)
    by = lambda facts: {e.rule_id: e.due for e in rules.compute(facts, today=t)}
    only_rd = by({"reception_definitive": rules.Fact(rd)})
    assert only_rd.get("rd_soumission") == rd + timedelta(days=90) and "rd_examen" not in only_rd
    only_pieces = by({"rd_pieces_completes": rules.Fact(pieces)})
    assert only_pieces.get("rd_examen") == pieces + timedelta(days=20) and "rd_soumission" not in only_pieces


# 6. Confidentialité: no confidential market data leaves for an unauthorised service.
def test_confidential_files_are_gitignored():
    ignored = (ROOT / ".gitignore").read_text(encoding="utf-8")
    for pattern in ("afi.db", "Cycle de vie des marchés publics/", "*.xlsx"):
        assert pattern in ignored


def test_no_supplier_name_in_shared_data(tracker_bytes):
    names = {l["attributaire"] for d in importer.preview(tracker_bytes)["dossiers"] for l in d["lots"] if l["attributaire"]}
    names = {n for n in names if len(n) > 4}
    shipped = "\n".join(p.read_text(encoding="utf-8", errors="ignore") for p in DATA.rglob("*") if p.is_file() and p.suffix in (".json", ".jsonl", ".md", ".txt", ".html"))
    assert not [n for n in names if n in shipped]


def test_front_end_calls_no_external_service():
    # fonts are self-hosted (v5). The other hosts are documentation links inside library error messages and licence
    # comments (React, Redux under Recharts, Tailwind), shown at most in a console message, never fetched.
    allowed = {"fonts.googleapis.com", "fonts.gstatic.com", "www.w3.org", "reactjs.org", "react.dev", "redux.js.org",
               "redux-toolkit.js.org", "bit.ly", "tailwindcss.com"}
    hosts = {h for p in (ROOT / "afi" / "static").rglob("*") if p.suffix in (".html", ".js", ".css")
             for h in re.findall(r"https?://([a-zA-Z0-9.-]+)", p.read_text(encoding="utf-8"))}
    assert hosts <= allowed


def test_model_endpoint_is_local():
    client = pytest.importorskip("afi.agent.client")  # workstream B
    host = re.match(r"https?://([^:/]+)", client.BASE_URL).group(1)
    assert host in ("localhost", "127.0.0.1") or host.endswith(".ts.net") or re.match(r"(100|10|192\.168)\.", host)


# 7. Validation humaine: no reserved decision or external action runs automatically.
RESERVED = re.compile(r"attribu|award|elimin|sign|notif|pay|paiement|liber|release|send|envoyer", re.I)


def test_no_route_performs_a_reserved_action():
    app = create_app("sqlite://")
    writes = [r.path for r in app.routes if getattr(r, "methods", set()) & {"POST", "PUT", "PATCH", "DELETE"}]
    assert writes and not [p for p in writes if RESERVED.search(p)]


# 8. Traçabilité: sources, versions, calculations and validations can be consulted.
def test_correction_is_traced(client):
    dos = next(i for i in client.get("/api/portfolio").json()["items"] if i["ref"] == "AO 11/2026")
    opening = next(x for x in client.get(f"/api/dossiers/{dos['id']}").json()["dates"] if x["kind"] == "opening")
    client.post(f"/api/dates/{opening['id']}/correct", json={"value": "2026-08-12", "reason": "PV d'ouverture, p. 1"})
    h = client.get(f"/api/dossiers/{dos['id']}/history").json()[-1]
    assert h["action"] == "correct" and h["before"] and h["after"] and h["reason"]
    assert all(k in h for k in ("actor", "at")), h.keys()
