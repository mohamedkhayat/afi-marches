from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from afi.api import create_app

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
