"""CPU dictation using a locally installed faster-whisper model."""
from functools import lru_cache
import base64
import os
from pathlib import Path
import tempfile

VOCABULARY = "AFI, marchés publics, prorogation, cautionnement définitif, PV d'ouverture, CAO, TUNEPS, décompte"


@lru_cache(maxsize=1)
def speech_model(path):
    from faster_whisper import WhisperModel
    return WhisperModel(path, device="cpu", compute_type="int8", local_files_only=True)


def transcribe(content, suffix=".webm", cal=None):
    model_path = os.getenv("AFI_STT_MODEL")
    if not model_path:
        return {"status": "unavailable", "message": "Modèle vocal local à configurer."}
    if not content or len(content) > 10 * 1024 * 1024:
        raise ValueError("Enregistrement vide ou supérieur à 10 Mo")
    if suffix not in {".webm", ".wav", ".mp3", ".m4a", ".ogg"}:
        raise ValueError("Format audio inconnu")
    if os.getenv("AFI_REMOTE_SSH"):
        from .remote import cpu_request
        result = cpu_request({"task": "transcribe", "model_path": model_path, "suffix": suffix,
                              "vocabulary": VOCABULARY, "content": base64.b64encode(content).decode("ascii")})
        if result.get("status") != "ok":
            result["message"] = "Transcription locale indisponible."
        return result
    if os.getenv("AFI_STT_ROUTED", "1") != "0":  # Project 1's routed dictation: derja to LinTO, MSA and Latin languages to Whisper
        return transcribe_routed(content, cal)
    try:
        with tempfile.TemporaryDirectory() as directory:
            audio = Path(directory) / ("audio" + suffix)
            audio.write_bytes(content)
            segments, info = speech_model(model_path).transcribe(str(audio), initial_prompt=VOCABULARY)
            return {"status": "ok", "text": " ".join(segment.text for segment in segments).strip(), "lang": info.language}
    except (ImportError, OSError, ValueError):
        return {"status": "unavailable", "message": "Transcription locale indisponible."}


@lru_cache(maxsize=1)
def routed_model():
    from .stt_routed import RoutedSTT
    return RoutedSTT()


def transcribe_routed(content, cal=None):
    """Language first, then the engine that fits (afi/agent/stt_routed.py). `cal`: one speaker's thresholds from `calibrate`."""
    from .stt_routed import VoiceUnavailable
    try:
        t = routed_model().transcribe(content, None, cal)
        return {"status": "ok", "text": t.texte, "lang": t.lang, "engine": t.modele}
    except VoiceUnavailable:
        return {"status": "unavailable", "message": "Transcription locale indisponible."}
