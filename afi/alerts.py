"""Alerts (stories 72–77, 128): the bell's open alerts and the 8:00 digest, both built from the rules engine's échéances.

Pure functions over dossier views (store.dossier_view); the digest is queued as one email per consented contact by
module 30 (alarmes.plan_digest) and shown as a rendered preview in the app. Like every alarm, it carries only the
reference, the échéance, its date and its category: never a supplier name or an amount.
"""
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select

from . import store
from .db import Dossier

HORIZON_DAYS = 14  # the bell shows what is late or due within two weeks
CATEGORY_FR = {"reglementaire": "réglementaire", "contractuel": "contractuel", "interne": "interne AFI", "indicatif": "indicatif"}


def open_alerts(views, today, charge=None):
    """Open alerting échéances, late first then by date; a provisional one names the date to confirm (story 77)."""
    out = []
    for v in views:
        if charge and v.get("charge") != charge:
            continue
        for e in v["echeances"]:
            if not e.get("alert", True) or e["state"] == "done" or e["days"] > HORIZON_DAYS:
                continue
            confirm = next((d for d in v["dates"] if d["kind"] in (e.get("basis") or []) and d["value"] and not d["confirmed"]), None) \
                if e["provisional"] else None
            out.append({"dossier_id": v["id"], "ref": v["ref"], "rule_id": e["rule_id"], "label_fr": e.get("note_fr") or e["label_fr"],
                        "label_ar": e["label_ar"], "due": e["due"], "days": e["days"], "state": e["state"],
                        "category": e["category"], "provisional": e["provisional"],
                        "confirm": confirm and {"id": confirm["id"], "kind": confirm["kind"], "value": confirm["value"]}})
    return sorted(out, key=lambda a: (a["days"] >= 0, a["due"]))


def digest(views, today):
    """The 8:00 digest: everything due today and this week, and what is already late, in one email."""
    rows = [a for a in open_alerts(views, today) if a["days"] <= 7]
    sections = [("En retard", [a for a in rows if a["days"] < 0]), ("Aujourd'hui", [a for a in rows if a["days"] == 0]),
                ("Cette semaine", [a for a in rows if 0 < a["days"] <= 7])]
    lines = [f"AFI Marchés · échéances au {today:%d/%m/%Y}", ""]
    for title, items in sections:
        lines.append(f"{title} ({len(items)})")
        lines += [f"  · {a['ref']} · {a['label_fr']} · {date.fromisoformat(a['due']):%d/%m/%Y} · "
                  f"{CATEGORY_FR.get(a['category'], a['category'])}{' · date provisoire' if a['provisional'] else ''}" for a in items]
        lines.append("")
    subject = f"AFI Marchés · {len(rows)} échéance(s) au {today:%d/%m/%Y}"
    return {"subject": subject, "body": "\n".join(lines).rstrip(), "counts": {t: len(i) for t, i in sections}}


def router(db, now):
    r = APIRouter(prefix="/api")

    def views(s):
        today = now()
        return [store.dossier_view(row, today) for row in s.scalars(select(Dossier).order_by(Dossier.id))], today

    @r.get("/alertes")
    def bell(charge: str | None = None, s=Depends(db)):
        vs, today = views(s)
        return open_alerts(vs, today, charge)

    @r.get("/alarmes/digest")
    def digest_preview(s=Depends(db)):
        vs, today = views(s)
        return digest(vs, today)

    return r
