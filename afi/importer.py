"""One-time import of AFI's Excel tracker (« آجال الصفقات ») into dossiers.

Only input columns are read; computed columns (J60, J120, +15 j…) are recomputed by the rules
engine, so formula artifacts on unstarted rows (#NUM!, 1900 dates, serials) never reach the app.
Their cached results are still compared with the engine to flag broken formulas on live rows.
"""
import re
import warnings
from datetime import date, datetime, timedelta
from io import BytesIO

import openpyxl

from . import rules

warnings.filterwarnings("ignore", module="openpyxl")

SHEET = "آجال الصفقات"
HEADER_ROW, FIRST_ROW = 7, 8

# column index (0-based) -> field ; input cells only
COLS = {1: "no", 2: "ref", 3: "objet", 5: "nature", 6: "contract_days", 11: "plan",
        13: "tunepsInsertion", 14: "opening", 16: "eval_sent", 18: "eval_received",
        26: "cm_number", 27: "cm_date", 28: "cm_decision", 29: "attributaire",
        30: "ca_number", 31: "ca_date", 32: "ca_decision", 33: "signature",
        34: "registration", 35: "amount"}
DATE_FIELDS = {"plan", "tunepsInsertion", "opening", "eval_sent", "eval_received",
               "cm_date", "ca_date", "signature", "registration"}
FACT_FIELDS = ("opening", "eval_sent", "eval_received")  # what the rules engine uses today
CACHED_CHECK = {17: ("eval_report", "eval_sent"), 24: ("j120", "opening"), 25: ("j120_45", "opening")}
COLNAME = {17: "15 jours de dépouillement", 24: "J120", 25: "J120 (-45j)"}

INFRUCTUEUX = "غير مثمر"
ORDINALS = {"الأول": 1, "الثاني": 2, "اثاني": 2, "الثالث": 3, "الرابع": 4}
ATTEMPT = {"للمرة الثانية": 2, "للمرة الثالثة": 3, "للمرة الرابعة": 4, "للمرة الخامسة": 5}


def colletter(i: int) -> str:
    return openpyxl.utils.get_column_letter(i + 1)


def parse_date(v) -> tuple[date | None, str | None]:
    """-> (date, doubt). doubt is None when the value is clean."""
    if v is None or (isinstance(v, str) and not v.strip()):
        return None, None
    if isinstance(v, datetime):
        d = v.date()
    elif isinstance(v, date):
        d = v
    else:
        s = " ".join(str(v).split())
        m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})(?: \d{1,2}:\d{2})?$", s)
        if not m:
            return None, f"valeur non reconnue comme date : « {s} »"
        try:
            d = date(int(m[3]), int(m[2]), int(m[1]))
        except ValueError:
            return None, f"date impossible : « {s} »"
        if int(m[1]) <= 12 and m[1] != m[2]:
            return d, f"date saisie comme texte « {s} » : lue JJ/MM ({d:%d %b %Y}), l'ordre jour/mois est ambigu"
    if not 2015 <= d.year <= 2035:
        return None, f"année improbable : {d:%d/%m/%Y}"
    return d, None


def parse_amount(v) -> float | None:
    if v is None or isinstance(v, str) and (not v.strip() or INFRUCTUEUX in v):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).replace(" ", "").replace(",", "."))
    except ValueError:
        return None


def clean(v):
    if isinstance(v, str):
        v = " ".join(v.split())
        return v or None
    return v


def split_ref(raw: str | None) -> tuple[str | None, int | None]:
    """'القسط 1 04/2026' -> ('04/2026', 1) ; '11/2026 القسط الثاني' -> ('11/2026', 2)."""
    if not raw:
        return None, None
    m = re.search(r"(\d{1,2}/\d{4})", raw)
    if not m:
        return None, None
    lot = None
    if "القسط" in raw:
        n = re.search(r"القسط\s+(\d+)", raw)
        lot = int(n[1]) if n else next((v for k, v in ORDINALS.items() if k in raw), None)
    return m[1], lot


