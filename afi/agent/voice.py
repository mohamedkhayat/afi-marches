"""Amine's voice (SPEC module 26, stories 154–158): answers read aloud with a male voice, on CPU, nothing leaves the machine.

Text is first made speakable (procurement abbreviations spelled out, Markdown and tables removed), then spoken by:
- Piper on the server when it is installed and the voice files are in AFI_PIPER_DIR (the persona's voices: fr_FR-upmc-medium
  speaker pierre, ar_JO-clartts-medium, en_US-joe-medium), the setup Project 1's dalila/voice uses;
- otherwise the browser's own local speech engine (the panel picks a male voice when the system has one).
Dictation is stt.py (faster-whisper). Derja and arabizi are read in Modern Standard Arabic, and the panel says so."""
from importlib.util import find_spec
import io
import json
import os
from pathlib import Path
import re
import wave

from .assistants import AMINE

# Procurement terms a speech engine reads badly (story 156); applied to whole words only.
TERMS_FR = [
    (r"\bart\.\s*", "article "), (r"\bAO\s+(\d+)/(\d{4})\b", r"appel d'offres \1 de \2"), (r"\bM\s+(\d+)/(\d{4})\b", r"marché \1 de \2"),
    (r"\bJ\s?(\d+)\s?[−-]\s?(\d+)\b", r"J \1 moins \2"), (r"\bJ(\d+)\b", r"J \1"), (r"\bPV\b", "procès-verbal"), (r"\bTTC\b", "toutes taxes comprises"),
    (r"\bHT\b", "hors taxes"), (r"\bmDT\b", "mille dinars"), (r"\bMDT\b", "millions de dinars"), (r"\bDT\b", "dinars"),
    (r"\bTUNEPS\b", "Tunepse"), (r"\bCCAP\b", "cahier des clauses administratives particulières"),
    (r"\bCCAG\b", "cahier des clauses administratives générales"), (r"\bCCTP\b", "cahier des clauses techniques particulières"),
    (r"\bDG\b", "Direction Générale"), (r"\bPDG\b", "Président-Directeur Général"), (r"\bCA\b", "conseil d'administration"),
    (r"(\d)\s?%", r"\1 pour cent"), (r"\bn°\s*", "numéro "), (r"→", ", puis "), (r"≥", "au moins "), (r"≤", "au plus "),
]
TERMS_AR = [(r"(\d)\s?%", r"\1 بالمائة"), (r"\bTUNEPS\b", "تونيبس"), (r"\bJ(\d+)\b", r"اليوم \1")]
LANGS = {"fr": "fr-FR", "ar": "ar", "en": "en-US"}
VOICES = AMINE["voices"]  # set in the registry (story 158), never in code paths


def spoken_language(lang):
    """The answer's language (Turn.lang: fr, ar, en, tn) → the voice that reads it; derja is read in standard Arabic."""
    lang = str(lang or "fr").lower()
    return "ar" if lang.startswith(("ar", "tn")) else "en" if lang.startswith("en") else "fr"


def speakable(text, lang="fr"):
    """The text as it should be heard: no Markdown, no table pipes, abbreviations spelled out (stories 156–157)."""
    asked, lang = str(lang or "fr").lower(), spoken_language(lang)
    lines = []
    for line in str(text or "").splitlines():
        line = line.strip()
        if not line or re.fullmatch(r"[|:\-\s]+", line):
            continue
        if line.startswith("|"):
            line = ", ".join(cell.strip() for cell in line.strip("|").split("|") if cell.strip())
        line = re.sub(r"^(#+|[-*•]|\d+[.)])\s+", "", line)
        lines.append(line.replace("**", "").replace("`", ""))
    spoken = ". ".join(line.rstrip(".") for line in lines)
    for pattern, replacement in (TERMS_AR if lang == "ar" else TERMS_FR):
        spoken = re.sub(pattern, replacement, spoken)
    spoken = re.sub(r"\s+", " ", spoken).strip()
    note = "Lu en arabe standard." if asked.startswith("tn") else None  # no Tunisian voice exists (story 156)
    return {"text": spoken, "lang": LANGS.get(lang, "fr-FR"), "voice": VOICES.get(lang),
            "note": note}


def voice_file(lang):
    folder = os.getenv("AFI_PIPER_DIR")
    if not folder:
        return None
    name = (VOICES.get(lang) or VOICES["fr"]).split(":")[0]
    path = Path(folder) / f"{name}.onnx"
    return path if path.exists() else None


def status():
    """Whether the server can speak (Piper and the voice files present); otherwise the panel uses the browser's voice."""
    server = find_spec("piper") is not None and voice_file("fr") is not None
    return {"server": server, "engine": "piper" if server else "navigateur", "voices": VOICES,
            "stt": "faster-whisper (CPU)", "note": None if server else "Piper n'est pas installé sur ce serveur : voix locale du navigateur."}


def synthesize(text, lang="fr"):
    """WAV bytes from Piper, with the persona's male voice; RuntimeError when Piper or the voice is missing."""
    lang = spoken_language(lang)
    path = voice_file(lang)
    if find_spec("piper") is None or path is None:
        raise RuntimeError("Voix du serveur indisponible")
    from piper import PiperVoice
    voice = PiperVoice.load(str(path))
    speaker = (VOICES.get(lang) or "").partition(":")[2]
    config = json.loads(Path(str(path) + ".json").read_text(encoding="utf-8")) if Path(str(path) + ".json").exists() else {}
    speaker_id = (config.get("speaker_id_map") or {}).get(speaker) if speaker else None
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as output:
        spoken = speakable(text, lang)["text"]
        if hasattr(voice, "synthesize_wav"):  # piper 1.3 API
            from piper import SynthesisConfig
            voice.synthesize_wav(spoken, output, syn_config=SynthesisConfig(speaker_id=speaker_id))
        else:  # piper-tts 1.2 API
            voice.synthesize(spoken, output, speaker_id=speaker_id)
    return buffer.getvalue()
