"""Execution analysis (SPEC module 21, stories 147–148). Pure; the penalty is indicative, never applied."""
import json
from datetime import date, timedelta

from .rules import DATA

RISK = json.loads((DATA / "risk.json").read_text(encoding="utf-8"))


def analyse(marche: dict, today: date) -> dict:
    """marche = {start, duration_days, physical_pct, amount_ttc, penalty_per_day, penalty_cap,
    paid_ttc?, suspensions?: [{from, to}], difficulties?}. Suspended days (ordres de service) don't count as elapsed."""
    start, duration, phys = marche["start"], marche["duration_days"], marche["physical_pct"]
    # suspended days between start and today, overlaps counted once
    off = {start + timedelta(days=i) for s in marche.get("suspensions") or []
           for i in range((max(s["from"], start) - start).days, (min(s["to"], today) - start).days)}
    suspended = len(off)
    # every suspended day pushes the contractual end, future ones included (ordre d'arrêt then ordre de reprise)
    stopped = {start + timedelta(days=i) for s in marche.get("suspensions") or []
               for i in range((max(s["from"], start) - start).days, (s["to"] - start).days)}
    contractual_end = start + timedelta(days=duration + len(stopped))
    elapsed = (today - start).days - suspended
    time_pct = round(elapsed / duration * 100, 1)
    gap = round(time_pct - phys, 1)
    steps = [f"Délai écoulé : {elapsed} j sur {duration} j = {time_pct:g} %" + (f" ({suspended} j suspendus déduits)" if suspended else ""),
             f"Écart : {time_pct:g} % − {phys:g} % réalisé = {gap:g} points"]
    if phys > 0:
        total = round(elapsed / (phys / 100))
        delay = max(total - duration, 0)
        projected_end = start + timedelta(days=total + suspended)
        steps.append(f"Au rythme actuel : {elapsed} j / {phys:g} % = {total} j au total, soit {delay} j de retard")
    else:  # nothing done yet: no pace to project from
        delay, projected_end = None, None
        steps.append("Aucun avancement physique : projection impossible")
    rate = (delay or 0) * marche["penalty_per_day"]
    capped = rate >= marche["penalty_cap"]
    penalty = min(rate, marche["penalty_cap"]) * marche["amount_ttc"]
    steps.append(f"Pénalité indicative : min({delay or 0} j × {marche['penalty_per_day']:g}, plafond {marche['penalty_cap']:g})"
                 f" × montant = {penalty:,.0f} TND" + (" (plafond atteint)" if capped else ""))
    th = RISK["execution"]
    risk = "critique" if capped else "élevé" if gap >= th["eleve_gap_pts"] else "moyen" if gap >= th["moyen_gap_pts"] else "faible"
    paid = marche.get("paid_ttc")
    return dict(time_pct=time_pct, physical_pct=phys,
                financial_pct=round(paid / marche["amount_ttc"] * 100, 1) if paid is not None else None,
                gap_pts=gap, projected_end=projected_end, contractual_end=contractual_end, suspended_days=len(stopped),
                delay_days=delay, penalty_rate=rate,
                penalty_indicative=penalty, penalty_capped=capped, risk=risk, actions=RISK["actions"][risk],
                difficulties=marche.get("difficulties") or [], steps=steps,
                status="indicatif, jamais appliqué automatiquement")