def preview(data: bytes, today: date | None = None) -> dict:
    today = today or date.today()
    # cached values: N° and lot references are themselves formulas in AFI's file
    ws = wc = openpyxl.load_workbook(BytesIO(data), data_only=True)[SHEET]

    dossiers: dict[str, dict] = {}
    order: list[str] = []
    for r in range(FIRST_ROW, ws.max_row + 1):
        row = {f: clean(ws.cell(r, c + 1).value) for c, f in COLS.items()}
        proc, lot_no = split_ref(row["ref"])
        # lot rows have a merged (empty) objet; footer totals have neither N° nor reference
        if not proc and (not row["objet"] or row["no"] is None):
            continue
        key = f"AO {proc}" if proc else f"Plan {row['no']}"
        src = lambda c: f"Tracker Excel, feuille {SHEET}, ligne {r}, colonne {colletter(c)}"

        if key not in dossiers:
            order.append(key)
            plan_raw = row["plan"]
            hors_plan = isinstance(plan_raw, str) and (plan_raw == "/" or "غير مبرمج" in plan_raw)
            attempt = next((v for k, v in ATTEMPT.items() if k in row["objet"]), 1)
            d = dossiers[key] = dict(
                ref=key, tracker_row=r, tracker_no=row["no"], objet=row["objet"],
                nature=row["nature"], contract_days=row["contract_days"],
                received=bool(proc), hors_plan=hors_plan, attempt=attempt,
                cm_decision=row["cm_decision"], ca_number=row["ca_number"], ca_decision=row["ca_decision"],
                dates={}, lots=[], flags=[])
            if hors_plan:
                d["flags"].append(dict(kind="hors_plan", level="info",
                                       text=f"Procédure non programmée au plan annuel (cellule : « {plan_raw} »)",
                                       source=src(11)))
            for c, f in COLS.items():
                if f not in DATE_FIELDS or (f == "plan" and hors_plan):
                    continue
                val, doubt = parse_date(row[f])
                if f in ("plan", "registration", "signature", "cm_date", "ca_date") and val and doubt:
                    doubt = None  # not used by any rule yet: don't ask staff to check it
                if val or doubt:
                    d["dates"][f] = dict(value=val.isoformat() if val else None,
                                         raw=str(row[f]), status="orange" if doubt else "green",
                                         reason=doubt, source=src(c))
            _check_cached(d, wc, r, today)

        d = dossiers[key]
        if lot_no or not d["lots"]:
            attr = row["attributaire"]
            d["lots"].append(dict(num=lot_no or 1, attributaire=None if attr == INFRUCTUEUX else attr,
                                  infructueux=attr == INFRUCTUEUX, amount=parse_amount(row["amount"]),
                                  source=src(2)))

    out = [dossiers[k] for k in order]
    for d in out:
        d["infructueux"] = bool(d["lots"]) and all(l["infructueux"] for l in d["lots"])
    dates = [x for d in out for x in d["dates"].values()]
    return dict(sheet=SHEET, dossiers=out, summary=dict(
        dossiers=len(out), lots=sum(len(d["lots"]) for d in out),
        green=sum(x["status"] == "green" for x in dates), orange=sum(x["status"] == "orange" for x in dates),
        flags=sum(len(d["flags"]) for d in out)))


def _check_cached(d: dict, wc, r: int, today: date) -> None:
    """Flag live rows whose cached formula result disagrees with the engine (e.g. #NUM!)."""
    facts = {f: rules.Fact(date.fromisoformat(x["value"])) for f, x in d["dates"].items()
             if f in FACT_FIELDS and x["value"]}
    by_rule = {e.rule_id: e for e in rules.compute(facts, today)}
    for c, (rid, needs) in CACHED_CHECK.items():
        if needs not in facts or rid not in by_rule:
            continue
        cached = wc.cell(r, c + 1).value
        got, _ = parse_date(cached)
        if got != by_rule[rid].due:
            d["flags"].append(dict(
                kind="formule", level="warn",
                text=f"La cellule {COLNAME[c]} affiche « {cached} » ; recalculée par la règle : {by_rule[rid].due:%d/%m/%Y}",
                source=f"Tracker Excel, feuille {SHEET}, ligne {r}, colonne {colletter(c)}"))
    # column 4 (J120 + jours restants) is a text formula; #NUM! there is the visible symptom
    j4 = wc.cell(r, 5).value
    if "opening" in facts and isinstance(j4, str) and j4.startswith("#"):
        d["flags"].append(dict(
            kind="formule", level="warn",
            text=f"La cellule J120 affiche « {j4} » ; recalculée par la règle : {by_rule['j120'].due:%d/%m/%Y}",
            source=f"Tracker Excel, feuille {SHEET}, ligne {r}, colonne {colletter(4)}"))
