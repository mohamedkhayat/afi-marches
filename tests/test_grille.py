"""Contracts behind the jury grid (Guide d'évaluation_AgenticHack.xlsx; SPEC « Jury grid coverage »).
Same pattern as test_acceptance.py: tests for modules that do not exist yet skip until the module lands."""
import json
from datetime import date, timedelta
from pathlib import Path

import pytest

QUESTIONS = Path(__file__).parent / "grille" / "questions.jsonl"
# Grid lines the jury tests by asking the assistant (ergonomie and reconnaissance vocale are tested by hand).
CHAT_LINES = {"intention", "multilingue", "semantique", "adaptation", "exploitation_ia", "architecture", "extensibilite",
              "fluidite", "qualite", "perimetre", "passation_preparation", "passation_verification", "passation_offres",
              "execution", "dg"}


def test_every_grid_line_has_a_question():
    rows = [json.loads(l) for l in QUESTIONS.read_text(encoding="utf-8").splitlines() if l.strip()]
    assert all({"line", "lang", "turns", "tools", "must", "must_not"} <= r.keys() and r["turns"] for r in rows)
    assert CHAT_LINES <= {r["line"] for r in rows}
    assert {"fr", "ar", "en", "tn", "tn-arabizi"} <= {r["lang"] for r in rows if r["line"] == "multilingue"}


def test_execution_behind_schedule_is_analysed():
    execution = pytest.importorskip("afi.execution")  # workstream A
    start = date(2026, 1, 1)
    m = {"start": start, "duration_days": 200, "physical_pct": 40, "amount_ttc": 1_000_000,  # synthetic marché
         "penalty_per_day": 0.001, "penalty_cap": 0.05}
    a = execution.analyse(m, start + timedelta(days=130))  # 65 % of the delay elapsed
    assert a["time_pct"] == 65 and a["gap_pts"] == 25
    assert a["projected_end"] == start + timedelta(days=325) and a["delay_days"] == 125
    assert a["penalty_capped"] is True and a["penalty_indicative"] == 50_000  # 125 ‰ capped at 5 %
    assert a["risk"] == "critique" and a["actions"] and a["steps"]


def test_passation_asks_for_the_amount_then_prepares():
    passation = pytest.importorskip("afi.passation")  # workstream A
    p = passation.prepare({"object": "50 ordinateurs", "category": "etudes_tic"})
    assert "amount_ttc" in p["missing"]
    p = passation.prepare({"object": "50 ordinateurs", "category": "etudes_tic", "amount_ttc": 150_000})
    assert not p["missing"]
    assert p["procedure"]["eligible"] and p["procedure"]["commission"] == "cas"
    assert p["pieces"] and p["planning"] and all(s["date"] and s["source"] for s in p["planning"])


def test_dg_ranking_lists_the_expiring_offers(client):
    pytest.importorskip("afi.dg")  # workstream A
    r = client.get("/api/dg/critical").json()
    assert [x["score"] for x in r] == sorted((x["score"] for x in r), reverse=True)
    assert all(x["reasons"] for x in r)
    assert {"AO 10/2026", "AO 14/2026", "AO 15/2026"} <= {x["ref"] for x in r}


def test_dg_synthesis_is_a_word_draft_from_the_ranking(client):
    from io import BytesIO
    from docx import Document
    r = client.get("/api/dg/synthese")
    assert r.status_code == 200 and r.headers["content-type"].startswith("application/vnd.openxmlformats")
    text = "\n".join(p.text for p in Document(BytesIO(r.content)).paragraphs)
    assert "PROJET À VALIDER" in text and "{{" not in text and "[À compléter" not in text
    assert all(ref in text for ref in ("AO 10/2026", "AO 14/2026", "AO 15/2026"))  # in « Actions proposées »


def test_a_new_assistant_is_one_registry_entry():
    assistants = pytest.importorskip("afi.agent.assistants")  # workstream B
    m = assistants.REGISTRY["marches"]
    assert m.scope and m.tools and all(callable(t) for t in m.tools.values())
    assert len(assistants.REGISTRY) >= 2  # the stub second assistant shows extensibility


def test_modele_text_for_the_letter_view(client):
    m = client.get("/api/modeles/prorogation").json()
    assert m["paragraphs"] and any("{{ref_ao}}" in p for p in m["paragraphs"])
    assert "PROJET À VALIDER" not in m["paragraphs"]
    assert client.get("/api/modeles/..%2Fslots").status_code == 404
