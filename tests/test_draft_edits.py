"""Editing a drafted letter: by hand or through the agent's proposals, always decided by the chargé (fake model)."""
from datetime import date
from io import BytesIO

import pytest
from docx import Document as WordDocument
from fastapi.testclient import TestClient

from afi.agent import edit
from afi.api import create_app
from afi.db import Dossier, make_sessionmaker

REF = "AO EXEMPLE%2F2026"


@pytest.fixture
def app(tmp_path, monkeypatch):
    url = "sqlite:///" + (tmp_path / "t.db").as_posix()
    application = create_app(url, today=date(2026, 11, 28))
    with make_sessionmaker(url)() as s:
        s.add(Dossier(ref="AO EXEMPLE/2026", objet="Fournitures synthétiques"))
        s.commit()
    replies = []
    monkeypatch.setattr(edit, "request_json", lambda client, prompt, payload: replies.pop(0))
    with TestClient(application) as c:
        yield c, replies


def paragraph_with(c, marker):
    paragraphs = c.get("/api/modeles/prorogation").json()["paragraphs"]
    return next(i for i, p in enumerate(paragraphs, 1) if marker in p), paragraphs


def exported_text(c, draft_id):
    return "\n".join(p.text for p in WordDocument(BytesIO(c.get(f"/api/drafts/{draft_id}/export").content)).paragraphs)


def test_the_letter_date_reads_like_a_letter(app):
    c, _ = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    assert d["slots"]["date_lettre"]["value"] == "28/11/2026"


def test_agent_rewrites_a_paragraph_and_the_chargé_accepts(app):
    c, replies = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    n, paragraphs = paragraph_with(c, "{{ref_ao}}")
    replies.append({"text": "Objet : prorogation, AO {{ref_ao}}, {{objet}}."})
    p = c.post(f"/api/drafts/{d['id']}/propose-edit", json={"slot": f"§{n}", "instruction": "plus court"}).json()
    assert p["current"]["value"] == paragraphs[n - 1] and "{{ref_ao}}" in p["proposed"]["value"]
    assert "Objet : prorogation" not in exported_text(c, d["id"])  # nothing applied before the decision
    assert c.post(f"/api/proposals/{p['id']}/accept", json={}).status_code == 200
    assert "Objet : prorogation, AO AO EXEMPLE/2026, Fournitures synthétiques." in exported_text(c, d["id"])


def test_a_rewrite_that_drops_a_field_is_refused(app):
    c, replies = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    n, _ = paragraph_with(c, "{{ref_ao}}")
    replies.append({"text": "Objet : prorogation."})
    assert c.post(f"/api/drafts/{d['id']}/propose-edit", json={"slot": f"§{n}", "instruction": "x"}).status_code >= 400
    bad = c.post(f"/api/drafts/{d['id']}/edit", json={"values": {f"§{n}": "Objet : sans champ."}})
    assert bad.status_code >= 400


def test_agent_suggests_an_empty_field_and_the_chargé_corrects_it(app):
    c, replies = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    assert d["slots"]["duree_prorogation_jours"]["value"] is None
    replies.append({"text": "60", "reason": ""})
    p = c.post(f"/api/drafts/{d['id']}/propose-edit", json={"slot": "duree_prorogation_jours", "instruction": "propose"}).json()
    assert p["proposed"]["value"] == "60" and p["status"] == "pending"
    c.post(f"/api/proposals/{p['id']}/correct", json={"value": "45"})
    slots = c.get(f"/api/dossiers/{REF}/drafts").json()[0]["slots"]
    assert slots["duree_prorogation_jours"] == {"value": "45", "source": "révision validée par le chargé", "confirmed": True}


def test_no_invented_value_for_an_empty_field(app):
    c, replies = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    replies.append({"text": "", "reason": "Le nom du soumissionnaire n'est dans aucun document choisi."})
    r = c.post(f"/api/drafts/{d['id']}/propose-edit", json={"slot": "soumissionnaire", "instruction": "propose"})
    assert r.status_code >= 400 and "soumissionnaire" in r.text


def test_a_paragraph_edited_by_hand_keeps_its_fields(app):
    c, _ = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    n, _ = paragraph_with(c, "{{ref_ao}}")
    ok = c.post(f"/api/drafts/{d['id']}/edit", json={"values": {f"§{n}": "Objet : AO {{ref_ao}} — {{objet}} (révisé)."}})
    assert ok.status_code == 200
    assert "AO AO EXEMPLE/2026 — Fournitures synthétiques (révisé)." in exported_text(c, d["id"])


def test_a_rewrite_cites_only_a_document_it_was_given(app, monkeypatch):
    from afi import routes_agent
    c, replies = app
    d = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "prorogation"}).json()
    n, _ = paragraph_with(c, "{{ref_ao}}")
    monkeypatch.setattr(routes_agent, "edit_context", lambda *a: {"documents": [{"filename": "pv.docx", "text": "PV"}]})
    replies.append({"text": "Selon le PV, AO {{ref_ao}}, {{objet}}.", "cite": {"filename": "pv.docx", "page": 1}})
    p = c.post(f"/api/drafts/{d['id']}/propose-edit", json={"slot": f"§{n}", "instruction": "cite le PV"}).json()
    assert p["source"]["cite"] == {"filename": "pv.docx", "page": 1}
    replies.append({"text": "Selon le PV, AO {{ref_ao}}, {{objet}}.", "cite": {"filename": "invente.pdf", "page": 2}})
    p = c.post(f"/api/drafts/{d['id']}/propose-edit", json={"slot": f"§{n}", "instruction": "cite le PV"}).json()
    assert p["source"]["cite"] is None


def test_pv_and_report_fields_are_proposed_from_the_offers(app, monkeypatch):
    from afi.agent import checks, extract
    c, _ = app
    offers = [{"supplier_label": "Soumissionnaire fictif 1", "prices": {"TTC": 120000}, "criteria_values": {}},
              {"supplier_label": "Soumissionnaire fictif 2", "prices": {}, "criteria_values": {}}]
    monkeypatch.setattr(extract, "extract_offers", lambda ids, **k: offers)
    monkeypatch.setattr(checks, "compare_offers", lambda cdc, ids, **k: {"table": [
        {"supplier_label": "Soumissionnaire fictif 1", "notes": {"Prix": 100.0, "Technique": 80.0}, "total": 92.0}]})
    pv = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "pv_ouverture"}).json()
    [p] = c.post(f"/api/drafts/{pv['id']}/propose-from-offers", json={"offer_ids": [1, 2]}).json()
    assert p["target"] == "plis_recus" and p["status"] == "pending"
    assert p["proposed"]["value"] == "2 pli(s) reçu(s) : Soumissionnaire fictif 1 : 120 000 TND TTC ; Soumissionnaire fictif 2."
    report = c.post(f"/api/dossiers/{REF}/drafts", json={"modele": "rapport_evaluation"}).json()
    assert c.post(f"/api/drafts/{report['id']}/propose-from-offers", json={"offer_ids": [1]}).status_code == 422  # no cahier
    [t] = c.post(f"/api/drafts/{report['id']}/propose-from-offers", json={"offer_ids": [1], "cdc_id": 9}).json()
    assert t["target"] == "tableau_comparatif" and "total 92/100" in t["proposed"]["value"]
    assert "proposition_attribution" not in {t["target"], p["target"]}  # never proposed by Amine
