"""Observable B workflows on a synthetic dossier and scripted model replies."""
from datetime import date
from io import BytesIO
import json

from docx import Document as WordDocument
from fastapi.testclient import TestClient
import httpx
import pytest
from sqlalchemy import select

from afi.api import create_app
from afi.db import Audit, DateRef, Dossier, make_sessionmaker
from afi.agent.client import FakeModelClient, ModelClient, Settings, private_endpoint, request_json
from afi.agent import legal, language
from afi.routes_chat import model_dependency


@pytest.fixture
def app_client(tmp_path):
    url = "sqlite:///" + (tmp_path / "test.db").as_posix()
    app = create_app(url, today=date(2026, 11, 28))
    sessions = make_sessionmaker(url)
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Fournitures synthétiques"))
        session.commit()
    fake = FakeModelClient()
    app.dependency_overrides[model_dependency] = lambda: fake
    with TestClient(app) as client:
        yield client, fake, sessions


def word_bytes(text):
    document = WordDocument()
    document.add_paragraph(text)
    output = BytesIO()
    document.save(output)
    return output.getvalue()


def upload(client, text="L'ouverture des offres a eu lieu le 10/08/2026."):
    response = client.post("/api/dossiers/AO EXEMPLE%2F2026/documents", files={"file": ("pv.docx", word_bytes(text))})
    return response


def test_model_checks_gpu_before_prompt_and_does_not_follow_redirects():
    requests = []
    def respond(request):
        requests.append(request)
        if request.url.path == "/running":
            return httpx.Response(200, json={"running": ["main"]})
        return httpx.Response(200, json={"choices": [{"message": {"content": "Réponse"}}]})
    model = ModelClient(Settings(base_url="http://127.0.0.1:8080/v1", api_key="secret", model="main"),
                        transport=httpx.MockTransport(respond))
    assert model.complete([{"role": "user", "content": "question"}]).text == "Réponse"
    assert [request.url.path for request in requests] == ["/running", "/v1/chat/completions"]
    assert "secret" not in repr(model.settings)


def test_status_reads_running_models_without_loading_one():
    def respond(request):
        assert request.url.path == "/running"
        return httpx.Response(200, json={"running": ["other"]})
    settings = Settings(base_url="http://127.0.0.1:8080/v1", api_key="secret", model="main")
    assert ModelClient(settings, transport=httpx.MockTransport(respond)).status()["status"] == "busy"
    assert ModelClient(Settings(base_url="http://127.0.0.1:8080/v1", api_key="", model="main")).status()["status"] == "unconfigured"


def test_status_route_reports_the_model(app_client):
    client, _, _ = app_client
    body = client.get("/api/agent/status").json()
    assert body["status"] == "ready" and body["model"] == "fake" and body["embeddings"] in {"configured", "unconfigured"}


@pytest.mark.parametrize("running", [["other"], ["other", "judge-x"]])
def test_busy_gpu_receives_no_prompt(running):
    paths = []
    def respond(request):
        paths.append(request.url.path)
        return httpx.Response(200, json={"running": running})
    model = ModelClient(Settings(api_key="key", model="main"), transport=httpx.MockTransport(respond))
    result = model.complete([{"role": "user", "content": "confidential"}])
    assert result.status == "unavailable" and paths == ["/running"]


def test_loaded_model_is_used_even_beside_another():
    """The team's choice: our model already loaded is enough; another model loaded beside it does not block the call."""
    paths = []
    def respond(request):
        paths.append(request.url.path)
        if request.url.path == "/running":
            return httpx.Response(200, json={"running": [{"model": "main"}, {"model": "other"}]})
        return httpx.Response(200, json={"choices": [{"message": {"content": "ok"}}]})
    model = ModelClient(Settings(api_key="key", model="main"), transport=httpx.MockTransport(respond))
    model.complete([{"role": "user", "content": "q"}])
    assert paths == ["/running", "/v1/chat/completions"]
    assert model.status()["status"] == "ready"


