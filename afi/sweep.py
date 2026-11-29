"""Morning sweep (SPEC module 14, stories 117–122): before anyone arrives, Amine runs the rules over the whole portfolio and
prepares the draft each open alert calls for (the rule's `modele` in data/rules.json). Nothing is sent or validated: each
draft waits in « Brouillons prêts » for a person to approve, open or dismiss it. One draft per alert, never two."""
from datetime import date, datetime, time as clock
import json
import os
from pathlib import Path
import time

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, String, Text, select
from sqlalchemy.orm import Mapped, mapped_column

from .db import Audit, Base, Dossier

RULES_FILE = Path(__file__).resolve().parents[1] / "data" / "rules.json"
ACTOR = "Amine (tournée du matin)"


class SweepRun(Base):
    __tablename__ = "sweep_run"
    id: Mapped[int] = mapped_column(primary_key=True)
    today: Mapped[date] = mapped_column(Date)
    trigger: Mapped[str] = mapped_column(String(20), default="bouton")  # bouton | 7h30
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    ms: Mapped[int] = mapped_column(Integer, default=0)
    steps: Mapped[list] = mapped_column(JSON, default=list)
    drafts: Mapped[list] = mapped_column(JSON, default=list)


class SweepDraft(Base):
    """The link between an alert and the draft prepared for it; the unique key is the no-duplicate rule (story 122)."""
    __tablename__ = "sweep_draft"
    id: Mapped[int] = mapped_column(primary_key=True)
    alert_key: Mapped[str] = mapped_column(String(120), unique=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("sweep_run.id"))
    draft_id: Mapped[int] = mapped_column(ForeignKey("draft.id"))
    dossier_id: Mapped[int] = mapped_column(ForeignKey("dossier.id"))
    rule_id: Mapped[str] = mapped_column(String(40))
    label_fr: Mapped[str] = mapped_column(Text)
    due: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(12), default="prêt")  # prêt | retenu | écarté
    reason: Mapped[str | None] = mapped_column(Text)
    decided_by: Mapped[str | None] = mapped_column(String(80))


def rules():
    return {row["id"]: row for row in json.loads(RULES_FILE.read_text(encoding="utf-8"))}


def run_sweep(session, today, trigger="bouton", hub=None):
    """One pass over the portfolio; every step goes to the run trace (story 120). Returns the run."""
    from . import store
    from .agent import draft as drafting
    started, table = time.perf_counter(), rules()
    run = SweepRun(today=today, trigger=trigger, steps=[], drafts=[])
    session.add(run)
    session.flush()
    steps, made = [], []

    def step(kind, detail, dossier=None, **extra):
        steps.append({"kind": kind, "dossier": dossier, "detail": detail, "ms": round((time.perf_counter() - started) * 1000), **extra})

    dossiers = list(session.scalars(select(Dossier).order_by(Dossier.id)))
    existing = set(session.scalars(select(SweepDraft.alert_key)))
    step("règles", f"{len(table)} règles évaluées sur {len(dossiers)} dossiers au {today.strftime('%d/%m/%Y')}")
    for dossier in dossiers:
        view = store.dossier_view(dossier, today)
        states = {row["rule_id"]: row["state"] for row in view["echeances"]}
        for row in view["echeances"]:
            rule = table.get(row["rule_id"])
            if not rule or not rule.get("alert") or row["state"] not in ("late", "soon"):
                continue
            label = f"{row['label_fr']} — échéance {date.fromisoformat(row['due']).strftime('%d/%m/%Y')}"
            step("alerte", label, view["ref"], rule=row["rule_id"], state=row["state"])
            if not rule.get("modele"):
                step("manuel", "aucun modèle : action manuelle", view["ref"], rule=row["rule_id"])
                continue
            if rule["modele"] == "prorogation" and states.get("j120") == "late":
                step("manuel", "offres déjà expirées (J120 dépassé) : relance de la procédure à décider", view["ref"], rule=row["rule_id"])
                continue
            key = f"{view['id']}:{row['rule_id']}:{row['due']}"
            if key in existing:
                step("doublon", "brouillon déjà préparé pour cette alerte", view["ref"], rule=row["rule_id"])
                continue
            prepared = drafting.draft(rule["modele"], view, today=today)
            filled = {name: slot for name, slot in prepared["slots"].items() if slot["value"]}
            step("modèle", f"modèle « {rule['modele']} » : {len(filled)} valeur(s) remplie(s) sur {len(prepared['slots'])}",
                 view["ref"], values=[{"slot": name, "value": slot["value"], "source": slot["source"]} for name, slot in filled.items()])
            unsourced = [name for name, slot in filled.items() if not slot.get("source")]
            step("contrôle", "chaque valeur remplie vient du dossier ou d'une règle" if not unsourced
                 else f"valeurs sans source : {', '.join(unsourced)}", view["ref"], ok=not unsourced)
            row_draft = drafting.save(session, view["id"], prepared, ACTOR)
            session.add(SweepDraft(alert_key=key, run_id=run.id, draft_id=row_draft.id, dossier_id=view["id"], rule_id=row["rule_id"],
                                   label_fr=row["label_fr"], due=date.fromisoformat(row["due"])))
            existing.add(key)
            made.append(row_draft.id)
            step("brouillon", f"brouillon n° {row_draft.id} prêt (PROJET À VALIDER)", view["ref"], draft_id=row_draft.id)
    run.steps, run.drafts = steps, made
    run.ms = round((time.perf_counter() - started) * 1000)
    session.add(Audit(actor=ACTOR, action="sweep", target=f"sweep:{run.id}", after=f"{len(made)} brouillon(s)"))
    session.flush()
    if hub is not None:
        hub.publish("sweep", run.id, f"Tournée d'Amine : {len(made)} brouillon(s) prêt(s)", f"جولة أمين: {len(made)} مسودة جاهزة", ACTOR)
    return run


