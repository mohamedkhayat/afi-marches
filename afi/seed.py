"""One-off: import AFI's tracker into the local DB. uv run python -m afi.seed "path/to/as .xlsx" """
import sys
from pathlib import Path

from fastapi.testclient import TestClient

from .api import app

path = Path(sys.argv[1])
c = TestClient(app)
p = c.post("/api/import/preview", files={"file": (path.name, path.read_bytes())}).json()
print("aperçu :", p["summary"])
print("import :", c.post(f"/api/import/{p['id']}/commit", json={"confirm_green": True}).json())
