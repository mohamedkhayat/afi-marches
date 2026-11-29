"""The bell and the 8:00 digest (stories 75–77, 128, 185) on a synthetic dossier."""
from datetime import date, datetime

from fastapi.testclient import TestClient

from afi import alarmes, alerts, store
from afi.api import create_app
from afi.db import DateRef, Dossier, Lot, make_sessionmaker

TODAY = date(2026, 11, 28)


def seeded():
    sessions = make_sessionmaker("sqlite://")
    s = sessions()
    # opened 10/08, provisional: J120 on 09/12 (in 11 days), J60 and J90 already late
    d = Dossier(ref="AO EXEMPLE/2026", objet="Fournitures synthétiques",
                dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=False)],
                lots=[Lot(num=1, amount=123456.0, attributaire="Société Confidentielle")])
    s.add(d)
    s.commit()
    return s, [store.dossier_view(d, TODAY)]


def test_bell_lists_late_first_and_offers_to_confirm_the_provisional_basis():
    s, views = seeded()
    rows = alerts.open_alerts(views, TODAY)
    assert rows and rows[0]["days"] < 0 and all(r["days"] <= alerts.HORIZON_DAYS for r in rows)
    j120 = next(r for r in rows if r["rule_id"] == "j120")
    assert j120["provisional"] and j120["confirm"]["kind"] == "opening" and j120["confirm"]["value"] == "2026-08-10"


def test_digest_lists_late_today_and_week_and_never_a_supplier_or_amount():
    s, views = seeded()
    text = alerts.digest(views, TODAY)
    assert "AO EXEMPLE/2026" in text["body"] and text["counts"]["En retard"] >= 1
    assert "Confidentielle" not in text["body"] and "123" not in text["body"]


def test_digest_is_queued_once_a_day_from_8h_for_consenting_contacts():
    s, views = seeded()
    s.add_all([alarmes.Contact(user="S. Ben Ali", role="charge", email="x@example.test", canaux=["email"], consent_at=datetime(2026, 11, 1)),
               alarmes.Contact(user="Sans accord", role="charge", email="y@example.test", canaux=["email"])])
    s.flush()
    assert alarmes.plan_digest(s, views, TODAY, now=datetime(2026, 11, 28, 7, 59)) == []
    [a] = alarmes.plan_digest(s, views, TODAY, now=datetime(2026, 11, 28, 8, 0))
    assert a.user == "S. Ben Ali" and a.level == "digest" and a.echeance_key == "digest:2026-11-28"
    assert alarmes.plan_digest(s, views, TODAY, now=datetime(2026, 11, 28, 9, 0)) == []  # once a day
    assert alarmes.deliver(s)[0].status == "preview"  # no SMTP configured: shown in the app


def test_bell_and_digest_routes(tmp_path):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    client = TestClient(create_app(url, today=TODAY))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="x", dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=False)]))
        s.commit()
    bell = client.get("/api/alertes").json()
    assert bell and client.post(f"/api/dates/{bell[0]['confirm']['id']}/confirm").status_code == 200
    assert not any(r["provisional"] for r in client.get("/api/alertes").json())  # confirmed: the basis is firm now
    assert client.get("/api/alarmes/digest").json()["subject"].startswith("AFI Marchés ·")


def test_no_digest_when_nothing_is_due():
    sessions = make_sessionmaker("sqlite://")
    s = sessions()
    s.add(alarmes.Contact(user="S. Ben Ali", role="charge", email="x@example.test", canaux=["email"], consent_at=datetime(2026, 11, 1)))
    s.flush()
    assert alarmes.plan_digest(s, [], TODAY, now=datetime(2026, 11, 28, 9, 0)) == []
