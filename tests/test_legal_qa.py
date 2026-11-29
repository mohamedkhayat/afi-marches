"""The legal Q&A set (tests/legal_qa.jsonl): every expected article exists in the decree, every language of the grid is
covered, and offline retrieval (FTS, no model) keeps at least its measured recall. Raise the floor when retrieval
improves; the derja and arabizi lines are scored with the model by tests/grille/run.py, not here."""
import json
from datetime import date
from pathlib import Path

from afi.agent import legal

ROWS = [json.loads(line) for line in (Path(__file__).parent / "legal_qa.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
TOP_K = 8
FLOOR_FR = 0.8  # measured 16/20 on 29/11/2026, offline FTS without embeddings (misses art. 54, 72, 103, 29)


def test_every_expected_article_exists_and_ids_are_unique():
    known = legal.articles()
    assert len({r["id"] for r in ROWS}) == len(ROWS) >= 30
    for r in ROWS:
        assert r["expected"] and set(r["expected"]) <= set(known), r["id"]


def test_the_grid_languages_are_covered():
    assert {"fr", "ar", "tn", "tn-arabizi"} <= {r["lang"] for r in ROWS}


def test_offline_retrieval_keeps_its_recall_in_french():
    rows = [r for r in ROWS if r["lang"] == "fr"]
    hits = [r["id"] for r in rows if set(r["expected"]) & set(legal.search(r["question"], at=date(2026, 11, 28))["retrieved"][:TOP_K])]
    assert len(hits) / len(rows) >= FLOOR_FR, sorted({r["id"] for r in rows} - set(hits))
