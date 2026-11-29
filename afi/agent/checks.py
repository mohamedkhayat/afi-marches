"""Dossier checks for the passation assistant: pieces (art. 29–30), offers against the published criteria and an
evaluation report against them (BF06, BF09, §VIII). The model only reads documents; matching, notes and the
comparison are plain code, and A's afi.criteria does the scoring and the drift."""
import json
from pathlib import Path
import re
import unicodedata

from .client import default_client, request_json
from .context import using_session
from .extract import extract_criteria, extract_offers
from ..documents import get_document

PENDING = {"status": "unavailable", "code": "workstream_a_pending"}


def plain(name):
    """« Le prix » and « prix » are one criterion: drop the leading article, keep the words."""
    name = re.sub(r"^(?:le|la|les|l['’])\s*", "", (name or "").strip(), flags=re.IGNORECASE)
    return name[:1].upper() + name[1:]


def folded(text):
    text = unicodedata.normalize("NFKD", plain(text)).casefold()
    return " ".join("".join(ch for ch in text if not unicodedata.combining(ch)).split())


def number(value):
    """« 120000 TND », « 120 000 », « 120.000,500 » → 120000.0; None when there is no number."""
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    text = re.sub(r"[\s  ]", "", str(value or ""))
    if re.search(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?", text):
        text = text.replace(".", "").replace(",", ".")
    found = re.search(r"\d+(?:[.,]\d+)?", text)
    return float(found[0].replace(",", ".")) if found else None


def note(value):
    """A mark on 100: « 80 sur 100 » → 80, « 16/20 » → 80, 80 → 80."""
    if isinstance(value, dict):
        value = value.get("note", value.get("value"))
    text = str(value or "")
    scaled = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:sur|/)\s*(\d+(?:[.,]\d+)?)", text)
    if scaled:
        return round(float(scaled[1].replace(",", ".")) * 100 / float(scaled[2].replace(",", ".")), 2)
    return number(value)


def fit(offer, criteria):
    """B's offer (prices, criteria_values as read) in the shape A's score_offers takes (price, notes by criterion)."""
    prices = offer.get("prices") or {}
    total = next((prices[key] for key in prices if "ttc" in key.casefold()), next(iter(prices.values()), None))
    values = {folded(key): value for key, value in (offer.get("criteria_values") or {}).items()}
    notes = {}
    for criterion in criteria:
        key = folded(criterion["name"])
        found = next((value for name, value in values.items() if key in name or name in key), None)
        notes[criterion["name"]] = note(found) if found is not None else None
    return {**offer, "price": number(total), "criteria_values": notes}


def price_marks(offers, criteria):
    """Apply a price method only when the cahier des charges announces it (§VIII: the methodology is the published one)."""
    applied = []
    for criterion in criteria:
        method = folded(criterion.get("method") or "")
        if "prix" not in folded(criterion["name"]) or not ("moins disant" in method.replace("-", " ") or "plus bas" in method):
            continue
        prices = [offer["price"] for offer in offers if offer.get("price")]
        if not prices:
            continue
        lowest = min(prices)
        for offer in offers:
            if offer.get("price"):
                offer["criteria_values"][criterion["name"]] = round(100 * lowest / offer["price"], 2)
        applied.append({"criterion": criterion["name"], "method": criterion["method"], "lowest_price": lowest})
    return applied


def compare_offers(cdc_id, offer_ids, *, session=None, client=None):
    """Offers scored on the cahier's published criteria and weights only: a proposal, the commission decides."""
    with using_session(session) as session:
        criteria = [{**row, "name": plain(row["name"])} for row in extract_criteria(cdc_id, session=session, client=client)]
        offers = [fit(row, criteria) for row in extract_offers(offer_ids, criteria=criteria, session=session, client=client)]
    methods = price_marks(offers, criteria)
    try:
        from ..criteria import score_offers  # workstream A
    except ModuleNotFoundError:
        return {**PENDING, "criteria": criteria, "offers": offers, "methods": methods}
    unscored = [row["name"] for row in criteria if all(offer["criteria_values"].get(row["name"]) is None for offer in offers)]
    result = {"criteria": criteria, "offers": offers, "methods": methods, "unscored": unscored,
              **score_offers(criteria=criteria, offers=offers)}
    if unscored:  # no ranking while a weighted criterion has no mark: the commission applies the published method
        result["ranking"] = []
    result["sections"] = sections(result)
    return {**result, "status": "proposition, la commission décide"}


def sections(result):
    """Story 112 (§VIII): the checks in the procedure's own order: administrative, technical, financial; flags only."""
    table = result.get("table", [])
    return {
        "administrative": [{"supplier_label": o.get("supplier_label"), "note": "Pièces administratives : à vérifier par la "
                            "commission d'ouverture (art. 29 et 30), la liste vient du PV d'ouverture"} for o in result.get("offers", [])],
        "technique": [{"supplier_label": r["supplier_label"], "below_threshold": r.get("below_threshold", []),
                       "missing": r.get("missing", [])} for r in table],
        "financiere": {"prix": [{"supplier_label": r["supplier_label"], "price": r.get("price")} for r in table],
                       "erreurs_arithmetiques": result.get("arithmetic", []),
                       "offres_anormalement_basses": result.get("low_offers", [])},
    }


def check_criteria(cdc_id, report_id, *, session=None, client=None):
    """The criteria and weights the report used against those published in the cahier des charges (BF09)."""
    with using_session(session) as session:
        published = [{**row, "name": plain(row["name"])} for row in extract_criteria(cdc_id, session=session, client=client)]
        used = [{**row, "name": plain(row["name"])} for row in extract_criteria(report_id, session=session, client=client)]
    try:
        from ..criteria import compare_criteria  # workstream A
    except ModuleNotFoundError:
        return {**PENDING, "published": published, "used": used}
    return {"published": published, "used": used, **compare_criteria(published, used), "status": "projet_a_valider"}


def check_pieces(document_id, *, session=None, client=None):
    requirements = json.loads((Path(__file__).resolve().parents[2] / "data" / "pieces_art29_30.json").read_text(encoding="utf-8"))
    with using_session(session) as session:
        document = get_document(session, document_id)
        result = request_json(client or default_client(),
            'Compare the dossier with the requirements. Return {"pieces":[{"piece":"exact requirement name",'
            '"status":"present|missing|uncertain","page":null,"quote":""}]}. A present piece needs verbatim evidence.',
            {"requirements": requirements, "pages": document.pages})
        if result.get("status") == "unavailable":
            return result
        rows = {row["piece"]: row for row in result.get("pieces", [])}
        anomalies = []
        for requirement in requirements:
            row = rows.get(requirement["piece"], {"status": "uncertain"})
            status = row.get("status")
            if status not in {"present", "missing", "uncertain"}:
                raise ValueError("État de pièce invalide")
            if status == "present" and not any(p["page"] == row.get("page") and row.get("quote") and row["quote"] in p["text"] for p in document.pages):
                raise ValueError("Pièce présente sans source")
            anomalies.append({**requirement, **row})
        return {"status": "projet_a_valider", "pieces": anomalies}
