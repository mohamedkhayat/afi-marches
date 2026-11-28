"""DG ranking (SPEC module 22, story 149). Pure: dossier views (store.dossier_view) in, ranked list out."""
import json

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
