"""Tableau de bord (SPEC module 27): the home page, built only from existing functions. Nothing is computed twice: the
échéances come from the rules engine (store.dossier_view), the ranking from afi.dg.critical, the plan from afi.plan, the
alarms from the outbox of module 30."""
from datetime import date, datetime, timedelta

from .rules import PHASES

MODELES_FR = {"prorogation": "Demande de prorogation", "convocation": "Convocation de la commission",
              "relance_evaluation": "Rappel à la commission d'évaluation", "synthese_dg": "Synthèse pour la DG"}


def draft_labels(modele):
    """The draft's name as the catalogue (data/documents.json) gives it, in French and Arabic; never the modèle's id."""
    row = next((d for d in catalogue_rows() if d.get("modele") == modele or d["id"] == modele), None)
    fr = MODELES_FR.get(modele) or (row or {}).get("label_fr") or modele.replace("_", " ").capitalize()
    return {"label": fr, "label_ar": (row or {}).get("label_ar") or fr}


def catalogue_rows():
    import json
    from pathlib import Path
    path = Path(__file__).resolve().parents[1] / "data" / "documents.json"
    return json.loads(path.read_text(encoding="utf-8"))["documents"] if path.exists() else []


def week_start(day):
    return day - timedelta(days=day.weekday())


def dashboard(views, ranking, plan_rows, outbox, drafts, role, user, today, since=None):
    """views: store.dossier_view dicts; ranking: afi.dg.critical; plan_rows: afi.plan.execution_du_plan; outbox: alarm
    views; drafts: [{id, dossier_id, ref, modele, created_at}]. `role` « charge » sees the user's dossiers only.
    `since` (ISO datetime): alarms created after it; alarms carry the real clock, the échéances the app's day."""
    if role == "charge":
        views = [view for view in views if view.get("charge") == user]
        refs = {view["ref"] for view in views}
        ranking = [row for row in ranking if row["ref"] in refs]
        drafts = [row for row in drafts if row["ref"] in refs]
    open_rows = [(view, row) for view in views for row in view["echeances"] if row["state"] != "done" and row.get("alert", True)]
    days = lambda row: (date.fromisoformat(row["due"]) - today).days
    planned_to_date = [row for row in plan_rows if row["planned"].get("ouverture") and date.fromisoformat(row["planned"]["ouverture"]) <= today]
    launched = [row for row in planned_to_date if row["launched"]]
    kpis = {
        "par_phase": [{"phase": index, "label": label, "n": sum(view["phase"] == index for view in views)}
                      for index, label in enumerate(PHASES)],
        "en_retard": sum(days(row) < 0 for _, row in open_rows),
        "sous_7j": sum(0 <= days(row) <= 7 for _, row in open_rows),
        "sous_30j": sum(0 <= days(row) <= 30 for _, row in open_rows),
        "offres_expirant": sum(row["rule_id"] == "j120" and days(row) <= 30 for _, row in open_rows),
        "execution_plan": {"lancees": len(launched), "prevues": len(planned_to_date),
                           "taux": round(100 * len(launched) / len(planned_to_date)) if planned_to_date else None},
    }
    weeks = {}
    for view, row in sorted(open_rows, key=lambda pair: pair[1]["due"]):
        if 0 <= days(row) <= 30:
            start = week_start(date.fromisoformat(row["due"])).isoformat()
            weeks.setdefault(start, []).append({"dossier_id": view["id"], "ref": view["ref"], "rule_id": row["rule_id"],
                                                "label_fr": row["label_fr"], "label_ar": row["label_ar"], "due": row["due"],
                                                "days": days(row), "state": row["state"], "category": row["category"]})
    months = {}
    for row in plan_rows:
        planned = row["planned"].get("ouverture")
        if planned:
            month = months.setdefault(planned[:7], {"mois": planned[:7], "prevues": 0, "lancees": 0})
            month["prevues"] += 1
            month["lancees"] += row["launched"]
    if since:
        today_alarms = [row for row in outbox if (row.get("created_at") or "") >= since]
    else:
        today_alarms = [row for row in outbox if (row.get("created_at") or "")[:10] == today.isoformat()]
    non_programmes = [{"dossier_id": view["id"], "ref": view["ref"], "objet": view["objet"],
                       "action": "proposer l'inscription au plan"} for view in views if view.get("hors_plan")]
    return {
        "role": role, "kpis": kpis,
        "echeancier": [{"semaine": start, "items": items} for start, items in sorted(weeks.items())],
        "plan_execution": {"mois": [months[key] for key in sorted(months)],
                           "lignes": sorted(plan_rows, key=lambda row: -(row["slippage_days"] or 0))},
        "a_traiter": {"critiques": ranking[:5], "brouillons": [{**row, **draft_labels(row["modele"])} for row in drafts[:8]]},
        "alarmes": {"counts": {status: sum(row["status"] == status for row in today_alarms)
                               for status in ("sent", "queued", "failed", "preview")},
                    "items": today_alarms[:10]},
        "non_programmes": non_programmes,
        "updated_at": datetime.now().isoformat(timespec="seconds"),
    }