def test_an_idle_gpu_loads_the_model():
    """Nothing loaded (llama-swap's ttl ran out): the call goes through and llama-swap loads the main model."""
    paths = []
    def respond(request):
        paths.append(request.url.path)
        if request.url.path == "/running":
            return httpx.Response(200, json={"running": []})
        return httpx.Response(200, json={"choices": [{"message": {"content": "ok"}}]})
    model = ModelClient(Settings(api_key="key", model="main"), transport=httpx.MockTransport(respond))
    model.complete([{"role": "user", "content": "q"}])
    assert paths == ["/running", "/v1/chat/completions"] and model.status()["status"] == "ready"


def test_public_model_endpoint_is_rejected_without_network():
    assert not private_endpoint("https://example.com/v1")
    assert not private_endpoint("http://user:password@127.0.0.1/v1")
    assert not private_endpoint("http://100.2.3.4/v1")
    assert private_endpoint("http://100.80.43.34/v1")
    result = ModelClient(Settings(base_url="https://example.com/v1")).complete([])
    assert result.code == "endpoint_not_private"


def test_structured_request_enables_server_json_mode():
    def respond(request):
        if request.url.path == "/running":
            return httpx.Response(200, json={"running": [{"model": "main", "state": "ready"}]})
        payload = json.loads(request.content)
        constrained = payload.get("response_format") == {"type": "json_object"}
        plain_json = constrained and payload.get("chat_template_kwargs") == {"enable_thinking": False}
        content = '{"ready":true}' if plain_json else '```json\n{"ready":true}\n```'
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})
    client = ModelClient(Settings(api_key="key", model="main"), transport=httpx.MockTransport(respond))
    assert request_json(client, "Return a ready object", {}).get("ready") is True


def test_model_outage_returns_typed_result_and_portfolio_still_loads(app_client):
    client, fake, _ = app_client
    response = client.post("/api/chat", json={"message": "Bonjour"})
    assert response.status_code == 200
    assert response.json()["status"] == "unavailable"
    assert client.get("/api/portfolio").status_code == 200


def test_upload_extract_confirm_recomputes_and_is_audited(app_client):
    client, fake, sessions = app_client
    response = upload(client)
    assert response.status_code == 200, response.text
    document = response.json()
    fake.responses.append({"dates": [{"kind": "opening", "value": "2026-08-10", "page": 1,
        "quote": "L'ouverture des offres a eu lieu le 10/08/2026.", "confidence_reason": "none"}]})
    extraction = client.post(f"/api/documents/{document['id']}/extract")
    assert extraction.status_code == 200, extraction.text
    proposal = extraction.json()["proposals"][0]
    before = client.get("/api/dossiers/1").json()
    assert before["provisional"]
    accepted = client.post(f"/api/proposals/{proposal['id']}/accept", json={})
    assert accepted.status_code == 200, accepted.text
    assert not accepted.json()["dossier"]["provisional"]
    repeated = client.post(f"/api/proposals/{proposal['id']}/accept", json={})
    assert repeated.status_code == 200
    with sessions() as session:
        assert len(list(session.scalars(select(Audit).where(Audit.action == "accept")))) == 1


def test_unsupported_extraction_rolls_back(app_client):
    client, fake, sessions = app_client
    doc = upload(client).json()
    fake.responses.append({"dates": [{"kind": "opening", "value": "2026-08-12", "page": 1,
        "quote": "L'ouverture des offres a eu lieu le 10/08/2026.", "confidence_reason": "none"}]})
    assert client.post(f"/api/documents/{doc['id']}/extract").status_code == 422
    with sessions() as session:
        assert session.scalar(select(DateRef)) is None


def test_refusing_an_extracted_date_removes_its_provisional_deadlines(app_client):
    client, fake, _ = app_client
    doc = upload(client).json()
    fake.responses.append({"dates": [{"kind": "opening", "value": "2026-08-10", "page": 1,
        "quote": "L'ouverture des offres a eu lieu le 10/08/2026.", "confidence_reason": "none"}]})
    proposal = client.post(f"/api/documents/{doc['id']}/extract").json()["proposals"][0]
    refused = client.post(f"/api/proposals/{proposal['id']}/refuse", json={})
    assert refused.status_code == 200
    assert refused.json()["dossier"]["echeances"] == []


