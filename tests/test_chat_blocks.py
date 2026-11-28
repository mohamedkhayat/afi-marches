"""Blocks of an assistant answer: steps shown as lines, and translated with the text (fake model, no GPU)."""
from afi.agent import chat, language


def test_a_step_written_as_an_object_becomes_a_line():
    blocks = chat.plain_items([{"type": "steps", "content": [{"label": "Publication de l'avis", "date": "2026-11-28"}, "Ouverture"]},
                               {"type": "sources", "content": [{"name": "prepare"}]}])
    assert blocks[0]["content"] == ["Publication de l'avis · 28/11/2026", "Ouverture"]
    assert blocks[1]["content"] == [{"name": "prepare"}]  # sources stay as data


def test_blocks_follow_the_answer_language(monkeypatch):
    seen = {}
    def fake(client, prompt, payload):
        seen.update(payload)
        return {"texts": [t.replace("Procédure simplifiée", "Simplified procedure").replace("Décider", "Decide")
                          for t in payload["texts"]]}
    monkeypatch.setattr(language, "request_json", fake)
    blocks = [{"type": "table", "content": "| Procédure | Montant |\n| Procédure simplifiée | 150 000 |"},
              {"type": "actions", "content": ["Décider la procédure", {"x": 1}]},
              {"type": "sources", "content": "Procédure simplifiée"}]
    out = language.render_blocks(blocks, "en", "latin", client=object())
    assert "Simplified procedure" in out[0]["content"] and "150 000" in out[0]["content"]
    assert "150 000" not in " ".join(seen["texts"])  # figures travel masked
    assert out[1]["content"][0] == "Decide la procédure" and out[2]["content"] == "Procédure simplifiée"


def test_a_translation_that_changes_a_figure_keeps_the_french(monkeypatch):
    monkeypatch.setattr(language, "request_json", lambda c, p, payload: {"texts": ["Amount 200 000"]})
    blocks = [{"type": "steps", "content": ["Montant ⟦x⟧ 150 000"]}]
    assert language.render_blocks(blocks, "en", "latin", client=object())[0]["content"] == ["Montant ⟦x⟧ 150 000"]


def test_wrapped_objects_seen_on_gemma_become_text():
    """Shapes gemma4-31b returned on 28/11: {"procedure": "..."}, {"pieces": [...]}, {"steps": [{label, date}]}."""
    blocks = chat.plain_items([
        {"type": "text", "content": {"procedure": "Appel d'offres\nCommission : commission d'ouverture"}},
        {"type": "steps", "content": {"steps": [{"label": "Publication", "date": "2026-11-28"}]}},
        {"type": "actions", "content": {"pieces": ["CCAG (art. 29)", "Offre (art. 30)"]}},
        {"type": "table", "content": "| Date | Étape |\n| 2026-11-28 | Publication |"}])
    assert blocks[0] == {"type": "steps", "content": ["Appel d'offres", "Commission : commission d'ouverture"]}
    assert blocks[1]["content"] == ["Publication · 28/11/2026"]
    assert blocks[2]["content"] == ["CCAG (art. 29)", "Offre (art. 30)"]
    assert "28/11/2026" in blocks[3]["content"]
    assert "{" not in str([b["content"] for b in blocks])


def test_a_delay_the_decree_writes_in_words_may_be_shown_as_digits():
    found = chat.grounding("dans un délai maximum de huit jours ; porté à quarante cinq (45) jours")
    assert {"8", "45"} <= found and "1" not in found  # « un délai » grants no figure
