"""Routed dictation, ported from Project 1 (afi-dalila `dalila/voice`, measured in its docs/evaluations/stt.md).

Language first, then the engine that fits: LinTO (Linagora, Kaldi, Apache-2.0) for Tunisian derja and derja mixed with French;
Whisper in Arabic for Modern Standard Arabic; Whisper for French, English, German, Turkish. On real Tunisian speakers this took
French from 77 % to 16 % word errors (GPU turbo) and English from 90 % to 19 %, where one Whisper pass heard derja everywhere.
`calibrate` turns a few known sentences read by one speaker into per-session thresholds (Project 1's « Ma voix »).

Env: AFI_STT_MODEL (Whisper name or local path), AFI_STT_LINTO_MODEL (default models/linto-asr-ar-tn), AFI_STT_DEVICE (cpu|cuda),
AFI_STT_THREADS. Needs faster-whisper and vosk (the `voice` extra); a missing piece raises VoiceUnavailable.
"""
from __future__ import annotations

import hashlib
import io
import os
import re
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

DIALECTS = {"tn", "dz", "ly"}  # Tunisian, Algerian, Libyan Arabic
ARABIC_FAMILY = DIALECTS | {"ar"}


class VoiceUnavailable(RuntimeError):
    """A speech engine or model is missing or failed: the caller answers in text."""


@dataclass
class Transcript:
    texte: str
    lang: str
    modele: str
    duree_audio_s: float | None = None


STT_LANGS = ("ar", "fr", "en", "de", "tr")  # what Whisper may pick; anything else heard is most likely derja
AR_MIN = 0.05          # Arabic at least this likely: derja (Whisper often hears derja mixed with French as French)
ARABIC_SHARE = 0.3     # French or English heard: derja if LinTO writes at least this share of its words in Arabic letters
SURE = 0.99            # French or English this certain is taken as is (derja mixed with French never went above 0.988 on the test clips)
LINTO_SURE = 0.95      # Arabic heard: LinTO's mean word confidence this high is derja (MSA clips: at most 0.926)
LATIN_SURE = 0.8       # a Latin language at least this likely, and Whisper's own words confident, is that language (real Tunisian speakers:
LATIN_LP = -0.7        # French 0.94-0.99 at -0.2..-0.5; derja mixed with French at -0.84..-1.0; docs/evaluations/stt.md « Real voices »)
MSA_LP = -0.42         # otherwise Whisper small in Arabic this sure of its words (mean token log-prob) is MSA (FLEURS ar: all ≥ -0.413)
_ARABIC_WORD = re.compile("[\u0600-\u06ff]")
LATIN = ("fr", "en", "de", "tr")
LATIN_TRY = 0.03       # Arabic heard but neither Arabic engine sure: a Latin language at least this likely is tried too (QA 29/11: a
                       # Tunisian's plain French heard as Arabic 0.80 and 0.93, written by LinTO in Arabic letters)
DEFAULTS = {"latin_sure": LATIN_SURE, "latin_lp": LATIN_LP, "msa_lp": MSA_LP, "linto_sure": LINTO_SURE}


def calibrate(samples: list[dict]) -> dict:
    """Session thresholds from a few known sentences read by this speaker: {lang, p (language probabilities), lp (Whisper's mean
    log-prob in the Latin language it heard), linto_conf, war_lp (Whisper in Arabic)}. Only what the samples justify is moved:
    the Latin bar just under this speaker's own French or English, never so low that their derja would pass; the MSA bar only when
    a derja sample shows the two apart. Bounded, so a bad recording never opens the routing wide."""
    cal: dict = {}
    latin = [x for x in samples if x["lang"] in LATIN]
    derja = [x for x in samples if x["lang"] == "tn"]
    msa = [x for x in samples if x["lang"] == "ar"]
    if latin:
        sure = max(0.5, min(LATIN_SURE, min(x["p"].get(x["lang"], 0.0) for x in latin) - 0.05))
        own_lp = min(x["lp"] for x in latin)
        lp = max(-1.2, min(LATIN_LP, own_lp - 0.1))
        for d in derja:  # this speaker's derja must not pass as French or English
            heard = max((v for k, v in d["p"].items() if k in LATIN), default=0.0)
            if heard >= sure and d["lp"] >= lp:
                lp = d["lp"] + 0.05
        if lp <= own_lp:  # still separable: keep it; otherwise the defaults stay
            cal["latin_sure"], cal["latin_lp"] = round(sure, 3), round(lp, 3)
    if msa and derja:
        m, d = min(x["war_lp"] for x in msa), max(x["war_lp"] for x in derja)
        if m > d:
            cal["msa_lp"] = round((m + d) / 2, 3)
    return cal


