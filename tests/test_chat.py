from datetime import date

import pytest
from sqlalchemy import select

from afi.agent.chat import reply
from afi.agent.client import FakeModelClient
from afi.db import Audit, DateRef, Dossier, make_sessionmaker
from afi.agent import language, legal


def detect(text):
    masked, _ = language.mask(text)
    return {"lang": "fr", "script": "latin", "text_fr": masked}


def test_followup_remembers_dossier_and_format_reuses_results():
    sessions = make_sessionmaker("sqlite://")
    first = "Montrez les échéances"
    second = "Présentez-les en tableau"
    fake = FakeModelClient([
        detect(first), {"in_scope": True, "calls": [{"name": "compute", "arguments": {}}]},
        {"text": "Consultez les échéances dans les sources.", "blocks": []},
        detect(second), {"in_scope": True, "calls": [], "format": "table"},
        {"text": "| Échéance | État |\n| --- | --- |\n| Voir les sources | À vérifier |", "blocks": []},
    ])
    with sessions() as session:
        session.add(Dossier(ref="EXEMPLE", objet="Exemple"))
        session.commit()
        a = reply(None, first, "EXEMPLE", session=session, client=fake, today=date(2026, 11, 28))
        session.commit()
        b = reply(a["conversation_id"], second, session=session, client=fake, today=date(2026, 11, 28))
        assert b["tool_calls"] == [] and "|" in b["text"]
        assert a["conversation_id"] == b["conversation_id"]


def test_explicit_correction_recomputes_and_records_audit_in_same_transaction():
    sessions = make_sessionmaker("sqlite://")
    message = "Non, l'ouverture était le 12/08/2026."
    fake = FakeModelClient([
        detect(message), {"in_scope": True, "calls": [{"name": "correct_date", "arguments": {
            "kind": "opening", "value": "2026-08-12"}}]},
        {"text": "La date est corrigée. Consultez les échéances déplacées dans les sources.", "blocks": []},
    ])
    with sessions() as session:
        dossier = Dossier(ref="EXEMPLE", objet="Exemple")
        dossier.dates = [DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]
        session.add(dossier)
        session.commit()
        turn = reply(None, message, "EXEMPLE", session=session, client=fake, today=date(2026, 11, 28))
        assert turn["tool_calls"][0]["result"]["changed"]
        assert session.scalar(select(DateRef)).value == date(2026, 8, 12)
        assert session.scalar(select(Audit).where(Audit.action == "correct"))
        session.rollback()
        assert session.scalar(select(DateRef)).value == date(2026, 8, 10)


def test_model_cannot_add_figures_to_a_narrative():
    sessions = make_sessionmaker("sqlite://")
    fake = FakeModelClient([detect("Bonjour"), {"in_scope": True, "calls": [], "text": "Montant 999 TND"}])
    with sessions() as session:
        turn = reply(None, "Bonjour", session=session, client=fake)
        assert turn["status"] == "ok" and "999" not in turn["text"] and "outil" in turn["text"]


def test_figures_from_the_user_and_the_dossier_reference_are_not_inventions():
    sessions = make_sessionmaker("sqlite://")
    message = "Le marché est réalisé à 40 %, alors que 65 % du délai est écoulé."
    fake = FakeModelClient([detect(message), {"in_scope": True, "calls": [],
        "text": "Un avancement de 40 % pour 65 % du délai écoulé appelle une analyse d'exécution."}])
    with sessions() as session:
        turn = reply(None, message, session=session, client=fake)
        assert turn["status"] == "ok" and "40 %" in turn["text"]


def test_a_refused_tool_call_is_reported_without_failing_the_turn():
    sessions = make_sessionmaker("sqlite://")
    fake = FakeModelClient([detect("Bonjour"), {"in_scope": True, "calls": [{"name": "envoyer_courrier", "arguments": {}}]},
                            {"text": "L'outil demandé n'existe pas.", "blocks": []}])
    with sessions() as session:
        turn = reply(None, "Bonjour", session=session, client=fake)
        assert turn["status"] == "ok" and turn["tool_calls"][0]["result"]["status"] == "error"


def test_scope_description_can_use_numbered_steps():
    sessions = make_sessionmaker("sqlite://")
    fake = FakeModelClient([detect("Bonjour"), {"in_scope": True, "calls": [],
        "text": "1. Préparer les dossiers.\n2. Vérifier les documents."}])
    with sessions() as session:
        turn = reply(None, "Bonjour", session=session, client=fake)
        assert turn["status"] == "ok" and "Préparer" in turn["text"]


def test_model_down_shows_closest_articles_verbatim_and_nothing_for_out_of_scope():
    sessions = make_sessionmaker("sqlite://")
    with sessions() as session:
        legal_turn = reply(None, "Quel est le délai de validité des offres ?", session=session,
                           client=FakeModelClient(), today=date(2026, 11, 28))
        assert legal_turn["status"] == "unavailable"
        shown = legal_turn["blocks"][0]["content"]
        assert legal_turn["blocks"][0]["type"] == "articles" and shown
        assert legal_turn["citations"] == [row["id"] for row in shown]
        for row in shown:  # copied from the decree, never generated
            assert row["text_fr"] == legal.articles()[row["id"]]["text_fr"]
        maths = reply(None, "Peux-tu résoudre 2x + 5 = 15 ?", session=session,
                      client=FakeModelClient(), today=date(2026, 11, 28))
        assert maths["status"] == "unavailable" and maths["blocks"] == [] and maths["citations"] == []


def test_recomputed_echeances_and_article_numbers_are_grounded_by_code():
    from afi.agent import chat
    calls = [{"name": "correct_date", "result": {"dossier": "AO EXEMPLE/2026",
              "changed": [{"rule_id": "j120", "before": "2026-12-09", "after": "2026-12-11"}]}}]
    text = chat.checked_facts(calls, {})
    assert "J120" in text and "09/12/2026 → 11/12/2026" in text
    grounded = chat.grounding('{"after": "2026-10-12", "article": "2014-1039/art29", "amount": 150000}')
    assert {"12/10/2026", "29"} <= grounded and language.figures("150 000 DT") <= grounded
