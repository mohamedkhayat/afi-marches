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


def stand_in(monkeypatch, name, **functions):
    """A module of workstream A, replaced for this test (ws-b does not have it)."""
    import importlib.machinery
    import sys
    import types
    module = types.ModuleType(name)
    module.__spec__ = importlib.machinery.ModuleSpec(name, None)
    for key, function in functions.items():
        setattr(module, key, function)
    monkeypatch.setitem(sys.modules, name, module)


def ranking_turn(seen):
    sessions = make_sessionmaker("sqlite://")
    fake = FakeModelClient([detect("Marchés critiques ?"), {"in_scope": True, "calls": [{"name": "critical", "arguments": {}}]},
                            {"text": "Classement des marchés critiques.", "blocks": []}])
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Exemple", dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]))
        session.commit()
        turn = reply(None, "Marchés critiques ?", session=session, client=fake, today=date(2026, 11, 28))
    assert turn["status"] == "ok" and turn["tool_calls"][0]["result"] == [{"ref": "AO EXEMPLE/2026"}]
    assert seen["views"][0]["ref"] == "AO EXEMPLE/2026" and "echeances" in seen["views"][0]


def test_critical_receives_dossier_views_as_workstream_a_wrote_it(monkeypatch):
    seen = {}
    def critical(views):
        seen["views"] = views
        return [{"ref": view["ref"]} for view in views]
    stand_in(monkeypatch, "afi.dg", critical=critical)
    ranking_turn(seen)


def test_critical_also_accepts_the_spec_signature(monkeypatch):
    seen = {}
    def critical(portfolio, today):
        seen["views"], seen["today"] = portfolio, today
        return [{"ref": view["ref"]} for view in portfolio]
    stand_in(monkeypatch, "afi.dg", critical=critical)
    ranking_turn(seen)
    assert seen["today"] == date(2026, 11, 28)


def test_prepare_is_dated_from_the_app_day(monkeypatch):
    seen = {}
    def prepare(need, today=None):
        seen["today"] = today
        return {"missing": ["amount_ttc"], "procedure": None, "pieces": [], "planning": [], "modeles": []}
    stand_in(monkeypatch, "afi.passation", prepare=prepare)
    sessions = make_sessionmaker("sqlite://")
    fake = FakeModelClient([detect("50 ordinateurs"),
                            {"in_scope": True, "calls": [{"name": "prepare", "arguments": {"need": {"object": "50 ordinateurs"}}}]}])
    with sessions() as session:
        turn = reply(None, "50 ordinateurs", session=session, client=fake, today=date(2026, 11, 28))
    assert seen["today"] == date(2026, 11, 28) and turn["missing"] == ["amount_ttc"]


def test_a_land_search_is_understood_and_clarified_not_refused():
    # The jury grid's own example for « Compréhension de l'intention ».
    sessions = make_sessionmaker("sqlite://")
    message = "Je cherche un terrain pour installer une usine dans la région de Sousse."
    fake = FakeModelClient([detect(message), {"in_scope": True, "calls": [], "missing": ["superficie", "budget", "activite"],
        "text": "Vous cherchez un terrain industriel dans la région de Sousse : c'est le rôle de l'assistant foncier.",
        "question": "Quelle superficie, quel budget et quelle activité prévoyez-vous ?"}])
    with sessions() as session:
        turn = reply(None, message, session=session, client=fake)
    assert not turn["refused"] and turn["missing"] == ["superficie", "budget", "activite"]
    assert "terrain industriel" in turn["text"] and turn["text"].endswith("?")


def test_the_registry_shows_where_a_land_search_belongs():
    from afi.agent.assistants import REGISTRY
    assert "terrains" in REGISTRY["foncier"].scope and REGISTRY["foncier"].tools == {}


def test_the_three_assistants_of_the_brief_are_registry_entries_under_marches():
    from afi.agent.assistants import REGISTRY, specialists
    children = specialists("marches")
    assert set(children) == {"passation", "execution", "direction_generale"}
    for entry in children.values():
        assert entry.scope and entry.tools and set(entry.tools) <= set(REGISTRY["marches"].tools)
    assert "prepare" in children["passation"].tools and "analyse" in children["execution"].tools
    assert "critical" in children["direction_generale"].tools and "synthese_dg" in children["direction_generale"].modeles