def test_scanned_pdf_uses_vision_with_page_anchor(app_client):
    from pypdf import PdfWriter
    client, fake, _ = app_client
    writer, buffer = PdfWriter(), BytesIO()
    writer.add_blank_page(width=300, height=400)
    writer.write(buffer)
    fake.responses.append("Texte transcrit")
    response = client.post("/api/dossiers/1/documents", files={"file": ("scan.pdf", buffer.getvalue())})
    assert response.status_code == 200, response.text
    assert response.json()["pages"][0] == {"page": 1, "anchor": "page", "text": "Texte transcrit", "status": "ok"}


def test_extraction_retries_ocr_after_temporary_model_outage(app_client):
    from pypdf import PdfWriter
    client, fake, _ = app_client
    writer, output = PdfWriter(), BytesIO()
    writer.add_blank_page(width=300, height=400)
    writer.write(output)
    uploaded = client.post("/api/dossiers/1/documents", files={"file": ("scan.pdf", output.getvalue())}).json()
    assert uploaded["pages"][0]["status"] == "ocr_unavailable"
    text = "Ouverture le 10/08/2026."
    fake.responses.extend([text, {"dates": [{"kind": "opening", "value": "2026-08-10", "page": 1,
        "quote": text, "confidence_reason": "ocr"}]}])
    response = client.post(f"/api/documents/{uploaded['id']}/extract")
    assert response.status_code == 200, response.text
    assert response.json()["proposals"][0]["proposed"]["value"] == "2026-08-10"


def test_malformed_word_file_is_rejected(app_client):
    client, _, _ = app_client
    response = client.post("/api/dossiers/1/documents", files={"file": ("broken.docx", b"broken")})
    assert response.status_code == 422


def test_edit_is_a_proposal_and_keeps_figures(app_client):
    client, fake, _ = app_client
    created = client.post("/api/dossiers/1/drafts", json={"modele": "convocation", "values": {"objet": "Acquérir 50 ordinateurs"}}).json()
    fake.responses.append({"text": "Acquisition de ⟦AFI_0⟧ ordinateurs"})
    proposed = client.post(f"/api/drafts/{created['id']}/propose-edit", json={"slot": "objet", "instruction": "Reformuler"})
    assert proposed.status_code == 200, proposed.text
    proposal = proposed.json()
    before = client.get("/api/dossiers/1/drafts").json()[0]
    assert before["slots"]["objet"]["value"] == "Acquérir 50 ordinateurs"
    assert client.post(f"/api/proposals/{proposal['id']}/accept", json={}).status_code == 200
    assert client.get("/api/dossiers/1/drafts").json()[0]["slots"]["objet"]["value"] == "Acquisition de 50 ordinateurs"


def test_cross_dossier_documents_are_rejected_in_chat(app_client):
    client, fake, sessions = app_client
    doc = upload(client).json()
    with sessions() as session:
        session.add(Dossier(ref="AUTRE", objet="Autre exemple"))
        session.commit()
    fake.responses.extend([
        {"lang": "fr", "script": "latin", "text_fr": "Extraire"},
        {"in_scope": True, "calls": [{"name": "extract", "arguments": {"document_id": doc["id"]}}]},
    ])
    response = client.post("/api/chat", json={"message": "Extraire", "dossier": "AUTRE", "document_ids": [doc["id"]]})
    assert response.status_code == 404


def test_scope_refusal_prevents_tool_execution(app_client):
    client, fake, _ = app_client
    fake.responses.extend([
        {"lang": "fr", "script": "latin", "text_fr": "Résoudre une équation"},
        {"in_scope": False, "calls": [{"name": "critical", "arguments": {}}]},
    ])
    response = client.post("/api/chat", json={"message": "Résoudre une équation"}).json()
    assert response["refused"] and response["tool_calls"] == []


