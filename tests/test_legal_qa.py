"""The legal Q&A set (tests/legal_qa.jsonl): every expected article exists in the decree, every language of the grid is
covered, and offline retrieval (FTS and the lexique, no model, no embeddings) finds each question's article."""
import json
from datetime import date
from pathlib import Path

from afi.agent import legal

ROWS = [json.loads(line) for line in (Path(__file__).parent / "legal_qa.jsonl").read_text(encoding="utf-8").splitlines() if line.strip()]
TOP_K = 8
# every question finds its article offline (FTS + data/legal/lexique.json, no embeddings): 30/30 on 29/11/2026


def test_every_expected_article_exists_and_ids_are_unique():
    known = legal.articles()
    assert len({r["id"] for r in ROWS}) == len(ROWS) >= 30
    for r in ROWS:
        assert r["expected"] and set(r["expected"]) <= set(known), r["id"]


def test_the_grid_languages_are_covered():
    assert {"fr", "ar", "tn", "tn-arabizi"} <= {r["lang"] for r in ROWS}


def test_offline_retrieval_finds_every_expected_article_in_every_language():
    missed = [r["id"] for r in ROWS
              if not set(r["expected"]) & set(legal.search(r["question"], at=date(2026, 11, 28))["retrieved"][:TOP_K])]
    assert not missed, missed


def test_the_lexique_only_adds_words_the_decree_uses():
    corpus = set(" ".join(text for text, _ in legal.lexical_corpus().values()).split())
    for _, add in legal.lexique():
        assert set(add) <= corpus, set(add) - corpus


def test_with_the_local_embedding_model_every_article_is_found_too(monkeypatch):
    """The demo's route: embeddings (models/multilingual-e5-small, gitignored) alternating with FTS and the lexique."""
    import pytest
    if not (legal.LOCAL_MODEL / "model.safetensors").is_file():
        pytest.skip("modèle d'embeddings absent (models/multilingual-e5-small)")
    pytest.importorskip("sentence_transformers")
    monkeypatch.setenv("AFI_EMBEDDING_MODEL", str(legal.LOCAL_MODEL))
    first = legal.search(ROWS[0]["question"], at=date(2026, 11, 28))
    assert first["embedding_status"] == "ok"
    missed = [r["id"] for r in ROWS
              if not set(r["expected"]) & set(legal.search(r["question"], at=date(2026, 11, 28))["retrieved"][:TOP_K])]
    assert not missed, missed
