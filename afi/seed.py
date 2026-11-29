"""Import AFI's tracker into the local DB.

uv run python -m afi.seed "path/to/as .xlsx" [--reset] [--anonymise]
  --reset      start from an empty DB (demo reset)
  --anonymise  supplier names → « Soumissionnaire A… », amounts × one factor (dates stay real); for traces (SPEC module 25)
"""
import os
import sys
from pathlib import Path

from sqlalchemy import select

from .db import ImportBatch, Lot, make_sessionmaker

SCALE = 0.73  # one factor for every amount: ratios and rankings stay, real amounts can't be read back


def anonymise(session) -> int:
    names = {}
    for lot in session.scalars(select(Lot)):
        if lot.attributaire:
            lot.attributaire = names.setdefault(lot.attributaire, f"Soumissionnaire {_label(len(names))}")
        if lot.amount:
            lot.amount = round(lot.amount * SCALE, 3)
    for b in session.scalars(select(ImportBatch)):
        b.preview = {}  # the stored preview still holds the real names and amounts
    session.commit()
    return len(names)


def _label(i: int) -> str:  # A…Z, then AA, AB…
    return chr(65 + i) if i < 26 else _label(i // 26 - 1) + chr(65 + i % 26)


def main(argv: list[str]) -> None:
    path = Path(next(a for a in argv if not a.startswith("--")))
    url = os.environ.get("AFI_DB", "sqlite:///afi.db")
    if "--reset" in argv:  # drop the tables rather than delete the file: Windows locks afi.db while a server has it open
        from sqlalchemy import create_engine
        from .db import Base
        engine = create_engine(url)
        Base.metadata.drop_all(engine)
        engine.dispose()
    from fastapi.testclient import TestClient
    from .api import create_app
    c = TestClient(create_app(url))
    p = c.post("/api/import/preview", files={"file": (path.name, path.read_bytes())}).json()
    print("aperçu :", p["summary"])
    print("import :", c.post(f"/api/import/{p['id']}/commit", json={"confirm_green": True}).json())
    # the annual plan (module 28), when the AFI's file sits in the same Drive folder: révision 0 of its year
    plans = sorted(path.parent.parent.glob("المخطط التقديري*.xlsx"))
    if plans and "--no-plan" not in argv:
        r = c.post("/api/plan/import", data={"year": "2026"}, files={"file": (plans[-1].name, plans[-1].read_bytes())})
        print("plan :", f"{len(r.json().get('lignes', []))} lignes (révision 0)" if r.status_code == 200 else r.json())
    if "--anonymise" in argv:
        with make_sessionmaker(url)() as s:
            print("anonymisé :", anonymise(s), "soumissionnaires")


if __name__ == "__main__":
    main(sys.argv[1:])