def test_legal_guard_replaces_unretrieved_citation_with_official_excerpts():
    fake = FakeModelClient([{"text": "invention", "citations": ["2014-1039/art999"], "quotes": []}])
    result = legal.answer("règlement définitif soumission", client=fake)
    assert result["status"] == "excerpts" and "citation" in result["rejected"]
    assert "invention" not in result["text"] and set(result["citations"]) <= set(result["retrieved"])


def test_legal_guard_accepts_typographic_apostrophes_but_not_changed_words():
    quote = "Chaque marché doit faire l’objet d’un règlement définitif"
    good = {"text": "Chaque marché fait l'objet d'un règlement définitif (art. 104).", "citations": ["2014-1039/art104"],
            "quotes": [{"article": "2014-1039/art104", "quote": quote}]}
    assert legal.answer("règlement définitif soumission", client=FakeModelClient([good]))["status"] == "projet_a_valider"
    changed = {**good, "quotes": [{"article": "2014-1039/art104", "quote": quote.replace("Chaque", "Aucun")}]}
    assert legal.answer("règlement définitif soumission", client=FakeModelClient([changed]))["status"] == "excerpts"


def test_ask_route_answers_with_excerpts_when_the_guard_rejects(app_client):
    client, fake, _ = app_client
    fake.responses.append({"text": "invention", "citations": ["2014-1039/art999"], "quotes": []})
    response = client.post("/api/agent/ask", json={"question": "règlement définitif soumission"})
    assert response.status_code == 200
    assert response.json()["status"] == "excerpts" and "citation" in response.json()["rejected"]


def test_lexical_fallback_finds_most_expected_articles(monkeypatch):
    # Without the embedding model, the FTS route alone must still put the expected article in the first five
    # for most of data/tests/legal_qa.jsonl (FR, AR and derja). 22/30 when written; 16/30 before normalisation.
    monkeypatch.delenv("AFI_EMBEDDING_MODEL", raising=False)
    path = legal.DATA.parent / "tests" / "legal_qa.jsonl"
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    found = 0
    for row in rows:
        seeds = [step["to"] for step in legal.search(row["question"], at=date(2026, 11, 28))["path"] if step["from"] == "search"]
        found += bool(set(row["expected_articles"]) & set(seeds))
    assert found >= 22, f"{found}/{len(rows)}"


def test_embedding_first_hit_always_reaches_the_seeds(monkeypatch):
    # The lexical route misses art. 54 for this wording; the embeddings rank it first and it must survive the merge.
    monkeypatch.setenv("AFI_EMBEDDING_MODEL", "model")
    monkeypatch.setenv("AFI_REMOTE_SSH", "user@host")
    monkeypatch.setattr(legal, "remote_ranking", lambda *args: ["2014-1039/art54", "2014-1039/art62"])
    result = legal.search("Quel est le délai de validité des offres ?", at=date(2026, 11, 28))
    seeds = [step["to"] for step in result["path"] if step["from"] == "search"]
    assert result["embedding_status"] == "ok" and seeds[0] == "2014-1039/art54" and len(seeds) == 8  # two routes: limit + 3


def test_arabic_article_and_french_plural_are_folded():
    assert legal.normalise("العروض") == legal.normalise("عروض")
    assert legal.normalise("للصفقة") == legal.normalise("الصفقة") == legal.normalise("صفقه")
    assert legal.normalise("offres") == legal.normalise("offre")
    assert "comment" not in legal.terms("Comment est fixée la durée ?", query=True)


def test_legal_versions_and_offline_excerpts():
    old = legal.open_articles(["2014-1039/art53"], at=date(2014, 4, 1))
    latest = legal.open_articles(["2014-1039/art53"], at=date(2026, 11, 28))
    assert old["retrieved"] == ["2014-1039/art53"]
    assert latest["retrieved"] == ["2014-1039/art53@2018-416"]
    result = legal.answer("règlement définitif soumission", client=FakeModelClient())
    assert result["status"] == "excerpts"
    assert "2014-1039/art104" in result["retrieved"]


