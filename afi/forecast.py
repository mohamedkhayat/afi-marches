"""Estimated date of every phase of a dossier (the track on the dossier page). Pure.

Each phase not reached yet is dated from the previous one (real date, else its estimate) with the delays of
plan.STEPS, the same ones the annual plan uses: art. 53 (publicité), art. 72 (avis de la commission de contrôle), and
the AFI's internal planning hypotheses, labelled « interne AFI ». A phase whose estimate has passed is late, and the next
ones are dated from today. Attribution and signature must come before the end of the offers' validity (art. 54)."""
from datetime import date, timedelta

from .plan import STEPS

GAP = {milestone: (days, source) for milestone, days, source in STEPS}
# track step → (date kind recorded on the dossier, plan milestone giving the gap from the previous step)
TRACK = [("plan", None), ("tunepsInsertion", None), ("opening", "ouverture"), ("eval_sent", "evaluation"),
         ("cm_date", "avis_commission_eval"), (None, "attribution"), ("signature", "signature"), (None, "commencement")]
LIMITED_BY_J120 = {5, 6}


def track(dates: dict[str, date], today: date, j120: date | None = None, urgent: bool = False) -> list[dict]:
    """dates: kind → real date (only those recorded). Returns one row per track step."""
    out, base = [], None
    reached = [i for i, (kind, _) in enumerate(TRACK) if kind and dates.get(kind)]
    last = max(reached, default=-1)  # a phase before a recorded one is passed, even without its own date
    for i, (kind, milestone) in enumerate(TRACK):
        real = dates.get(kind) if kind else None
        if kind == "eval_sent" and dates.get("eval_received"):
            real = real or dates["eval_received"]
        row = {"step": i, "real": real and real.isoformat(), "estimate": None, "source": None, "late": False, "after_j120": False}
        if real is None and i < last:
            est, source = None, None
        elif real is None and i == 1 and dates.get("plan"):
            est, source = dates["plan"], "Date de publication prévue au plan annuel (art. 12 : au moins 7 j après la publication du plan)"
        elif real is None and milestone and base is not None:
            days, source = GAP[milestone]
            if milestone == "ouverture" and urgent:
                days, source = 15, "Décret 2014-1039, art. 53 modifié par le décret 2018-416 (urgence : 15 j)"
            est = base + timedelta(days=days)
            source = f"+ {days} j — {source}"
        else:
            est, source = None, None
        if est is not None:
            row.update(estimate=est.isoformat(), source=source, late=est < today,
                       after_j120=bool(j120 and i in LIMITED_BY_J120 and est > j120))
        out.append(row)
        # the evaluation step is dated by the report: the commission's avis counts from the report received
        nxt = dates.get("eval_received") if kind == "eval_sent" and dates.get("eval_received") else real
        base = nxt if nxt else (max(est, today) if est else base)
    return out
