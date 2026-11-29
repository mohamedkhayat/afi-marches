"""Alarm routes (SPEC module 30). Write paths say `alarmes`, `contacts` and `canaux`, never `notif`, `send` or `envoyer`
(pinned by test_no_route_performs_a_reserved_action): nothing here notifies a supplier or a commission."""
from datetime import date, datetime
import os

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import alarmes, live, store
from .db import Dossier


class ContactIn(BaseModel):
    role: str = Field(min_length=1, max_length=40)
    email: str | None = Field(None, max_length=200)
    phone: str | None = Field(None, max_length=40)
    canaux: list[str] = Field(default_factory=lambda: ["email", "sms"])
    heures_sms: str = Field("07:30-19:00", pattern=r"^\d{2}:\d{2}-\d{2}:\d{2}$")
    consent: bool = False


class Test(BaseModel):
    user: str


def router(db, now):
    r = APIRouter(prefix="/api")

    @r.get("/alarmes")
    def outbox(day: date | None = None, s=Depends(db)):
        """The outbox of the day (or every day): what was sent, queued, failed or shown as a preview."""
        query = select(alarmes.Alarme).order_by(alarmes.Alarme.created_at.desc(), alarmes.Alarme.id.desc())
        rows = list(s.scalars(query))
        if day:
            rows = [row for row in rows if row.created_at and row.created_at.date() == day]
        counts = {status: sum(row.status == status for row in rows) for status in ("sent", "queued", "failed", "preview")}
        return {"counts": counts, "items": [alarmes.view(row) for row in rows[:200]],
                "channels": {"email": alarmes.canaux.email_configured(), "sms": alarmes.canaux.sms_configured()}}

    @r.post("/alarmes/run")
    def run(s=Depends(db)):
        """« Lancer maintenant »: the same pass as the tick."""
        today = now()
        views = [store.dossier_view(row, today) for row in s.scalars(select(Dossier).order_by(Dossier.id))]
        queued = alarmes.plan(s, views, today)
        delivered = alarmes.deliver(s)
        s.commit()
        return {"queued": len(queued), "delivered": [alarmes.view(row) for row in delivered]}

    @r.get("/dossiers/{id_}/rappels")
    def rappels(id_: int, s=Depends(db)):
        """The SMS and email reminders of one dossier: when each level goes, to whom, and its status in the outbox."""
        dossier = s.get(Dossier, id_)
        if dossier is None:
            raise HTTPException(404, "Dossier introuvable")
        today = now()
        view = store.dossier_view(dossier, today)
        sent = list(s.scalars(select(alarmes.Alarme).where(alarmes.Alarme.dossier_id == id_)))
        return {"channels": {"email": alarmes.canaux.email_configured(), "sms": alarmes.canaux.sms_configured()},
                "echeances": alarmes.schedule(view, list(s.scalars(select(alarmes.Contact))), sent, today)}

    @r.get("/contacts")
    def contacts(s=Depends(db)):
        return [alarmes.contact_view(row) for row in s.scalars(select(alarmes.Contact).order_by(alarmes.Contact.user))]

    @r.put("/contacts/{user}")
    def save_contact(user: str, body: ContactIn, s=Depends(db)):
        if not set(body.canaux) <= {"email", "sms"}:
            raise HTTPException(422, "canaux : email ou sms")
        row = s.scalar(select(alarmes.Contact).where(alarmes.Contact.user == user)) or alarmes.Contact(user=user)
        row.role, row.email, row.phone, row.canaux, row.heures_sms = body.role, body.email, body.phone, body.canaux, body.heures_sms
        row.consent_at = (row.consent_at or datetime.now()) if body.consent else None  # no alarm without consent
        s.add(row)
        s.commit()
        return alarmes.contact_view(row)

    @r.post("/canaux/test")
    def test_channels(body: Test, s=Depends(db)):
        """« Tester les canaux »: one message per channel to the person's own contact, now."""
        contact = s.scalar(select(alarmes.Contact).where(alarmes.Contact.user == body.user))
        if not contact or not contact.consent_at:
            raise HTTPException(409, "contact sans consentement : enregistrez vos coordonnées et votre accord d'abord")
        stamp = datetime.now().isoformat(timespec="seconds")
        link = os.getenv("AFI_PUBLIC_URL", "http://127.0.0.1:8000")
        for canal in contact.canaux:
            s.add(alarmes.Alarme(echeance_key=f"test:{stamp}", level="test", canal=canal, user=contact.user,
                                 role=contact.role, subject="AFI Marchés · message de test",
                                 body=f"AFI Marchés · message de test des alarmes ({stamp}) · {link}"))
        s.flush()
        delivered = alarmes.deliver(s, now=datetime.combine(now(), datetime.now().time()))
        s.commit()
        live.HUB.publish("alarme", None, f"Test des canaux pour {contact.user}", f"اختبار القنوات: {contact.user}")
        return {"delivered": [alarmes.view(row) for row in delivered]}

    return r
