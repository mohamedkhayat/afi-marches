"""Legal library (stories 69, 70, 133) and the portfolio export (story 20)."""
from datetime import date
from io import BytesIO

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from afi.api import create_app
from afi.agent import legal
from afi.db import DateRef, Dossier, make_sessionmaker


def app(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    c = TestClient(create_app(url, today=date(2026, 11, 28)))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Fournitures synthétiques",
                      dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]))
        s.commit()
    return c


def test_an_article_reference_comes_first_and_shows_its_version(tmp_path):
    c = app(tmp_path)
    for q, art in [("art. 72", 72), ("Que dit l'article 104 ?", 104), ("الفصل 54", 54)]:
        assert c.get("/api/library", params={"q": q}).json()["articles"][0]["article"] == art
    first = c.get("/api/library", params={"q": "art. 53"}).json()["articles"][0]
    assert first["id"] == "2014-1039/art53@2018-416" and first["date_effet"] == "2018-05-11"  # the version in force
    versions = c.get("/api/library/versions/2014-1039/art53").json()
    assert [v["id"] for v in versions][-1] == "2014-1039/art53@2018-416" and len(versions) == 2


def test_a_text_added_by_the_legal_administrator_is_searchable_but_never_cited(tmp_path):
    c = app(tmp_path)
    added = c.post("/api/library/texts", json={"kind": "circulaire", "title": "Circulaire sur la dématérialisation des offres",
                                               "text": "Toutes les offres sont déposées en ligne sur TUNEPS."}).json()
    assert added["added_by"] == "S. Ben Ali"
    assert [t["id"] for t in c.get("/api/library", params={"q": "dématérialisation"}).json()["texts"]] == [added["id"]]
    assert all(i in legal.articles() for i in legal.search("dématérialisation des offres", at=date(2026, 11, 28))["retrieved"])


def test_the_portfolio_exports_to_excel(tmp_path):
    c = app(tmp_path)
    sheet = load_workbook(BytesIO(c.get("/api/portfolio.xlsx").content)).active
    rows = list(sheet.iter_rows(values_only=True))
    assert rows[1][0] == "Référence" and rows[2][0] == "AO EXEMPLE/2026" and rows[2][5] is not None
