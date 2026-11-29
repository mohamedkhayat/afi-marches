"""Protect figures while the main model detects or renders language and script."""
import re
from collections import Counter

from .client import default_client, request_json

FIGURE = re.compile(r"(?<!\w)\d+(?:[.,/\-]\d+)*(?:\s*[%‰])?(?!\w)")
PROTECTED = re.compile(r"\b(?:AO|M|C)[-\s]*\d{1,3}/\d{4}\b|\d{4}-\d+/art\d+(?:@[\d-]+)?|(?<!\w)\d+(?:[.,/\-]\d+)*(?:\s*[%‰])?(?!\w)")


DAY_FIRST = re.compile(r"(?<!\d)(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?!\d)")
MONTHS = {name: number for number, names in enumerate([
    ("janvier", "january", "jan"), ("février", "fevrier", "february", "feb"), ("mars", "march", "mar"),
    ("avril", "april", "apr"), ("mai", "may"), ("juin", "june", "jun"), ("juillet", "july", "jul"),
    ("août", "aout", "august", "aug"), ("septembre", "september", "sep", "sept"), ("octobre", "october", "oct"),
    ("novembre", "november", "nov"), ("décembre", "decembre", "december", "dec")], 1) for name in names}
WORDED = re.compile(r"(?<!\d)(\d{1,2})(?:er)?\s+(" + "|".join(sorted(MONTHS, key=len, reverse=True)) + r")\.?\s+(\d{4})(?!\d)",
                    re.IGNORECASE)


def figures(text):
    prose = re.sub(r"(?m)^\s*\d+[.)]\s+", "", text)
    # 12/01/2027, 12-01-2027, 12.01.2027 and 2027-01-12 are one date: compare them in ISO form.
    prose = DAY_FIRST.sub(lambda m: f"{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}", prose)
    prose = WORDED.sub(lambda m: f"{m[3]}-{MONTHS[m[2].lower()]:02d}-{int(m[1]):02d}", prose)  # « 11 juin 2027 »
    # 150 000, 150.000 and 150000 are the same figure: thousands separators are typography, not a new value.
    prose = re.sub(r"(?<=\d)[ .  ](?=\d{3}(?!\d))", "", prose)
    prose = re.sub(r"(?<=\d),(?=\d{3}(?![\d,]))", "", prose)
    return {canonical(token) for token in FIGURE.findall(prose)}


def canonical(token):
    """« 60 % », « 60% » and « 60,0 % » are one value; so are 60.0 and 60, and 85,33 and 85.33."""
    token = re.sub(r"\s+", "", token)
    token = re.sub(r"^(\d+),(\d+)(?=[%\u2030]?$)", r"\1.\2", token)  # French decimal comma
    return re.sub(r"^(\d+)[.,]0+(?=[%‰]?$)", r"\1", token)


def mask(text):
    values = []
    def replace(match):
        values.append(match.group())
        return f"⟦AFI_{len(values) - 1}⟧"
    return PROTECTED.sub(replace, text), values


def restore(text, values):
    for index, value in enumerate(values):
        marker = f"⟦AFI_{index}⟧"
        if text.count(marker) != 1:
            raise ValueError("La traduction a modifié une valeur protégée")
        text = text.replace(marker, value)
    if "⟦AFI_" in text:
        raise ValueError("La traduction contient une valeur inconnue")
    if Counter(FIGURE.findall(text)) != Counter(FIGURE.findall(" ".join(values))):
        raise ValueError("La traduction a ajouté ou supprimé une valeur")
    return text


def understand(text, *, client=None):
    protected, values = mask(text)
    result = request_json(client or default_client(),
        'Detect language and script and translate to French. Preserve protected markers exactly. '
        'Return {"lang":"fr|ar|en|tn","script":"latin|arabic|arabizi","text_fr":""}.', {"text": protected})
    if result.get("status") == "unavailable":
        return result
    if result.get("lang") not in {"fr", "ar", "en", "tn"} or result.get("script") not in {"latin", "arabic", "arabizi"}:
        raise ValueError("Langue ou écriture invalide")
    result["text_fr"] = restore(result["text_fr"], values)
    return result


def render(text_fr, lang, script, *, client=None):
    if lang == "fr":
        return {"text": text_fr, "status": "ok"}
    protected, values = mask(text_fr)
    result = request_json(client or default_client(),
        'Translate into the requested language and script. Preserve every protected marker exactly. Return {"text":""}.',
        {"text": protected, "lang": lang, "script": script})
    if result.get("status") == "unavailable":
        return result
    result["text"] = restore(result["text"], values)
    result["status"] = "ok"
    return result


def render_blocks(blocks, lang, script, *, client=None):
    """Tables, steps and actions in the user's language, in one call; figures and article ids stay masked.
    Any failure or changed protected value keeps the checked French blocks."""
    slots = []  # (block, key) whose string is translated; key None = the whole content
    for block in blocks:
        if not isinstance(block, dict) or block.get("type") not in ("table", "steps", "actions"):
            continue
        content = block.get("content")
        if isinstance(content, str):
            slots.append((block, None))
        elif isinstance(content, list):
            slots.extend((block, i) for i, item in enumerate(content) if isinstance(item, str))
    if lang == "fr" or not slots:
        return blocks
    masked = [mask(b["content"] if k is None else b["content"][k]) for b, k in slots]
    result = request_json(client or default_client(),
        'Translate each text into the requested language and script. Keep Markdown table pipes and line breaks. '
        'Preserve every protected marker exactly. Return {"texts":[...]} in the same order.',
        {"texts": [m[0] for m in masked], "lang": lang, "script": script})
    texts = result.get("texts") if isinstance(result, dict) else None
    if not isinstance(texts, list) or len(texts) != len(slots):
        return blocks
    try:
        restored = [restore(str(t), m[1]) for t, m in zip(texts, masked)]
    except ValueError:
        return blocks
    for (b, k), t in zip(slots, restored):
        if k is None:
            b["content"] = t
        else:
            b["content"][k] = t
    return blocks
