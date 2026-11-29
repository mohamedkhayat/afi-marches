"""Amine's voice (SPEC module 26): speakable text, the configured voices, and the fallback when Piper is not installed."""
from datetime import date

from fastapi.testclient import TestClient

from afi.agent import voice
from afi.agent.assistants import AMINE
from afi.api import create_app


def test_procurement_terms_are_spelled_out_and_markdown_is_not_read():
    spoken = voice.speakable("**AO 11/2026** : J120 − 45 passé, art. 54.\n| Règle | Échéance |\n|---|---|\n| J120 | 09/12/2026 |\n- 40 % réalisé, 150 mDT TTC")
    text = spoken["text"]
    assert "appel d'offres 11 de 2026" in text and "J 120 moins 45" in text and "article 54" in text
    assert "40 pour cent" in text and "mille dinars toutes taxes comprises" in text and "09/12/2026" in text
    assert "**" not in text and "|" not in text and "---" not in text
    assert spoken["lang"] == "fr-FR" and spoken["voice"] == "fr_FR-upmc-medium:pierre" and spoken["note"] is None


def test_derja_is_read_in_standard_arabic_and_says_so():
    spoken = voice.speakable("الصفقة متأخرة بـ 25 %", "tn")
    assert spoken["lang"] == "ar" and spoken["note"] == "Lu en arabe standard." and "25 بالمائة" in spoken["text"]
    assert voice.speakable("Hello", "en")["voice"] == "en_US-joe-medium"


def test_voices_come_from_the_registry():
    assert voice.VOICES is AMINE["voices"]


def test_without_piper_the_server_says_so_and_the_panel_uses_the_browser_voice(tmp_path, monkeypatch):
    monkeypatch.delenv("AFI_PIPER_DIR", raising=False)
    app = create_app("sqlite:///" + (tmp_path / "t.db").as_posix(), today=date(2026, 11, 28))
    with TestClient(app) as c:
        status = c.get("/api/agent/voice").json()
        assert status["server"] is False and status["engine"] == "navigateur"
        assert c.post("/api/agent/speak", json={"text": "Bonjour"}).status_code == 503  # the text answer stays complete
        assert c.post("/api/agent/speakable", json={"text": "art. 54", "lang": "fr"}).json()["text"] == "article 54"