def test_language_rejects_changed_figures():
    fake = FakeModelClient([{"text": "changed 999"}])
    with pytest.raises(ValueError, match="valeur protégée"):
        language.render("Montant 150000 TND", "en", "latin", client=fake)


def test_language_masks_complete_tender_reference():
    protected, values = language.mask("Dossier AO 11/2026, montant 150000 TND")
    assert "AO 11/2026" not in protected and "AO 11/2026" in values
    assert language.restore(protected, values) == "Dossier AO 11/2026, montant 150000 TND"


@pytest.mark.parametrize("percentage,expected", [("60 %", 60), ("60%", 60), ("60,5 %", 60.5)])
def test_criterion_percentage_text_is_grounded_and_normalized(app_client, percentage, expected):
    from afi.agent.extract import extract_criteria
    client, fake, sessions = app_client
    text = "Le prix est pondéré à " + percentage + "."
    document = upload(client, text).json()
    fake.responses.append({"criteria": [{"name": "Prix", "sub": None, "weight": percentage,
        "threshold": None, "quote": text, "page": 1}]})
    with sessions() as session:
        rows = extract_criteria(document["id"], session=session, client=fake)
    assert rows[0]["weight"] == expected and rows[0]["quote"] == text


def test_draft_requires_review_and_export_marks_pending(app_client):
    client, _, _ = app_client
    response = client.post("/api/dossiers/1/drafts", json={"modele": "convocation"})
    assert response.status_code == 200, response.text
    draft = response.json()
    assert client.post(f"/api/drafts/{draft['id']}/validate").status_code == 422
    exported = client.get(f"/api/drafts/{draft['id']}/export")
    assert exported.status_code == 200
    text = "\n".join(p.text for p in WordDocument(BytesIO(exported.content)).paragraphs)
    assert "PROJET À VALIDER" in text
    changed = {key: "Valeur vérifiée" for key in draft["slots"]}
    assert client.post(f"/api/drafts/{draft['id']}/edit", json={"values": changed}).status_code == 200
    assert client.post(f"/api/drafts/{draft['id']}/validate").json()["status"] == "validated"


def test_a_date_is_the_same_figure_in_every_format():
    assert language.figures("12-01-2027") == language.figures("12/01/2027") == language.figures("2027-01-12") == {"2027-01-12"}
    assert language.figures("AO 11/2026") == {"11/2026"}


def test_offer_values_are_read_in_the_shape_workstream_a_scores():
    from afi.agent import checks
    assert checks.plain("Le prix") == checks.plain("prix") == "Prix" and checks.plain("La qualité technique") == "Qualité technique"
    assert checks.note("80 sur 100") == 80 and checks.note("16/20") == 80 and checks.number("120 000 TND") == 120000
    assert checks.number("120.000,500 DT") == 120000.5
    offer = checks.fit({"supplier_label": "A", "prices": {"TTC": "120000 TND"}, "criteria_values": {"Note qualité technique": "80 sur 100"}},
                       [{"name": "Prix"}, {"name": "Qualité technique"}])
    assert offer["price"] == 120000 and offer["criteria_values"] == {"Prix": None, "Qualité technique": 80}