def run_view(run):
    return {"id": run.id, "today": run.today.isoformat(), "trigger": run.trigger, "ms": run.ms,
            "started_at": run.started_at.isoformat(timespec="seconds"), "steps": run.steps, "drafts": run.drafts}


def inbox(session):
    """« Brouillons prêts »: every draft the sweep prepared that nobody has approved or dismissed yet (story 118)."""
    from .agent.models import Draft
    rows = session.execute(select(SweepDraft, Draft, Dossier).join(Draft, Draft.id == SweepDraft.draft_id)
                           .join(Dossier, Dossier.id == SweepDraft.dossier_id).where(SweepDraft.status == "prêt")
                           .order_by(SweepDraft.due)).all()
    from .dashboard import draft_labels
    return [{"id": link.id, "draft_id": d.id, "modele": d.modele, **draft_labels(d.modele), "dossier_id": dos.id, "ref": dos.ref, "rule_id": link.rule_id,
             "alert": link.label_fr, "due": link.due.isoformat(), "run_id": link.run_id, "draft_status": d.status,
             "left": sum(1 for slot in d.slots.values() if not slot.get("value") or not slot.get("confirmed"))}
            for link, d, dos in rows]


def decide(session, draft_id, verb, actor, reason=None):
    """Approve (« retenu »: the person takes it; validated at once when every field is confirmed) or dismiss with a reason."""
    from .agent import draft as drafting
    from .agent.models import Draft
    link = session.scalar(select(SweepDraft).where(SweepDraft.draft_id == draft_id))
    row = session.get(Draft, draft_id)
    if link is None or row is None:
        raise LookupError("Brouillon de la tournée introuvable")
    if link.status != "prêt":
        raise ValueError("Ce brouillon a déjà été traité")
    if verb == "approve":
        link.status = "retenu"
        try:
            drafting.validate(session, row, actor)
        except ValueError:
            pass  # fields still to complete: it stays « PROJET À VALIDER » in the dossier
    else:
        link.status, link.reason, row.status = "écarté", reason, "dismissed"
    link.decided_by = actor
    session.add(Audit(actor=actor, action=verb, dossier_id=link.dossier_id, target=f"draft:{draft_id}", after=link.status, reason=reason))
    return link


def due_now(session, today, now=None):
    """The 7:30 run (story 117): once a day, from 7:30, if no run exists for that day."""
    now = now or datetime.now()
    hour, minute = (int(x) for x in os.getenv("AFI_SWEEP_AT", "07:30").split(":"))
    if now.time() < clock(hour, minute):
        return False
    return session.scalar(select(SweepRun.id).where(SweepRun.today == today, SweepRun.trigger == "7h30")) is None


def on_tick(session, views, today):
    """Listener of the rules tick (module 29)."""
    if due_now(session, today):
        from .live import HUB
        run_sweep(session, today, trigger="7h30", hub=HUB)
