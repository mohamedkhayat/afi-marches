"""Tools of the execution assistant (brief §IX, BF12–BF15). The figures come from workstream A's code: the execution
analysis (afi.execution), the risk thresholds and actions (data/risk.json) and the rules engine (afi.rules). This
module only fits what the user said to what those functions take, and says what is still missing."""
from datetime import date
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data"
FULL = ("start", "duration_days", "physical_pct", "amount_ttc", "penalty_per_day", "penalty_cap")
# Facts the rules engine starts an execution deadline from (data/rules.json, field « base »).
EVENTS = ("dossier_complet", "decompte_recu", "livraison", "constatation", "ordre_paiement",
          "reception_definitive", "rd_pieces_completes")


def as_date(value):
    return value if isinstance(value, date) else date.fromisoformat(str(value))


def situation(marche, today):
    """« Réalisé à 40 % pour 65 % du délai écoulé »: A's full analysis when the marché is complete; otherwise the gap,
    the pace and the risk from the percentages alone, and the facts still needed for the end date and the penalties."""
    marche = {key: value for key, value in (marche or {}).items() if value is not None}
    if all(key in marche for key in FULL):
        try:
            from ..execution import analyse  # workstream A
        except ModuleNotFoundError:
            return {"status": "unavailable", "code": "workstream_a_pending", "tool": "analyse"}
        full = {**marche, "start": as_date(marche["start"])}
        for suspension in full.get("suspensions") or []:
            suspension["from"], suspension["to"] = as_date(suspension["from"]), as_date(suspension["to"])
        result = analyse(marche=full, today=today)
        stated = marche.get("time_pct")
        if stated is not None and abs(result["time_pct"] - stated) > 5:
            # The dates and the share the user announced disagree: say so rather than silently pick one.
            result["warning"] = (f"Le délai écoulé calculé à partir des dates ({result['time_pct']:g} %) diffère des {stated:g} % "
                                 "annoncés : vérifiez la date de démarrage et les suspensions (ordres de service).")
        return result
    time_pct, physical = marche.get("time_pct"), marche.get("physical_pct")
    if time_pct is None or physical is None:
        return {"missing": [key for key in ("physical_pct", "time_pct") if key not in marche]}
    if not (DATA / "risk.json").exists():  # A's internal thresholds land with workstream A
        return {"status": "unavailable", "code": "workstream_a_pending", "tool": "analyse"}
    risk_table = json.loads((DATA / "risk.json").read_text(encoding="utf-8"))
    thresholds = risk_table["execution"]
    gap = round(time_pct - physical, 1)
    steps = [f"Écart : {time_pct:g} % du délai écoulé − {physical:g} % réalisé = {gap:g} points"]
    pace = None
    if physical > 0:
        pace = round(time_pct / physical * 100, 1)
        steps.append(f"Au rythme actuel : {time_pct:g} / {physical:g} = {pace:g} % du délai contractuel au total, "
                     f"soit un dépassement projeté de {max(pace - 100, 0):g} %")
    risk = "élevé" if gap >= thresholds["eleve_gap_pts"] else "moyen" if gap >= thresholds["moyen_gap_pts"] else "faible"
    steps.append(f"Risque {risk} : écart de {gap:g} points (seuils internes AFI : moyen dès {thresholds['moyen_gap_pts']} points, "
                 f"élevé dès {thresholds['eleve_gap_pts']}) ; « critique » si la pénalité projetée atteint son plafond")
    return {"time_pct": time_pct, "physical_pct": physical, "gap_pts": gap, "projected_total_pct": pace,
            "risk": risk, "actions": risk_table["actions"][risk], "steps": steps,
            "to_complete": [key for key in FULL if key not in marche and key != "physical_pct"],
            "status": "indicatif, paramètres internes AFI (data/risk.json), jamais appliqué automatiquement"}


def execution_deadlines(events, today):
    """Deadlines of art. 72 and 101–104 from the events the user dates, computed by the rules engine with their source."""
    from .. import rules  # workstream A's engine reads data/rules.json
    unknown = sorted(set(events or {}) - set(EVENTS))
    if unknown or not events:
        raise ValueError("Événements reconnus : " + ", ".join(EVENTS))
    facts = {kind: rules.Fact(as_date(value), True, "déclaré dans la conversation") for kind, value in events.items()}
    echeances = [row for row in rules.compute(facts, today) if set(row.basis) <= set(facts)]
    return {"echeances": [{"rule_id": row.rule_id, "label_fr": row.label_fr, "category": row.category, "due": row.due.isoformat(),
                           "state": row.state, "steps": row.steps, "source": rules.RULES[row.rule_id]["source"]}
                          for row in echeances],
            "status": "calculé par le moteur de règles"}
