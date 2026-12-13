import os
from datetime import date
from pathlib import Path

import pytest

os.environ.setdefault("AFI_TICK_SECONDS", "0")  # tests run the tick by hand (tests/test_live.py), never in a thread
from fastapi.testclient import TestClient

from afi.api import create_app

os.environ.setdefault("AFI_VEILLE_AUTO", "0")  # the daily veille reads the network: never from the tests
os.environ.setdefault("AFI_EMBEDDING_MODEL", "off")  # deterministic and fast; test_legal_qa turns it on

@pytest.fixture(autouse=True)
def isolated_providers(tmp_path, monkeypatch):
    """Never the real Administration › Modèles choice or its keys: the environment and data/agent.json, as before."""
    monkeypatch.setenv("AFI_PROVIDERS_FILE", str(tmp_path / "providers.json"))


TRACKER = Path(__file__).parent.parent / "Cycle de vie des marchés publics" / "use case 2" / "as .xlsx"
TODAY = date(2026, 11, 27)


@pytest.fixture(scope="session")
def tracker_bytes():
    # AFI's file is confidential: kept locally, never committed. Tests needing it skip without it.
    if not TRACKER.exists():
        pytest.skip("tracker AFI absent")
    return TRACKER.read_bytes()


@pytest.fixture
def client(tracker_bytes):
    c = TestClient(create_app("sqlite://", today=TODAY))
    p = c.post("/api/import/preview", files={"file": ("as .xlsx", tracker_bytes)}).json()
    c.preview = p
    c.report = c.post(f"/api/import/{p['id']}/commit", json={"confirm_green": True}).json()
    return c
