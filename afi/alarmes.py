"""Alarms by SMS and email (SPEC module 30): levels per rule, the outbox and its delivery.

These are internal reminders to AFI staff, never the notification of a marché: nothing here writes to a supplier or a
commission. A message carries only the reference, the échéance, its date, the days left, its category and a link; the
template takes no other field, so no supplier name or amount can enter it."""
from datetime import date, datetime, time, timedelta
import json
from pathlib import Path

from sqlalchemy import JSON, DateTime, Integer, String, Text, UniqueConstraint, select
from sqlalchemy.orm import Mapped, mapped_column

from . import canaux
from .db import Base

RULES_FILE = Path(__file__).resolve().parents[1] / "data" / "rules.json"
# Default levels when a rule sets none (category interne, never presented as legal delays).
DEFAULT_LEVELS = [
    {"offset_days": -7, "canaux": ["email"], "destinataires": ["owner", "charge"]},
    {"offset_days": -3, "canaux": ["email", "sms"], "destinataires": ["owner", "charge"]},
    {"offset_days": 0, "canaux": ["email", "sms"], "destinataires": ["owner", "charge"]},
    {"offset_days": 1, "canaux": ["sms"], "destinataires": ["chef_service"]},
]
MAX_ATTEMPTS = 3
CATEGORY_FR = {"reglementaire": "réglementaire", "contractuel": "contractuel", "interne": "interne AFI", "indicatif": "indicatif"}


class Contact(Base):
    """A member of AFI staff who may receive alarms, once they consent. `role` maps the rules' owners to people."""
    __tablename__ = "contact"
    id: Mapped[int] = mapped_column(primary_key=True)
    user: Mapped[str] = mapped_column(String(80), unique=True)
    role: Mapped[str] = mapped_column(String(40))  # charge | chef_service | df | dg | ...
    email: Mapped[str | None] = mapped_column(String(200))
    phone: Mapped[str | None] = mapped_column(String(40))
    canaux: Mapped[list] = mapped_column(JSON, default=lambda: ["email", "sms"])
    heures_sms: Mapped[str] = mapped_column(String(11), default="07:30-19:00")
    consent_at: Mapped[datetime | None] = mapped_column(DateTime)


class Alarme(Base):
    __tablename__ = "alarme"
    __table_args__ = (UniqueConstraint("echeance_key", "level", "canal", "user"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    echeance_key: Mapped[str] = mapped_column(String(120))
    level: Mapped[str] = mapped_column(String(10))  # J-7, J-3, J0, J+1, test
    canal: Mapped[str] = mapped_column(String(10))  # email | sms
    user: Mapped[str] = mapped_column(String(80))
    role: Mapped[str] = mapped_column(String(40))
    dossier_id: Mapped[int | None] = mapped_column(Integer)
    subject: Mapped[str] = mapped_column(Text)
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(10), default="queued")  # queued | sent | failed | preview
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    last_error: Mapped[str | None] = mapped_column(Text)
    gateway_id: Mapped[str | None] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime)


def rules():
    return {row["id"]: row for row in json.loads(RULES_FILE.read_text(encoding="utf-8"))}


def levels(rule):
    return rule.get("alarmes") or DEFAULT_LEVELS


def level_name(offset):
    return "J0" if offset == 0 else f"J{offset:+d}".replace("+", "+")


def message(ref, label, due, days_left, category, link):
    """The fixed template. Its parameters are the only things a message can say."""
    when = "aujourd'hui" if days_left == 0 else (f"dans {days_left} j" if days_left > 0 else f"dépassée de {-days_left} j")
    text = f"AFI Marchés · {ref} · {label} le {due:%d/%m/%Y} ({when}) · {CATEGORY_FR.get(category, category)} · {link}"
    return f"AFI Marchés · {ref} · {label} ({when})", text


def recipients(destinataires, owner_role, contacts):
    """Rules name roles; « owner » is the rule's owner, « charge » the chargé (always copied)."""
    wanted = {owner_role if who == "owner" else who for who in destinataires}
    return [contact for contact in contacts if contact.role in wanted and contact.consent_at]


def plan(session, views, today, base_url="http://127.0.0.1:8000"):
    """Queue every level reached today for open échéances; the unique key makes a level fire once per channel and person."""
    table = rules()
    contacts = list(session.scalars(select(Contact)))
    existing = set(session.execute(select(Alarme.echeance_key, Alarme.level, Alarme.canal, Alarme.user)).all())
    queued = []
    for view in views:
        for row in view["echeances"]:
            rule = table.get(row["rule_id"])
            if not rule or row["state"] == "done" or not row.get("alert", True):
                continue
            due = date.fromisoformat(row["due"])
            key = f"{view['id']}:{row['rule_id']}:{row['due']}"
            reached = [level for level in levels(rule) if (today - due).days >= level["offset_days"]]
            if not reached:
                continue
            level = max(reached, key=lambda item: item["offset_days"])  # only the latest level reached, not a backlog
            name = level_name(level["offset_days"])
            subject, body = message(view["ref"], row["label_fr"], due, (due - today).days, row["category"],
                                    f"{base_url}/#dossier/{view['id']}")
            for contact in recipients(level["destinataires"], row.get("owner_role", "charge"), contacts):
                for canal in level["canaux"]:
                    if canal not in (contact.canaux or []) or (key, name, canal, contact.user) in existing:
                        continue
                    alarm = Alarme(echeance_key=key, level=name, canal=canal, user=contact.user, role=contact.role,
                                   dossier_id=view["id"], subject=subject, body=body)
                    session.add(alarm)
                    existing.add((key, name, canal, contact.user))
                    queued.append(alarm)
    session.flush()
    return queued