def test_each_answer_says_which_assistant_handled_it():
    sessions = make_sessionmaker("sqlite://")
    with sessions() as session:
        named = reply(None, "Préparer un marché", session=session, client=FakeModelClient([detect("Préparer un marché"),
            {"in_scope": True, "calls": [], "assistant": "passation", "text": "Quel est l'objet du marché ?"}]))
        assert named["handled_by"] == "passation"
        by_tool = reply(None, "Marchés critiques", session=session, client=FakeModelClient([detect("Marchés critiques"),
            {"in_scope": True, "calls": [{"name": "critical", "arguments": {}}]}, {"text": "Classement.", "blocks": []}]))
        assert by_tool["handled_by"] == "direction_generale"
        again = reply(by_tool["conversation_id"], "En tableau", session=session, client=FakeModelClient([detect("En tableau"),
            {"in_scope": True, "calls": [], "format": "table"}, {"text": "Tableau.", "blocks": []}]))
        assert again["handled_by"] == "direction_generale"
        refused = reply(None, "2x + 5 = 15", session=session, client=FakeModelClient([detect("2x + 5 = 15"),
            {"in_scope": False, "calls": [], "assistant": "passation"}]))
        assert refused["refused"] and refused["handled_by"] is None


def test_execution_situation_from_the_two_percentages_of_the_jury(monkeypatch, tmp_path):
    # The grid's question gives only « réalisé à 40 % » and « 65 % du délai écoulé »: gap, pace and risk already follow.
    from afi.agent import suivi
    import json as _json
    (tmp_path / "risk.json").write_text(_json.dumps({"execution": {"moyen_gap_pts": 5, "eleve_gap_pts": 15}, "actions": {
        "élevé": ["Réunion de chantier"], "moyen": ["Relance"], "faible": ["Suivi normal"], "critique": ["Mise en demeure"]}}),
        encoding="utf-8")
    monkeypatch.setattr(suivi, "DATA", tmp_path)
    result = suivi.situation({"physical_pct": 40, "time_pct": 65}, date(2026, 11, 28))
    assert result["gap_pts"] == 25 and result["projected_total_pct"] == 162.5 and result["risk"] == "élevé"
    assert result["actions"] == ["Réunion de chantier"] and "duration_days" in result["to_complete"]
    from afi.agent.chat import checked_facts
    lines = checked_facts([{"name": "analyse", "result": result}], {})
    assert "25 points" in lines and "délai contractuel en jours" in lines


def test_execution_deadlines_refuse_an_unknown_event():
    from afi.agent import suivi
    with pytest.raises(ValueError, match="reception_definitive"):
        suivi.execution_deadlines({"fin_du_monde": "2026-11-28"}, date(2026, 11, 28))


def test_dates_that_contradict_the_announced_share_are_flagged(monkeypatch):
    import importlib.machinery
    import sys
    import types
    from afi.agent import suivi
    module = types.ModuleType("afi.execution"); module.__spec__ = importlib.machinery.ModuleSpec("afi.execution", None)
    module.analyse = lambda marche, today: {"time_pct": round((today - marche["start"]).days / marche["duration_days"] * 100, 1),
                                            "steps": [], "risk": "critique"}
    monkeypatch.setitem(sys.modules, "afi.execution", module)
    full = {"physical_pct": 40, "start": "2026-04-15", "duration_days": 200, "amount_ttc": 1, "penalty_per_day": 0.001, "penalty_cap": 0.05}
    assert "113.5 %" in suivi.situation({**full, "time_pct": 65}, date(2026, 11, 28))["warning"]
    assert "warning" not in suivi.situation({**full, "start": "2026-07-21", "time_pct": 65}, date(2026, 11, 28))


def test_dg_indicators_are_defined_and_come_from_the_portfolio():
    from afi.agent import pilotage
    from afi.agent.chat import checked_facts
    sessions = make_sessionmaker("sqlite://")
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Exemple", dates=[DateRef(kind="opening", value=date(2026, 8, 10), confirmed=True)]))
        session.commit()
        result = pilotage.portfolio_kpis(session=session, today=date(2026, 11, 28))
    total = next(row for row in result["indicators"] if row["id"] == "total")
    assert total["value"] == 1 and total["definition"] and all(row["definition"] for row in result["indicators"])
    assert "Dossiers suivis : 1" in checked_facts([{"name": "portfolio_kpis", "result": result}], {})


