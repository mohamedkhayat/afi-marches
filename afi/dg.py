"""DG ranking and synthesis (SPEC module 22, stories 149–150). Pure: dossier views (store.dossier_view) in, ranked list out."""
import json
from datetime import date

from .rules import DATA

WEIGHTS = json.loads((DATA / "risk.json").read_text(encoding="utf-8"))["dg_weights"]


def _reasons(view: dict) -> list[dict]:
    out = []
    for e in view["echeances"]:
        if e["state"] == "done":
            continue
        if e["rule_id"] == "j120" and e["note_fr"]:
            kind = "j120_expiree"
        elif e["rule_id"] in ("j120_45", "pv_attendu") and e["state"] == "late":
            kind = e["rule_id"]
        elif e["rule_id"] == "eval_report" and e["state"] == "late":
            kind = "evaluation_retard"
        else:
            continue
        out.append(dict(kind=kind, detail=e["note_fr"] or e["label_fr"], echeance=e["due"], days=e["days"],
                        owner=e["owner_role"], weight=WEIGHTS[kind]))
    return out


def critical(views: list[dict]) -> list[dict]:
    """Dossiers with at least one reason, highest score first; infructueux dossiers wait for a relance decision."""
    ranked = []
    for v in views:
        reasons = [] if v["infructueux"] else sorted(_reasons(v), key=lambda r: -r["weight"])
        if reasons:
            ranked.append(dict(ref=v["ref"], id=v["id"], objet=v["objet"], score=sum(r["weight"] for r in reasons),
                               reasons=reasons, next_action=reasons[0]["detail"], owner=reasons[0]["owner"]))
    return sorted(ranked, key=lambda x: (-x["score"], min(r["days"] for r in x["reasons"])))  # ties: most overdue first


KINDS_FR = {"j120_expiree": ("Offres expirées, marché non signé", "Décider la relance de la procédure"),
            "j120_45": ("Prorogations à demander", "Demander la prorogation de validité des offres"),
            "evaluation_retard": ("Évaluations en retard", "Relancer la commission d'évaluation"),
            "pv_attendu": ("PV d'ouverture attendus", "Enregistrer le PV d'ouverture")}


def synthese(ranked: list[dict], today: date, top: int = 10) -> dict:
    """Slots of the synthese_dg modèle (data/modeles/slots.json), every figure taken from critical()."""
    fr = lambda d: date.fromisoformat(d).strftime("%d/%m/%Y")
    by_kind = {k: [x["ref"] for x in ranked if any(r["kind"] == k for r in x["reasons"])] for k in KINDS_FR}
    kpis = [f"{len(ranked)} dossiers à traiter au {today:%d/%m/%Y}"] + [f"{KINDS_FR[k][0]} : {len(v)}" for k, v in by_kind.items()]
    classement = [f"{i}. {x['ref']} ({x['objet']}) · score {x['score']} : "
                  + " ; ".join(f"{r['detail']}, échéance {fr(r['echeance'])} ({-r['days']} j de retard)" if r["days"] < 0
                               else f"{r['detail']}, échéance {fr(r['echeance'])}" for r in x["reasons"])
                  for i, x in enumerate(ranked[:top], 1)]
    if len(ranked) > top:
        classement.append(f"… et {len(ranked) - top} autres dossiers (liste complète dans l'application).")
    reco = [f"{KINDS_FR[k][1]} : {', '.join(v)}." for k, v in by_kind.items() if v]
    reco.append("Classement proposé selon des pondérations internes AFI (data/risk.json) ; la décision revient à la Direction Générale.")
    value = lambda v, src: {"value": v, "source": src, "confirmed": True}
    return {"date_lettre": value(f"{today:%d/%m/%Y}", "date du jour"),
            "kpis": value("\n".join(kpis), "classement DG (afi.dg.critical)"),
            "classement": value("\n".join(classement or ["Aucun dossier critique."]), "classement DG (afi.dg.critical)"),
            "recommandations": value("\n".join(reco), "classement DG (afi.dg.critical)")}
