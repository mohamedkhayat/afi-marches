"""Procedure and commission check (art. 5, 41, 42, 50, 51, 53, 58; BF04–BF05). Pure; returns a proposal, never a decision.
The legal basis depends on where the amount falls: under the art. 5 floor no marché is required, inside the art. 50 range
the procédure simplifiée applies (art. 51), above it the appel d'offres (art. 41, 42, 53, 58). Quotes are copied from
articles.jsonl, never written here."""
import json
import re
from functools import cache

from .rules import DATA

THRESHOLDS = {t["category"]: t for t in json.loads((DATA / "thresholds.json").read_text(encoding="utf-8"))}
COMMISSIONS = {c["id"]: c for c in json.loads((DATA / "commissions.json").read_text(encoding="utf-8"))}


# position → the articles that govern it, in reading order (ids of data/legal/articles.jsonl)
BASIS = {
    "below": ["2014-1039/art5", "2014-1039/art50"],
    "in": ["2014-1039/art50", "2014-1039/art51", "2014-1039/art53@2018-416"],
    "above": ["2014-1039/art41", "2014-1039/art42", "2014-1039/art53@2018-416", "2014-1039/art58", "2014-1039/art50"],
}


@cache
def _articles() -> dict:
    lines = (DATA / "legal" / "articles.jsonl").read_text(encoding="utf-8").splitlines()
    return {row["id"]: row for row in map(json.loads, filter(str.strip, lines))}


def _label(article_id: str) -> str:
    m = re.match(r"(\d{4}-\d+)/art(\d+)(?:@(\d{4}-\d+))?$", article_id)
    return f"Décret {m[1]}, art. {m[2]}" + (f" (modifié par le décret {m[3]})" if m[3] else "")


def _excerpt(text: str, limit: int = 480) -> str:
    """The article's opening sentences, cut at a sentence end: copied, never rephrased."""
    if len(text) <= limit:
        return text
    cut = max(text.rfind(". ", 0, limit), text.rfind(": ", 0, limit))
    return text[:cut + 1] + " […]" if cut > 80 else text[:limit] + " […]"


def legal_basis(position: str) -> list[dict]:
    rows = _articles()
    return [{"id": a, "label": _label(a), "path_fr": rows[a].get("path_fr", [])[-1:], "quote": _excerpt(rows[a]["text_fr"]),
             "quote_ar": _excerpt(rows[a].get("text_ar") or "")} for a in BASIS[position] if a in rows]


def check_procedure(category: str, amount_ttc: float) -> dict:
    """category: a thresholds.json id. Both bounds of the art. 50 range are inclusive."""
    t = THRESHOLDS[category]
    eligible = t["floor_ttc"] <= amount_ttc <= t["ceiling_ttc"]
    if eligible:
        position, procedure, procedure_ar, commission = "in", "Procédure simplifiée", "الإجراء المبسّط", "cas"
    elif amount_ttc > t["ceiling_ttc"]:
        position, procedure, procedure_ar, commission = "above", "Appel d'offres", "طلب العروض", "co"  # then the commission d'évaluation (ce)
    else:
        position, procedure, commission = "below", "Sous le seuil de l'art. 5 : marché public non obligatoire, procédure à déterminer par l'acheteur", None
        procedure_ar = "دون عتبة الفصل 5: الصفقة العمومية غير وجوبية، ويحدّد المشتري العمومي الإجراء"
    c = COMMISSIONS.get(commission)
    basis = legal_basis(position)
    return dict(eligible=eligible, position=position, category=category, label_fr=t["label_fr"], label_ar=t["label_ar"],
                amount_ttc=amount_ttc, floor_ttc=t["floor_ttc"], ceiling_ttc=t["ceiling_ttc"], procedure=procedure,
                procedure_ar=procedure_ar, commission=commission, commission_fr=c and c["name_fr"],
                commission_ar=c and c["name_ar"], commission_article=c and c["article"],
                article=basis[0]["label"], quote=basis[0]["quote"], range_article=t["article"], range_quote=t["quote"],
                basis=basis, status="proposition, décision de l'acheteur public")