def test_offers_are_scored_only_with_the_method_the_cahier_announces(monkeypatch):
    import importlib.machinery
    import sys
    import types
    from pathlib import Path
    from afi import documents
    from afi.agent import checks
    seen = {}
    def score_offers(criteria, offers):
        seen["criteria"], seen["offers"] = criteria, offers
        return {"table": [{"supplier_label": o["supplier_label"], "total": 1.0} for o in offers], "ranking": ["Soumissionnaire fictif 1"]}
    module = types.ModuleType("afi.criteria"); module.__spec__ = importlib.machinery.ModuleSpec("afi.criteria", None)
    module.score_offers = score_offers
    monkeypatch.setitem(sys.modules, "afi.criteria", module)
    fixtures = Path(__file__).parent.parent / "data" / "fixtures"
    method = "La note du prix est proportionnelle à l'offre la moins-disante : note = 100 × prix le plus bas / prix de l'offre."
    replies = [{"criteria": [
        {"name": "Le prix", "weight": 60, "quote": "Le prix est pondéré à 60 %.", "page": 1, "method": method},
        {"name": "La qualité technique", "weight": 40, "quote": "La qualité technique est pondérée à 40 %.", "page": 1}]}]
    for n, price in ((1, 120000), (2, 135000), (3, 145000)):
        replies.append({"offers": [{"supplier_label": f"Soumissionnaire fictif {n}", "prices": {"TTC": f"{price} TND"},
            "criteria_values": {"Qualité technique": "80 sur 100"},
            "quote": f"Soumissionnaire fictif {n}. Prix TTC {price} TND. Note qualité technique 80 sur 100.", "page": 1}]})
    sessions = make_sessionmaker("sqlite://")
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Exemple")); session.flush()
        dossier = session.query(Dossier).one()
        ids = [documents.upload(session, dossier, f"{name}.docx", (fixtures / f"{name}.docx").read_bytes(), "test").id
               for name in ("cahier_criteres", "offre_1", "offre_2", "offre_3")]
        result = checks.compare_offers(ids[0], ids[1:], session=session, client=FakeModelClient(replies))
    assert result["status"] == "proposition, la commission décide" and result["methods"][0]["method"] == method
    assert [o["criteria_values"] for o in seen["offers"]] == [
        {"Prix": 100.0, "Qualité technique": 80}, {"Prix": 88.89, "Qualité technique": 80}, {"Prix": 82.76, "Qualité technique": 80}]


def test_a_percentage_is_the_same_figure_however_it_is_spaced():
    from afi.agent.chat import grounding
    assert language.figures("60 %") == language.figures("60%") == language.figures("60,0 %") == {"60%"}
    assert language.figures("Le prix pèse 60% et la qualité 40 %") <= grounding('{"weight": 60.0, "other": 40}')


def test_decimal_comma_and_english_thousands_are_typography():
    assert language.figures("85,33") == language.figures("85.33") == {"85.33"}
    assert language.figures("150,000 TND") == language.figures("150 000 DT") == {"150000"}


def test_a_date_written_with_its_month_is_the_same_figure():
    assert language.figures("le 11 juin 2027") == language.figures("11/06/2027") == {"2027-06-11"}
    assert language.figures("le 1er décembre 2026") == {"2026-12-01"}


def test_a_loaded_variant_of_the_same_model_is_used_as_is():
    """gemma4-31b-no-think loaded for gemma4-31b: the request names the loaded variant, so nothing is swapped."""
    sent = []
    def respond(request):
        if request.url.path == "/running":
            return httpx.Response(200, json={"running": [{"model": "main-no-think"}]})
        sent.append(json.loads(request.content)["model"])
        return httpx.Response(200, json={"choices": [{"message": {"content": "ok"}}]})
    model = ModelClient(Settings(api_key="key", model="main"), transport=httpx.MockTransport(respond))
    model.complete([{"role": "user", "content": "q"}])
    assert sent == ["main-no-think"] and model.status()["status"] == "ready"


def test_a_full_model_queue_reads_as_gpu_busy(monkeypatch):
    import httpx
    from afi.agent import client as module
    monkeypatch.setenv("AFI_LLM_API_KEY", "test")

    def handler(request):
        if request.url.path.endswith("/running"):
            return httpx.Response(200, json={"running": [{"model": "gemma4-31b", "state": "ready"}]})
        return httpx.Response(429, json={"error": "too many requests"})
    result = module.ModelClient(transport=httpx.MockTransport(handler)).complete([{"role": "user", "content": "x"}])
    assert result.status == "unavailable" and result.code == "gpu_busy"
