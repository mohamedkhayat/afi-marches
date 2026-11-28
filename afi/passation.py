"""Passation preparation (SPEC module 20, story 145). Pure: a need in, a sourced plan out."""
import json
from datetime import date, timedelta

from .procedure import check_procedure
from .rules import DATA, RULES, add_working_days

PIECES_FILE = DATA / "pieces_art29_30.json"  # workstream B
# shortcut: art. 29 items 1–4 copied from the decree until B's pieces_art29_30.json lands; then only the file is read
STUB_PIECES = [{"piece": p, "article": "Décret 2014-1039, art. 29"} for p in (
    "Cahier des clauses administratives générales", "Cahier des clauses techniques générales",
    "Cahier des clauses administratives particulières", "Cahier des clauses techniques particulières")]


def _step(label: str, d: date, source: str, rule_id: str | None = None, label_ar: str | None = None, category: str | None = None) -> dict:
    r = RULES.get(rule_id, {})
    return dict(label=label, label_ar=label_ar or r.get("ar", label), date=d.isoformat(), source=source, rule_id=rule_id,
                category=category or r.get("category", "reglementaire"))


def prepare(need: dict, today: date | None = None) -> dict:
    """need = {object, category?, amount_ttc?, lots?, urgent?}; category is a thresholds.json id."""
    missing = [k for k in ("category", "amount_ttc") if need.get(k) is None]
    if missing:
        return dict(missing=missing, procedure=None, pieces=[], planning=[], modeles=[])
    today = today or date.today()
    proc = check_procedure(need["category"], need["amount_ttc"])
    if proc["commission"] is None:  # below art. 50: the buyer chooses the procedure, so no plan is proposed
        return dict(missing=[], object=need.get("object"), procedure=proc, pieces=[], planning=[], modeles=[])
    urgent = bool(need.get("urgent"))
    if proc["commission"] == "cas":
        pub_source = ("Décret 2014-1039, art. 51 (délai raisonnable fixé par l'acheteur) ; "
                      f"{15 if urgent else 30} j repris de l'art. 53 par analogie (choix interne)")
        conv = "conv_cas"
    else:
        pub_source = "Décret 2014-1039, art. 53 modifié par le décret 2018-416" + (" (urgence : 15 j)" if urgent else "")
        conv = "conv_co"
    # the opening is held on the date limite (art. 58): never a weekend or a holiday
    limite = add_working_days(today + timedelta(days=(15 if urgent else 30) - 1), 1)
    planning = [
        _step("Publication de l'avis (TUNEPS, presse, site HAICOP)", today, pub_source,
              label_ar="نشر الإعلان (تونيبس، الصحافة، موقع الهيئة)", category="interne" if conv == "conv_cas" else "reglementaire"),
        _step(RULES[conv]["fr"], add_working_days(limite, RULES[conv]["days"]), RULES[conv]["source"], conv),
        _step("Date limite de réception et ouverture des offres", limite, "Décret 2014-1039, art. 58 (ouverture le jour de la date limite)",
              label_ar="آخر أجل لقبول العروض وفتحها"),
        _step("Rapport d'évaluation (hypothèse : envoi le jour de l'ouverture)",
              limite + timedelta(days=RULES["eval_report"]["days"]), RULES["eval_report"]["source"], "eval_report",
              label_ar="تقرير التقييم (بافتراض الإحالة يوم الفتح)"),
        _step(RULES["j120_45"]["fr"], limite + timedelta(days=RULES["j120_45"]["days"]), RULES["j120_45"]["source"], "j120_45"),
        _step(RULES["j120"]["fr"], limite + timedelta(days=RULES["j120"]["days"]), RULES["j120"]["source"], "j120"),
    ]
    pieces = json.loads(PIECES_FILE.read_text(encoding="utf-8")) if PIECES_FILE.exists() else STUB_PIECES
    modeles = sorted({RULES[s["rule_id"]]["modele"] for s in planning if s["rule_id"] and RULES[s["rule_id"]]["modele"]})
    return dict(missing=[], object=need.get("object"), procedure=proc, pieces=pieces, planning=planning, modeles=modeles)