def schedule(view, contacts, sent, today):
    """For one dossier: every open échéance that alerts, each level's date, channels and recipients, and what the outbox
    already holds for it (status). `sent`: Alarme rows of this dossier. Roles nobody covers are listed, not guessed."""
    table, out = rules(), []
    for row in view["echeances"]:
        rule = table.get(row["rule_id"])
        if not rule or row["state"] == "done" or not row.get("alert", True):
            continue
        due = date.fromisoformat(row["due"])
        key = f"{view['id']}:{row['rule_id']}:{row['due']}"
        levels_out = []
        for level in levels(rule):
            name = level_name(level["offset_days"])
            wanted = sorted({row.get("owner_role", "charge") if w == "owner" else w for w in level["destinataires"]})
            people = recipients(level["destinataires"], row.get("owner_role", "charge"), contacts)
            levels_out.append({
                "level": name, "on": (due + timedelta(days=level["offset_days"])).isoformat(), "canaux": level["canaux"],
                "roles": wanted, "people": [{"user": c.user, "role": c.role, "canaux": [k for k in level["canaux"] if k in (c.canaux or [])]}
                                            for c in people],
                "uncovered": [r for r in wanted if not any(c.role == r for c in people)],
                "reached": (today - due).days >= level["offset_days"],
                "outbox": [{"canal": a.canal, "user": a.user, "status": a.status, "sent_at": a.sent_at and a.sent_at.isoformat(timespec="minutes")}
                           for a in sent if a.echeance_key == key and a.level == name]})
        out.append({"rule_id": row["rule_id"], "label_fr": row["label_fr"], "label_ar": row["label_ar"], "due": row["due"],
                    "days": row["days"], "state": row["state"], "category": row["category"], "levels": levels_out})
    return out


def in_hours(heures, now):
    start, end = (time.fromisoformat(part) for part in (heures or "07:30-19:00").split("-"))
    return start <= now.time() <= end


def deliver(session, now=None):
    """Send what is queued: preview when the channel is not configured, retry on failure (at most MAX_ATTEMPTS),
    SMS outside the person's hours wait."""
    now = now or datetime.now()
    contacts = {contact.user: contact for contact in session.scalars(select(Contact))}
    done = []
    for alarm in session.scalars(select(Alarme).where(Alarme.status.in_(["queued", "failed"]),
                                                      Alarme.attempts < MAX_ATTEMPTS)):
        contact = contacts.get(alarm.user)
        if not contact or not contact.consent_at:
            continue
        if alarm.canal == "sms" and not in_hours(contact.heures_sms, now):
            continue
        alarm.attempts += 1
        try:
            if alarm.canal == "email":
                answer = canaux.deliver_email(contact.email, alarm.subject, alarm.body) if contact.email else None
            else:
                answer = canaux.deliver_sms(contact.phone, alarm.body) if contact.phone else None
        except canaux.ChannelError as error:
            alarm.status, alarm.last_error = "failed", str(error)
            done.append(alarm)
            continue
        alarm.status = "sent" if answer else "preview"
        alarm.gateway_id, alarm.sent_at, alarm.last_error = answer, now, None
        done.append(alarm)
    session.flush()
    return done


def plan_digest(session, views, today, now=None):
    """The 8:00 digest (stories 75–76, 185): from AFI_DIGEST_AT, one email a day per consented contact who accepts email."""
    import os
    from . import alerts
    now = now or datetime.now()
    if now.strftime("%H:%M") < os.getenv("AFI_DIGEST_AT", "08:00"):
        return []
    key = f"digest:{today.isoformat()}"
    done = {user for (user,) in session.execute(select(Alarme.user).where(Alarme.echeance_key == key))}
    text = alerts.digest(views, today)
    if not any(text["counts"].values()):  # nothing late or due this week: no email
        return []
    queued = [Alarme(echeance_key=key, level="digest", canal="email", user=c.user, role=c.role,
                     subject=text["subject"], body=text["body"])
              for c in session.scalars(select(Contact)) if c.consent_at and "email" in (c.canaux or []) and c.user not in done]
    session.add_all(queued)
    session.flush()
    return queued


def on_tick(session, views, today):
    """Listener of the rules tick (module 29)."""
    plan(session, views, today)
    plan_digest(session, views, today)
    deliver(session)


def view(alarm):
    return {"id": alarm.id, "echeance_key": alarm.echeance_key, "level": alarm.level, "canal": alarm.canal,
            "user": alarm.user, "role": alarm.role, "dossier_id": alarm.dossier_id, "subject": alarm.subject,
            "body": alarm.body, "status": alarm.status, "attempts": alarm.attempts, "last_error": alarm.last_error,
            "created_at": alarm.created_at.isoformat(timespec="seconds") if alarm.created_at else None,
            "sent_at": alarm.sent_at.isoformat(timespec="seconds") if alarm.sent_at else None}


def contact_view(contact):
    return {"user": contact.user, "role": contact.role, "email": contact.email, "phone": contact.phone,
            "canaux": contact.canaux, "heures_sms": contact.heures_sms,
            "consent_at": contact.consent_at.isoformat(timespec="seconds") if contact.consent_at else None}
