"""Validate model extractions against the stored page text before proposing them."""
from datetime import date
import os
import re

from pydantic import BaseModel, Field, field_validator

from .client import default_client, request_json
from .context import using_session
from .. import documents, proposals


class Criterion(BaseModel):
    name: str
    sub: str | None = None
    weight: float | None = None
    threshold: float | None = None
    quote: str = Field(min_length=1)
    page: int = Field(ge=1)
    method: str | None = None  # the scoring method, copied verbatim when the document announces one

    @field_validator("weight", "threshold", mode="before")
    @classmethod
    def parse_percentage(cls, value):
        if isinstance(value, str) and re.fullmatch(r"\s*[+-]?\d+(?:[.,]\d+)?\s*%?\s*", value):
            return float(value.strip().removesuffix("%").strip().replace(",", "."))
        return value


def _grounded(row, pages):
    return any(p["page"] == row.get("page") and row.get("quote") and row["quote"] in p["text"] for p in pages)


def numeric_evidence(row, values):
    numbers = {float(number.replace(",", ".")) for number in re.findall(r"\d+(?:[.,]\d+)?", row["quote"])}
    return all(value is None or float(value) in numbers for value in values)


def numeric_values(value):
    if isinstance(value, dict):
        return [number for child in value.values() for number in numeric_values(child)]
    if isinstance(value, list):
        return [number for child in value for number in numeric_values(child)]
    return [value] if isinstance(value, (int, float)) and not isinstance(value, bool) else []


def _read(document_id, session, client, instruction, context_document_ids=None):
    document = documents.get_document(session, document_id)
    if any(page.get("status") != "ok" for page in document.pages):
        document.pages = documents.read_pages(document.filename, document.content, client, force_ocr=True)
        if any(page.get("status") != "ok" for page in document.pages):
            raise RuntimeError("ocr_unavailable")
    context = [documents.get_document(session, other_id, document.dossier_id)
               for other_id in (context_document_ids or []) if other_id != document_id]
    result = request_json(client or default_client(), instruction,
                          {"pages": document.pages, "context": [{"filename": row.filename, "pages": row.pages} for row in context]})
    if result.get("status") == "unavailable":
        raise RuntimeError(result.get("code", "agent_indisponible"))
    return document, result


def extract(document_id, *, session=None, client=None, context_document_ids=None):
    with using_session(session) as session:
        document, result = _read(document_id, session, client,
            'Extract reference dates. Return {"dates":[{"kind":"opening|eval_sent|eval_received",'
            '"value":"YYYY-MM-DD","quote":"verbatim evidence including the date","page":1,'
            '"confidence_reason":"none|ocr|ambiguity"}]}. Omit unsupported dates.', context_document_ids)
        extracted = []
        for row in result.get("dates", []):
            if row.get("kind") not in {"opening", "eval_sent", "eval_received"} or not _grounded(row, document.pages):
                raise ValueError("Date extraite sans source vérifiable")
            value = date.fromisoformat(row["value"])
            # A verbatim date in the quote must match the proposed calendar date.
            spellings = {value.isoformat(), value.strftime("%d/%m/%Y"), value.strftime("%d-%m-%Y")}
            if not any(spelling in row["quote"] for spelling in spellings):
                raise ValueError("La date proposée ne figure pas dans la citation")
            reason = row.get("confidence_reason", "ambiguity")
            if reason not in {"none", "ocr", "ambiguity"}:
                raise ValueError("Motif de confiance inconnu")
            proposal = proposals.propose_date(session, document, row["kind"], value.isoformat(), row["quote"], row["page"], reason)
            if os.getenv("AFI_JUDGE") == "1":
                from .judge import check
                checked = check(value.isoformat(), row["quote"], client=client)
                proposal.source = {**proposal.source, "judge": checked}
                if checked.get("supported") is False:
                    proposal.confidence_reason = "ambiguity"
            extracted.append(proposals.view(proposal))
        return {"proposals": extracted, "status": "ok"}


def extract_criteria(document_id, *, session=None, client=None):
    with using_session(session) as session:
        document, result = _read(document_id, session, client,
            'Extract criteria verbatim. Return {"criteria":[{"name":"", "sub":null, "weight":null,'
            '"threshold":null,"quote":"verbatim","page":1}]}. Weights and thresholds must be JSON numbers or null. '
            'Represent a percentage as percentage points, for example 60 percent is 60. Preserve the quoted wording exactly. '
            '"method" is the sentence that says how the criterion is scored, copied verbatim, or null if none is stated.')
        rows = [Criterion.model_validate(row).model_dump() for row in result.get("criteria", [])]
        if not all(_grounded(row, document.pages) and numeric_evidence(row, [row["weight"], row["threshold"]]) for row in rows):
            raise ValueError("Critère sans citation vérifiable")
        for row in rows:  # a method is shown to the commission as the cahier's words: it must be in the document
            if row["method"] and not any(row["method"] in page["text"] for page in document.pages):
                row["method"] = None
        return rows


def extract_offers(document_ids, *, criteria=None, session=None, client=None):
    names = [row["name"] for row in criteria or []]
    keyed = (' Key "criteria_values" by these criterion names when the offer gives a value for them: '
             + "; ".join(names) + '. Put the total price including tax under "prices" key "TTC".') if names else ""
    with using_session(session) as session:
        offers = []
        for document_id in document_ids:
            document, result = _read(document_id, session, client,
                'Extract an offer. Return {"offers":[{"supplier_label":"", "prices":{},'
                '"criteria_values":{},"quote":"verbatim supporting values","page":1}]}. Use only explicit values.' + keyed)
            for row in result.get("offers", []):
                if not _grounded(row, document.pages) or not {"supplier_label", "prices", "criteria_values"} <= row.keys():
                    raise ValueError("Offre sans citation vérifiable")
                if not numeric_evidence(row, numeric_values([row["prices"], row["criteria_values"]])):
                    raise ValueError("Offre contenant un chiffre absent de la citation")
                offers.append(row)
        return offers