def test_dg_synthesis_offers_the_word_draft_and_the_ranking(monkeypatch):
    import importlib.machinery
    import sys
    import types
    module = types.ModuleType("afi.dg"); module.__spec__ = importlib.machinery.ModuleSpec("afi.dg", None)
    module.critical = lambda views: [{"ref": view["ref"], "score": 30, "next_action": "Prorogation", "owner": "chargé",
        "reasons": [{"kind": "j120_45", "detail": "Demander la prorogation", "echeance": "2026-10-25", "days": -34}]} for view in views]
    module.synthese = lambda ranked, today: {"kpis": {"value": "1 dossier"}, "recommandations": {"value": "Prorogation"}}
    monkeypatch.setitem(sys.modules, "afi.dg", module)
    sessions = make_sessionmaker("sqlite://")
    fake = FakeModelClient([detect("Synthèse DG"), {"in_scope": True, "calls": [{"name": "dg_synthesis", "arguments": {}}]},
                            {"text": "Synthèse préparée.", "blocks": []}])
    with sessions() as session:
        session.add(Dossier(ref="AO EXEMPLE/2026", objet="Exemple")); session.commit()
        turn = reply(None, "Synthèse DG", session=session, client=fake, today=date(2026, 11, 28))
    assert turn["handled_by"] == "direction_generale"
    assert {"type": "download", "content": {"label": "Synthèse pour la Direction Générale (Word, projet à valider)",
                                            "href": "/api/dg/synthese?format=docx"}} in turn["blocks"]
    assert "1. AO EXEMPLE/2026 — score 30 : Demander la prorogation, échéance 25/10/2026" in turn["text"]


def test_indicator_lines_keep_their_definitions_intact():
    from afi.agent.chat import checked_facts
    result = {"today": "2026-11-28", "indicators": [
        {"label": "Attribués", "value": 2, "definition": "Dossiers approuvés, hors infructueux"},
        {"label": "Montant suivi (TND)", "value": 4223500.0, "definition": "Somme des montants des lots, attribués ou estimés"}]}
    text = checked_facts([{"name": "portfolio_kpis", "result": result}], {})
    assert "Dossiers approuvés, hors infructueux" in text and "4\u202f223\u202f500 —" in text and "500.0" not in text


def test_ce_paragraphe_means_the_letter_and_paragraph_on_screen():
    from afi import store
    from afi.agent import draft, edit
    plain = next(f"§{i}" for i, p in enumerate(edit.modele_paragraphs("prorogation"), 1) if "{{" not in p)
    sessions = make_sessionmaker("sqlite://")
    message = "Raccourcis ce paragraphe."
    fake = FakeModelClient([
        detect(message), {"in_scope": True, "calls": [{"name": "edit_draft", "arguments": {"instruction": "plus court"}}]},
        {"text": "Plus court."},
        {"text": "Voici une proposition, à accepter ou refuser.", "blocks": []},
    ])
    with sessions() as session:
        dossier = Dossier(ref="EXEMPLE", objet="Exemple")
        session.add(dossier)
        session.flush()
        view = store.dossier_view(dossier, date(2026, 11, 28))
        on_screen = draft.save(session, dossier.id, draft.draft("prorogation", view, today=date(2026, 11, 28)), "t")
        draft.save(session, dossier.id, draft.draft("prorogation", view, today=date(2026, 11, 28)), "t")  # newer, not on screen
        session.commit()
        turn = reply(None, message, "EXEMPLE", session=session, client=fake, today=date(2026, 11, 28),
                     reading={"draft_id": on_screen.id, "target": plain, "title": "Lettre"})
        result = turn["tool_calls"][0]["result"]
        assert result["draft_id"] == on_screen.id and result["target"] == plain and result["proposed"] == "Plus court."


def test_tables_are_shown_in_the_user_language_with_their_figures_kept():
    fake = FakeModelClient([{"texts": ["| Procedure | Threshold |\n|---|---|\n| Simplified | ⟦AFI_0⟧ TND |"]}])
    blocks = language.render_blocks([{"type": "table", "content": "| Procédure | Seuil |\n|---|---|\n| Simplifiée | 200000 TND |"}],
                                    "en", "latin", client=fake)
    assert blocks[0]["content"].startswith("| Procedure") and "200000 TND" in blocks[0]["content"]
    kept = language.render_blocks([{"type": "table", "content": "| Seuil | 200000 |"}], "en", "latin",
                                  client=FakeModelClient([{"texts": ["| Threshold | 999 |"]}]))
    assert kept[0]["content"] == "| Seuil | 200000 |"  # a translation that changes a figure is dropped


def test_amine_is_named_in_the_registry_and_the_api():
    from fastapi.testclient import TestClient
    from afi.api import create_app
    from afi.agent.assistants import REGISTRY
    assert REGISTRY["marches"].persona["name_ar"] == "أمين" and REGISTRY["recrutement"].persona is None
    rows = {row["id"]: row for row in TestClient(create_app("sqlite://")).get("/api/assistants").json()}
    assert rows["marches"]["persona"]["name_fr"] == "Amine" and rows["passation"]["persona"]["name_fr"] == "Amine"
    assert rows["passation"]["persona"]["greeting_fr"].startswith("Bonjour, je suis Amine")
