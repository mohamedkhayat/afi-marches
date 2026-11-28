"""Rules engine: dossier facts -> échéances. Pure functions, no I/O, no model.

Conventions are AFI's own (tracker « آجال الصفقات », verified on every dated row):
date limite = ouverture + 1 j ; J60/J90/J120 = date limite + 60/90/120 j ;
J120-45 = date limite + 75 j ; rapport d'évaluation = envoi + 15 j (note DG, interne).
"""
import json
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path

SOON_DAYS = 14

# Parameters live in data/rules.json (story 71); the delay reference is rendered from the same file.
DATA = Path(__file__).parent.parent / "data"
RULES = {r["id"]: r for r in json.loads((DATA / "rules.json").read_text(encoding="utf-8"))}
_CAL = json.loads((DATA / "holidays.json").read_text(encoding="utf-8"))
WEEKEND, HOLIDAYS = set(_CAL["weekend"]), {date.fromisoformat(h["date"]) for h in _CAL["holidays"]}
# Rules fired by one fact of the same name as their base, each on its own (art. 72, 101–104).
SIMPLE = [r["id"] for r in RULES.values() if r["base"] not in ("date_limite", "opening", "eval_sent")]


def add_working_days(d: date, n: int) -> date:
    """d moved by n jours ouvrables (weekend and Tunisian holidays skipped); n may be negative."""
    step = 1 if n >= 0 else -1
    while n:
        d += timedelta(days=step)
        if d.weekday() not in WEEKEND and d not in HOLIDAYS:
            n -= step
    return d


@dataclass(frozen=True)
class Fact:
    """A date de référence and whether a person confirmed it."""
    value: date
    confirmed: bool = True
    source: str = ""


@dataclass
class Echeance:
    rule_id: str
    label_fr: str
    label_ar: str
    category: str
    owner_role: str
    due: date
    basis: list[str]
    steps: list[dict]
    provisional: bool
    state: str  # late | soon | ok | done
    alert: bool = True
    note_fr: str = ""


def state_of(due: date, today: date, done: bool) -> str:
    if done:
        return "done"
    days = (due - today).days
    return "late" if days < 0 else "soon" if days <= SOON_DAYS else "ok"


def _fmt(d: date) -> str:
    return d.strftime("%d/%m/%Y")


def _ech(rule_id, due, basis, steps, facts, today, done, note=""):
    r = RULES[rule_id]
    return Echeance(rule_id, r["fr"], r["ar"], r["category"], r["owner"], due, basis, steps,
                    provisional=any(not facts[b].confirmed for b in basis),
                    state=state_of(due, today, done), alert=r["alert"], note_fr=note)


def compute(facts: dict[str, Fact], today: date, signed: bool = False, closed: bool = False) -> list[Echeance]:
    """facts keys: opening, eval_sent, eval_received (more kinds as execution lands).
    signed: a marché is signed (validity no longer matters). closed: procedure ended (infructueux)."""
    out: list[Echeance] = []
    opening = facts.get("opening")
    if opening:
        lim = opening.value + timedelta(days=1)
        base = [{"text": "Ouverture des offres", "date": _fmt(opening.value)},
                {"text": "+ 1 j = date limite", "date": _fmt(lim)}]
        for rid in ("j60", "j90", "j120_45", "j120"):
            due = lim + timedelta(days=RULES[rid]["days"])
            steps = base + [{"text": f"+ {RULES[rid]['days']} j", "date": _fmt(due)}]
            note, j120 = "", lim + timedelta(days=RULES["j120"]["days"])
            if rid == "j120" and not (signed or closed) and due < today:
                note = "Validité J120 dépassée, marché non signé"
            # once J120 itself has passed, the prorogation window is gone: J120 carries the alert
            moot = rid == "j120_45" and j120 < today
            out.append(_ech(rid, due, ["opening"], steps, facts, today, done=signed or closed or moot, note=note))

    sent = facts.get("eval_sent")
    if sent:
        due = sent.value + timedelta(days=15)
        steps = [{"text": "Envoi pour évaluation", "date": _fmt(sent.value)},
                 {"text": "+ 15 j (note DG)", "date": _fmt(due)}]
        got = facts.get("eval_received")
        if got:
            late = (got.value - due).days
            steps.append({"text": f"Rapport reçu ({'+' if late > 0 else ''}{late} j)", "date": _fmt(got.value)})
        out.append(_ech("eval_report", due, ["eval_sent"], steps, facts, today, done=bool(got) or closed))
    elif opening and opening.value < today and not (signed or closed):
        out.append(_ech("pv_attendu", opening.value, ["opening"],
                        [{"text": "Ouverture des offres", "date": _fmt(opening.value)}], facts, today, done=False))

    for rid in SIMPLE:
        r, f = RULES[rid], facts.get(RULES[rid]["base"])
        if f:  # shortcut: no "done" fact for these yet; add one per rule when execution facts are stored
            due = f.value + timedelta(days=r["days"])
            steps = [{"text": r["trigger"], "date": _fmt(f.value)}, {"text": f"+ {r['days']} j", "date": _fmt(due)}]
            out.append(_ech(rid, due, [r["base"]], steps, facts, today, done=False))
    return out


PHASES = ["Programmé", "Publication", "Évaluation", "Contrôle", "Signature", "Exécution"]


def phase(facts: dict[str, Fact], *, published: bool, cm_approved: bool, signed: bool) -> int:
    if signed:
        return 5
    if cm_approved:
        return 4
    if "eval_received" in facts:
        return 3
    if "eval_sent" in facts:
        return 2
    if published or "opening" in facts:
        return 1
    return 0


def dossier_state(echeances: list[Echeance]) -> tuple[str, Echeance | None]:
    """State of the most urgent open alerting échéance; 'wait' when nothing is open."""
    open_ = [e for e in echeances if e.alert and e.state != "done"]
    if not open_:
        return "wait", None
    nxt = min(open_, key=lambda e: e.due)
    return nxt.state, nxt
