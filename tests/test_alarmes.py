"""Alarms by SMS and email (SPEC module 30): levels, consent, dedup, preview, quiet hours, retries, safe content."""
from datetime import date, datetime
import inspect

from fastapi.testclient import TestClient

from afi import alarmes, canaux
from afi.api import create_app
from afi.db import DateRef, Dossier, make_sessionmaker
from afi import store


def setup(tmp_path, consent=True):
    url = "sqlite:///" + (tmp_path / "alarmes.db").as_posix()
    sessions = make_sessionmaker(url)
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Exemple",
                            dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]))
        for user, role in (("S. Ben Ali", "charge"), ("Chef de service", "chef_service")):
            session.add(alarmes.Contact(user=user, role=role, email=f"{role}@example.org", phone="+21600000000",
                                        canaux=["email", "sms"], consent_at=datetime(2026, 11, 1) if consent else None))
        session.commit()
    return url, sessions


def views(session, today):
    return [store.dossier_view(row, today) for row in session.query(Dossier)]


def test_a_level_fires_once_per_channel_and_person(tmp_path, monkeypatch):
    monkeypatch.delenv("AFI_SMTP_HOST", raising=False)
    monkeypatch.delenv("AFI_SMS_GATEWAY_URL", raising=False)
    _, sessions = setup(tmp_path)
    today = date(2026, 12, 6)  # J120 of AO EXEMPLE is 09/12/2026: three days before, J-3 (email and SMS)
    with sessions() as session:
        first = alarmes.plan(session, views(session, today), today)
        again = alarmes.plan(session, views(session, today), today)
        session.commit()
    j120 = [alarm for alarm in first if alarm.echeance_key.endswith(":j120:2026-12-09")]
    assert {(alarm.level, alarm.canal, alarm.user) for alarm in j120} == {("J-3", "email", "S. Ben Ali"), ("J-3", "sms", "S. Ben Ali")}
    assert again == []  # the unique key: never twice for the same échéance, level, channel and person


def test_no_alarm_reaches_a_person_without_consent(tmp_path):
    _, sessions = setup(tmp_path, consent=False)
    with sessions() as session:
        assert alarmes.plan(session, views(session, date(2026, 12, 6)), date(2026, 12, 6)) == []


def test_an_unconfigured_channel_stores_a_preview_and_sms_waits_for_the_hours(tmp_path, monkeypatch):
    monkeypatch.delenv("AFI_SMTP_HOST", raising=False)
    monkeypatch.delenv("AFI_SMS_GATEWAY_URL", raising=False)
    _, sessions = setup(tmp_path)
    today = date(2026, 12, 6)
    with sessions() as session:
        alarmes.plan(session, views(session, today), today)
        night = alarmes.deliver(session, now=datetime(2026, 12, 6, 22, 0))
        assert night and all(alarm.canal == "email" and alarm.status == "preview" for alarm in night)
        morning = alarmes.deliver(session, now=datetime(2026, 12, 7, 9, 0))
        assert morning and all(alarm.canal == "sms" and alarm.status == "preview" for alarm in morning)


def test_a_failed_send_is_retried_at_most_three_times(tmp_path, monkeypatch):
    monkeypatch.setenv("AFI_SMTP_HOST", "smtp.example.org")
    monkeypatch.setenv("AFI_SMTP_FROM", "afi@example.org")
    def broken(to, subject, body):
        raise canaux.ChannelError("SMTP : ConnectionRefusedError")
    monkeypatch.setattr(canaux, "deliver_email", broken)
    _, sessions = setup(tmp_path)
    today = date(2026, 12, 2)  # J-7 of J120 (09/12): email only
    with sessions() as session:
        alarmes.plan(session, views(session, today), today)
        for hour in (9, 10, 11, 12):
            alarmes.deliver(session, now=datetime(2026, 12, 2, hour, 0))
        emails = list(session.query(alarmes.Alarme).filter_by(canal="email"))
        assert emails and all(alarm.status == "failed" and alarm.attempts == 3 for alarm in emails)


def test_the_message_can_carry_no_supplier_name_or_amount():
    assert list(inspect.signature(alarmes.message).parameters) == ["ref", "label", "due", "days_left", "category", "link"]
    subject, body = alarmes.message("AO 11/2026", "Validité des offres (J120)", date(2026, 12, 9), 3, "contractuel",
                                    "http://afi/#dossier/1")
    assert body == ("AFI Marchés · AO 11/2026 · Validité des offres (J120) le 09/12/2026 (dans 3 j) · contractuel · "
                    "http://afi/#dossier/1")


def test_the_sms_gateway_request_is_in_one_place(monkeypatch):
    monkeypatch.setenv("AFI_SMS_GATEWAY_URL", "http://100.64.0.9:8080/")
    monkeypatch.setenv("AFI_SMS_GATEWAY_TOKEN", "jeton")
    request = canaux.gateway_request("+21600000000", "AFI Marchés · test")
    assert request["url"] == "http://100.64.0.9:8080/message"
    assert request["json"] == {"textMessage": {"text": "AFI Marchés · test"}, "phoneNumbers": ["+21600000000"]}


def test_routes_save_a_contact_and_test_the_channels(tmp_path, monkeypatch):
    monkeypatch.delenv("AFI_SMTP_HOST", raising=False)
    monkeypatch.delenv("AFI_SMS_GATEWAY_URL", raising=False)
    client = TestClient(create_app("sqlite:///" + (tmp_path / "routes.db").as_posix(), today=date(2026, 11, 28)))
    assert client.post("/api/canaux/test", json={"user": "S. Ben Ali"}).status_code == 409  # no contact, no consent
    saved = client.put("/api/contacts/S. Ben Ali", json={"role": "charge", "email": "moi@example.org", "canaux": ["email"],
                                                         "consent": True}).json()
    assert saved["consent_at"] and saved["canaux"] == ["email"]
    delivered = client.post("/api/canaux/test", json={"user": "S. Ben Ali"}).json()["delivered"]
    assert [(row["canal"], row["status"]) for row in delivered] == [("email", "preview")]
    outbox = client.get("/api/alarmes").json()
    assert outbox["counts"]["preview"] == 1 and outbox["channels"] == {"email": False, "sms": False}


def test_a_dossier_shows_when_each_reminder_goes_and_to_whom(tmp_path, monkeypatch):
    monkeypatch.delenv("AFI_SMTP_HOST", raising=False)
    monkeypatch.delenv("AFI_SMS_GATEWAY_URL", raising=False)
    url, sessions = setup(tmp_path)
    today = date(2026, 12, 6)
    with sessions() as session:
        alarmes.plan(session, views(session, today), today)
        alarmes.deliver(session, datetime(2026, 12, 6, 9, 0))
        session.commit()
    with TestClient(create_app(url, today=today)) as c:
        rows = {e["rule_id"]: e for e in c.get("/api/dossiers/1/rappels").json()["echeances"]}
    levels = {lv["level"]: lv for lv in rows["j120"]["levels"]}
    assert levels["J-7"]["on"] == "2026-12-02" and levels["J-3"]["canaux"] == ["email", "sms"]
    assert {o["status"] for o in levels["J-3"]["outbox"]} == {"preview"}  # channels not configured: stored as previews
    assert levels["J+1"]["roles"] == ["chef_service"] and not levels["J+1"]["reached"]
