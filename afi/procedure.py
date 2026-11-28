"""Procedure and commission check (art. 50, BF04–BF05). Pure; returns a proposal, never a decision."""
import json

from .rules import DATA

THRESHOLDS = {t["category"]: t for t in json.loads((DATA / "thresholds.json").read_text(encoding="utf-8"))}
COMMISSIONS = {c["id"]: c for c in json.loads((DATA / "commissions.json").read_text(encoding="utf-8"))}


def check_procedure(category: str, amount_ttc: float) -> dict:
    """category: a thresholds.json id. Both bounds of the art. 50 range are inclusive."""
    t = THRESHOLDS[category]
    eligible = t["floor_ttc"] <= amount_ttc <= t["ceiling_ttc"]
    if eligible:
        position, procedure, procedure_ar, commission = "in", "Procédure simplifiée", "الإجراء المبسّط", "cas"
    elif amount_ttc > t["ceiling_ttc"]:
        position, procedure, procedure_ar, commission = "above", "Appel d'offres", "طلب العروض", "co"  # then the commission d'évaluation (ce)
    else:
        position, procedure, commission = "below", "Sous le seuil de la procédure simplifiée (art. 50) : à déterminer par l'acheteur", None
        procedure_ar = "دون عتبة الإجراء المبسّط (الفصل 50): يحدّده المشتري العمومي"
    c = COMMISSIONS.get(commission)
    return dict(eligible=eligible, position=position, category=category, label_fr=t["label_fr"], label_ar=t["label_ar"],
                amount_ttc=amount_ttc, floor_ttc=t["floor_ttc"], ceiling_ttc=t["ceiling_ttc"], procedure=procedure,
                procedure_ar=procedure_ar, commission=commission, commission_fr=c and c["name_fr"],
                commission_ar=c and c["name_ar"], commission_article=c and c["article"],
                article=t["article"], quote=t["quote"], status="proposition, décision de l'acheteur public")