def _preload_cuda_dlls() -> None:
    """Windows: the pip wheels nvidia-cublas-cu12 / nvidia-cudnn-cu12 are not on the DLL search path; load them by full path."""
    if os.name != "nt":
        return
    import ctypes
    import glob
    import site
    for dll in ("cublasLt64_12", "cublas64_12", "cudnn64_9"):
        for p in glob.glob(os.path.join(site.getsitepackages()[-1], "nvidia", "*", "bin", dll + ".dll")):
            ctypes.WinDLL(p)


def decode_16k(audio: bytes) -> bytes:
    """Any recording (webm/opus from the browser, wav…) to 16 kHz mono 16-bit PCM, in memory."""
    import av

    c = av.open(io.BytesIO(audio))
    rs = av.AudioResampler(format="s16", layout="mono", rate=16000)
    out = b"".join(bytes(f.planes[0])[: f.samples * 2] for fr in c.decode(audio=0) for f in rs.resample(fr))
    return out + b"".join(bytes(f.planes[0])[: f.samples * 2] for f in rs.resample(None))


class RoutedSTT:
    """Language first, then the engine that fits (measured on held-out LinTO Tunisian test clips: word error 26 % against
    52 % for Whisper small + the derja Whisper, at 0.6 s instead of 3.7 s). LinTO (Linagora, Kaldi, Apache-2.0) for derja and
    derja mixed with French or English; Whisper in Arabic for Modern Standard Arabic (LinTO, a derja model, made 74 % word
    errors on it, Whisper small 25 %); Whisper for French, English, German, Turkish. MSA and derja both sound Arabic to the
    detection: LinTO sure of its words means derja, else Whisper sure of its Arabic words means MSA (docs/evaluations/stt.md).
    The four steps are injected, so the routing is tested without models."""

    def __init__(self, detect=None, linto=None, whisper=None, decode=None, whisper_ar=None, whisper_lp=None):
        self.detect = detect or self._detect
        self.linto = linto or self._linto
        self.whisper = whisper or self._whisper
        self.whisper_ar = whisper_ar or self._whisper_ar
        self.whisper_lp = whisper_lp or self._whisper_ar  # (text, mean log-prob) in a given language
        self.decode = decode or decode_16k
        self._w = self._v = None
        self._last = threading.local()  # per request thread: the last clip and its speech

    # real engines, loaded on first use
    def _whisper_model(self):
        if self._w is None:
            try:
                from faster_whisper import WhisperModel
            except ImportError as e:
                raise VoiceUnavailable("faster-whisper is not installed (uv sync --extra voice)") from e
            memo: dict = {}
            lock = threading.Lock()

            class SharedEncoder(WhisperModel):
                """Detection and the transcriptions after it encode the same 30 s window: later passes reuse the encoder
                output and only decode (the encoder is ~1.5 s of a ~2.5 s pass on CPU; docs/evaluations/stt.md). Keyed by the
                window's content, so any thread may reuse it; the last 4 windows are kept (~5 MB each)."""

                def encode(self, features):
                    import numpy as np

                    key = hashlib.blake2b(np.ascontiguousarray(features).tobytes(), digest_size=16).digest()
                    with lock:
                        if key in memo:
                            return memo[key]
                    enc = super().encode(features)
                    with lock:
                        memo[key] = enc
                        while len(memo) > 4:
                            memo.pop(next(iter(memo)))
                    return enc

            threads = int(os.environ.get("AFI_STT_THREADS", 0)) or max(4, (os.cpu_count() or 8) // 2)
            device = os.environ.get("AFI_STT_DEVICE", "cpu")  # the demo laptop's GPU runs large-v3-turbo fast; AFI's server is CPU only
            if device == "cuda":
                _preload_cuda_dlls()
            self._w = SharedEncoder(os.environ.get("AFI_STT_MODEL", "small"), device=device, compute_type="int8" if device == "cpu" else "float16",
                                    cpu_threads=threads)
        return self._w

    @staticmethod
    def _f32(pcm: bytes):
        import numpy as np

        return np.frombuffer(pcm, np.int16).astype(np.float32) / 32768

    def _speech(self, pcm: bytes):
        """The clip with silences cut (Silero VAD), once per clip: detection and transcription hear the same audio."""
        if getattr(self._last, "pcm", None) is not pcm:
            import numpy as np
            from faster_whisper.vad import collect_chunks, get_speech_timestamps

            audio = self._f32(pcm)
            speech = np.concatenate(collect_chunks(audio, get_speech_timestamps(audio))[0]) if len(audio) else audio
            self._last.pcm, self._last.speech = pcm, speech if len(speech) else audio
        return self._last.speech

    def _detect(self, pcm: bytes) -> dict:
        """Language probabilities from the first 30 s window, encoded exactly as the transcription will encode it."""
        from faster_whisper.audio import pad_or_trim

        m = self._whisper_model()
        f = m.feature_extractor(self._speech(pcm))
        window = pad_or_trim(f[:, : max(1, min(m.feature_extractor.nb_max_frames, f.shape[-1] - 1))])
        d = {tok[2:-2]: p for tok, p in m.model.detect_language(m.encode(window))[0]}
        return {k: d.get(k, 0.0) for k in STT_LANGS}

    def _whisper(self, pcm: bytes, lang: str) -> str:
        return self._whisper_ar(pcm, lang)[0]

    def _whisper_ar(self, pcm: bytes, lang: str = "ar") -> tuple[str, float]:
        """Text and mean token log-probability (-9 when nothing is heard), as `bench_conf.py` measures it."""
        segs = list(self._whisper_model().transcribe(self._speech(pcm), language=lang, beam_size=1, vad_filter=False)[0])
        n = sum(len(x.tokens) for x in segs)
        lp = sum(x.avg_logprob * len(x.tokens) for x in segs) / n if n else -9.0
        return " ".join(x.text.strip() for x in segs).strip(), lp

    def _linto(self, pcm: bytes) -> tuple[str, float]:
        """Text and mean word confidence (0 when no word), as `bench_conf.py` measures it."""
        if self._v is None:
            path = os.environ.get("AFI_STT_LINTO_MODEL", "models/linto-asr-ar-tn")
            try:
                from vosk import Model, SetLogLevel
            except ImportError as e:
                raise VoiceUnavailable("vosk is not installed (uv sync --extra voice)") from e
            if not Path(path).exists():
                raise VoiceUnavailable(f"no LinTO model at {path} (see HANDOFF.md « Dictée »)")
            SetLogLevel(-1)
            self._v = Model(path)
        import json as _json

        from vosk import KaldiRecognizer

        rec = KaldiRecognizer(self._v, 16000)
        rec.SetWords(True)
        rec.AcceptWaveform(pcm)
        out = _json.loads(rec.FinalResult())
        words = out.get("result", [])
        return out.get("text", ""), (sum(w["conf"] for w in words) / len(words) if words else 0.0)

    def features(self, audio: bytes, lang: str) -> dict:
        """How the engines hear one known sentence of this speaker (voice calibration): language probabilities, Whisper's text and
        confidence in the Latin language it heard (or the stated one), LinTO's confidence, Whisper's confidence in Arabic."""
        pcm = self.decode(audio)
        p = self.detect(pcm)
        latin = lang if lang in LATIN else max(LATIN, key=lambda k: p.get(k, 0.0))
        text, lp = self.whisper_lp(pcm, latin)
        ltext, lconf = self.linto(pcm)
        atext, alp = self.whisper_ar(pcm)
        heard = text if lang in LATIN else (atext if lang == "ar" else ltext)
        return {"lang": lang, "p": {k: round(v, 3) for k, v in p.items()}, "lp": round(lp, 3), "linto_conf": round(lconf, 3),
                "war_lp": round(alp, 3), "texte": heard}

    def transcribe(self, audio: bytes, lang_hint: str | None = None, cal: dict | None = None) -> Transcript:
        try:
            return self.transcribe_pcm(self.decode(audio), lang_hint, cal)
        except VoiceUnavailable:
            raise
        except Exception as e:
            raise VoiceUnavailable(f"stt failed: {type(e).__name__}") from e

    def transcribe_pcm(self, pcm: bytes, lang_hint: str | None = None, cal: dict | None = None) -> Transcript:
        """The routing itself, on 16 kHz mono PCM (the evaluation scripts call it directly). `cal`: this speaker's thresholds."""
        t = {**DEFAULTS, **(cal or {})}
        try:
            p = self.detect(pcm)
            best = max(p, key=p.get)
            hint_ar = lang_hint in ARABIC_FAMILY and not (best in ("de", "tr") and p[best] >= 0.5)
            if hint_ar and lang_hint in DIALECTS:
                return Transcript(self.linto(pcm)[0], "tn", "linto (interface en dialecte)")
            if hint_ar or p.get("ar", 0) >= AR_MIN or p[best] < 0.1:
                return self._arabic(pcm, p.get("ar", 0), t, p)
            if best in ("de", "tr") or p[best] >= SURE:
                return Transcript(self.whisper(pcm, best), best, f"whisper ({best} {p[best]:.2f})")
            if p[best] >= t["latin_sure"]:  # a Tunisian speaking French or English: Whisper fairly sure, and sure of its own words
                text, lp = self.whisper_lp(pcm, best)
                if lp >= t["latin_lp"]:
                    return Transcript(text, best, f"whisper ({best} {p[best]:.2f}, {lp:.2f})")
            derja = self.linto(pcm)[0]  # French or English heard: derja mixed with them, or the language itself?
            words = derja.split()
            if words and sum(1 for w in words if _ARABIC_WORD.search(w)) / len(words) >= ARABIC_SHARE:
                return Transcript(derja, "tn", f"linto (derja mêlé de {best})")
            return Transcript(self.whisper(pcm, best), best, f"whisper ({best} {p[best]:.2f})")
        except VoiceUnavailable:
            raise
        except Exception as e:
            raise VoiceUnavailable(f"stt failed: {type(e).__name__}") from e

    def _arabic(self, pcm: bytes, p_ar: float, t: dict | None = None, p: dict | None = None) -> Transcript:
        """Derja or MSA. LinTO sure of its words: derja (Whisper's pass is not waited for). Else Whisper small in Arabic sure
        of its words: MSA. Neither sure, and a Latin language somewhat likely: Whisper in that language, if it is sure of its words
        (the bar that tells a Tunisian's French from derja mixed with French) and surer than in Arabic. Otherwise derja, LinTO's text."""
        # Alongside LinTO when a slot is free (the MSA clip waits for the longer of the two, not the sum); otherwise in turn, and only
        # if needed: background passes are bounded, so many dictations at once never pile up unread Whisper work.
        msa_pass = _PASSES.submit(self._bounded_ar, pcm) if _SLOTS.acquire(blocking=False) else None
        t = t or DEFAULTS
        derja, conf = self.linto(pcm)
        if conf >= t["linto_sure"]:
            if msa_pass is not None and msa_pass.cancel():  # not started: never runs, so its slot is freed here
                _SLOTS.release()  # already running: it finishes once and frees its own slot, still within the bound
            return Transcript(derja, "tn", f"linto (arabe {p_ar:.2f}, sûr {conf:.2f})")
        msa, lp = msa_pass.result() if msa_pass is not None else self.whisper_ar(pcm)
        if lp >= t["msa_lp"]:
            return Transcript(msa, "ar", f"whisper ar (arabe standard, {lp:.2f})")
        latin = max(LATIN, key=lambda k: (p or {}).get(k, 0.0))
        if (p or {}).get(latin, 0.0) >= LATIN_TRY:
            text, llp = self.whisper_lp(pcm, latin)
            if text and llp >= t["latin_lp"] and llp > lp:
                return Transcript(text, latin, f"whisper ({latin} {p[latin]:.2f}, {llp:.2f}; entendu arabe {p_ar:.2f}, linto {conf:.2f})")
        return Transcript(derja, "tn", f"linto (arabe {p_ar:.2f}, {conf:.2f} / {lp:.2f})")

    def _bounded_ar(self, pcm: bytes):
        try:
            return self.whisper_ar(pcm)
        finally:
            _SLOTS.release()


_PASSES = ThreadPoolExecutor(max_workers=2, thread_name_prefix="stt-ar")
_SLOTS = threading.BoundedSemaphore(2)  # at most 2 Arabic passes in the background, running or queued
