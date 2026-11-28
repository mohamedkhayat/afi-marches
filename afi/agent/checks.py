"""Dossier-piece proposals, grounded in copied article passages."""
import json
from pathlib import Path

from .client import default_client, request_json
from .context import using_session
from ..documents import get_document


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
