"""Version-aware legal search, copied excerpts and a retrieved-citation guard."""
from datetime import date
from functools import lru_cache
import hashlib
from itertools import zip_longest
import json
import os
from pathlib import Path
import re
import sqlite3
import unicodedata

from .client import default_client, request_json
from .language import figures

DATA = Path(__file__).resolve().parents[2] / "data" / "legal"

# Question words carry no legal meaning; keeping them lets BM25 rank articles on "comment", "ما" or "قداش".
STOPWORDS = frozenset("""
le la les un une des du de au aux et ou en dans par pour sur avec sans ce cet cette ces qui que quoi quel quelle quels
quelles comment quand combien est sont etre fait faire il elle ils elles on se sa son ses leur leurs doit doivent peut
peuvent pas plus
ما ماذا هي هو من في على عن الى إلى التي الذي كيف متى هل لا او أو مع اللي شنوما شنو قداش كيفاش وقتاش أشكون اشكون علاش باش
""".split())
ARABIC_PROCLITIC = re.compile(r"^(?:وال|بال|كال|فال|لل|ال)(?=..)")
ARABIC_FOLD = str.maketrans("أإآىة", "ااايه")


def normalise(word):
    """Fold a token the same way in the corpus and in the question: Arabic article and hamza, French plural."""
    word = word.lower()
    if re.search(r"[؀-ۿ]", word):
        word = re.sub(r"[ً-ْـ]", "", word).translate(ARABIC_FOLD)
        return ARABIC_PROCLITIC.sub("", word)
    return word[:-1] if len(word) > 3 and word[-1] in "sx" else word


def terms(text, *, query=False):
    words = re.findall(r"[^\W_]+", text, flags=re.UNICODE)
    if query:
        words = [word for word in words if len(word) > 2 and word.lower() not in STOPWORDS]
    return [normalise(word) for word in words]


@lru_cache(maxsize=1)
def lexical_corpus():
    """Article text and its place in the decree (titre › chapitre › section), both normalised."""
    return {row["id"]: (" ".join(terms(row["text_fr"] + "\n" + (row.get("text_ar") or ""))),
                        " ".join(terms(" ".join(row.get("path_fr", []) + row.get("path_ar", [])))))
            for row in articles().values()}


@lru_cache(maxsize=1)
def articles():
    return {row["id"]: row for row in (json.loads(line) for line in
            (DATA / "articles.jsonl").read_text(encoding="utf-8").splitlines() if line.strip())}


def effective_rows(at):
    selected = {}
    for row in articles().values():
        if row["date_effet"] > at.isoformat():
            continue
        key = row["id"].split("@")[0]
        if key not in selected or row["date_effet"] > selected[key]["date_effet"]:
            selected[key] = row
    return selected


LOCAL_MODEL = DATA.parents[1] / "models" / "multilingual-e5-small"  # gitignored; fetched once by a person


def embedding_model_path():
    """AFI_EMBEDDING_MODEL, else the multilingual model in models/ when it is there; « off » switches embeddings off."""
    configured = os.getenv("AFI_EMBEDDING_MODEL")
    if configured:
        return None if configured == "off" else configured
    return str(LOCAL_MODEL) if (LOCAL_MODEL / "model.safetensors").is_file() else None


def prefixes(model_path):
    """E5 models were trained with « query: » and « passage: » in front of the texts."""
    return ("query: ", "passage: ") if "e5" in Path(model_path).name.lower() else ("", "")


@lru_cache(maxsize=1)
def embedding_index(model_path):
    """The operator supplies a locally installed CPU model. Never download one."""
    from sentence_transformers import SentenceTransformer
    import numpy
    model = SentenceTransformer(model_path, device="cpu", local_files_only=True)
    rows = list(articles().values())
    texts = [prefixes(model_path)[1] + row["text_fr"] + "\n" + (row.get("text_ar") or "") for row in rows]
    # the 190 articles take ~30 s on a CPU: their vectors are kept in runs/ (gitignored) until the text or model changes
    digest = hashlib.sha256(json.dumps([Path(model_path).name, texts], ensure_ascii=False).encode("utf-8")).hexdigest()
    cache = DATA.parents[1] / "runs" / "legal_embeddings" / f"local-{digest[:32]}.npy"
    if cache.is_file():
        return model, rows, numpy.load(cache)
    vectors = model.encode(texts, normalize_embeddings=True)
    cache.parent.mkdir(parents=True, exist_ok=True)
    numpy.save(cache, vectors)
    return model, rows, vectors


def warm():
    """Load the embedding model and the articles' vectors at start-up, so the first legal question is not the slow one."""
    path = embedding_model_path()
    if path:
        try:
            embedding_index(path)
        except (ImportError, OSError, ValueError) as error:
            print(f"embeddings indisponibles : {error!r}")


@lru_cache(maxsize=1)
def remote_embedding_index(host, model_path):
    from .remote import cpu_request
    rows = list(articles().values())
    identity = json.dumps({"host": host, "model": model_path, "rows": rows}, ensure_ascii=False, sort_keys=True)
    digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()
    cache = DATA.parents[1] / "runs" / "legal_embeddings" / f"{digest}.json"
    if cache.is_file():
        return rows, json.loads(cache.read_text(encoding="utf-8"))
    result = cpu_request({"task": "embed", "model_path": model_path,
                          "texts": [row["text_fr"] + "\n" + (row.get("text_ar") or "") for row in rows]})
    if result.get("status") != "ok":
        raise OSError("Remote embeddings unavailable")
    cache.parent.mkdir(parents=True, exist_ok=True)
    from uuid import uuid4
    temporary = cache.with_suffix(f".{uuid4().hex}.tmp")
    temporary.write_text(json.dumps(result["vectors"]), encoding="utf-8")
    temporary.replace(cache)
    return rows, result["vectors"]


def remote_ranking(question, active, model_path, limit):
    from .remote import cpu_request
    rows, vectors = remote_embedding_index(os.environ["AFI_REMOTE_SSH"], model_path)
    result = cpu_request({"task": "embed", "model_path": model_path, "texts": [question]})
    if result.get("status") != "ok":
        raise OSError("Remote embeddings unavailable")
    vector = result["vectors"][0]
    allowed = {row["id"] for row in active.values()}
    scores = [(sum(a * b for a, b in zip(vector, indexed)), row["id"])
              for row, indexed in zip(rows, vectors) if row["id"] in allowed]
    return [article_id for _, article_id in sorted(scores, reverse=True)[:limit * 3]]


@lru_cache(maxsize=1)
def lexique():
    """data/legal/lexique.json: the words people use → the decree's own words, to widen the lexical query only."""
    rows = json.loads((DATA / "lexique.json").read_text(encoding="utf-8"))["entries"]
    return [({t for word in row["when"] for t in terms(word)}, [t for word in row["add"] for t in terms(word)]) for row in rows]


def query_terms(question):
    """The question's words, then the decree's wording for the everyday words it contains (« validité » → « liés »)."""
    tokens = [word for word in terms(question, query=True) if len(word) > 1]
    present = set(tokens)
    tokens += [word for when, add in lexique() if when & present for word in add]
    return list(dict.fromkeys(tokens))[:40]


def fts_query(tokens):
    # a long Latin word also matches its family by prefix: « mandaté » finds « mandatement »
    latin = re.compile(r"[a-zà-ÿ]{7,}")
    return " OR ".join(f'"{word}"' + (f' OR "{word[:6]}"*' if latin.fullmatch(word) else "") for word in tokens)


def search(question, at=None, limit=5):
    at = at or date.today()
    active = effective_rows(at)
    tokens = query_terms(question)
    query = fts_query(tokens)
    named = [active[key]["id"] for n in re.findall(r"\bart(?:icle)?s?\.?\s*(\d{1,3})\b|الفصل\s*(\d{1,3})", question, flags=re.IGNORECASE)
             for key in [f"2014-1039/art{n[0] or n[1]}"] if key in active]
    if not query and not named:
        return {"articles": [], "retrieved": [], "path": [], "embedding_status": "not_used"}
    corpus = lexical_corpus()
    with sqlite3.connect(":memory:") as connection:
        connection.execute("CREATE VIRTUAL TABLE corpus USING fts5(id UNINDEXED, text, heading, "
                           "tokenize='unicode61 remove_diacritics 2')")
        connection.executemany("INSERT INTO corpus VALUES (?, ?, ?)",
            [(row["id"], *corpus[row["id"]]) for row in active.values()])
        # The heading counts half as much as the article's own words: it is shared by the whole section.
        lexical = [row[0] for row in connection.execute(
            "SELECT id FROM corpus WHERE corpus MATCH ? ORDER BY bm25(corpus, 0, 1.0, 0.5) LIMIT ?", (query, limit * 3))] if query else []
    dense = []
    embedding_status = "unconfigured"
    model_path = embedding_model_path()
    if model_path:
        try:
            if os.getenv("AFI_REMOTE_SSH"):
                dense = remote_ranking(question, active, model_path, limit)
            else:
                model, indexed, vectors = embedding_index(model_path)
                vector = model.encode([prefixes(model_path)[0] + question], normalize_embeddings=True)[0]
                scores = vectors @ vector
                allowed = {row["id"] for row in active.values()}
                dense = [indexed[int(i)]["id"] for i in scores.argsort()[::-1]
                         if indexed[int(i)]["id"] in allowed][:limit * 3]
            embedding_status = "ok"
        except (ImportError, OSError, ValueError):
            embedding_status = "unavailable"
    # Alternate the two routes, embeddings first, instead of fusing scores: a reciprocal-rank fusion let articles
    # found mid-list by both routes push out the one the embeddings ranked first (art. 54 for « validité des offres »).
    seeds = list(dict.fromkeys(named))
    for article_id in (a for pair in zip_longest(dense, lexical) for a in pair if a):
        if article_id not in seeds:
            seeds.append(article_id)
    seeds = seeds[:(limit + 3 if dense else limit) + len(named)]  # two routes alternate: keep the first four of each
    retrieved, path = list(seeds), []
    for article_id in seeds:
        row = articles()[article_id]
        path.append({"from": "search", "to": article_id, "reason": "version applicable"})
        for citation in row.get("cites", []):
            neighbour = active.get(citation.split("@")[0])
            if neighbour and neighbour["id"] not in retrieved:
                retrieved.append(neighbour["id"])
                path.append({"from": article_id, "to": neighbour["id"], "reason": "article cité"})
    return {"articles": [articles()[key] for key in retrieved], "retrieved": retrieved,
            "path": path, "embedding_status": embedding_status}


def toc(node_id="toc"):
    root = json.loads((DATA / "toc.json").read_text(encoding="utf-8"))
    def find(node):
        if node.get("id") == node_id:
            return node
        for child in node.get("children", []):
            found = find(child)
            if found:
                return found
        return None
    node = find(root)
    if node is None:
        raise LookupError("Rubrique introuvable")
    return node


def open_articles(ids, at=None):
    active = effective_rows(at or date.today())
    rows = []
    for article_id in ids:
        row = active.get(article_id.split("@")[0])
        if row is None:
            raise LookupError("Article introuvable à cette date")
        rows.append(row)
    return {"articles": rows, "retrieved": [row["id"] for row in rows]}


QUOTE_MARKS = str.maketrans({"’": "'", "‘": "'", "‛": "'", "ʼ": "'", "“": '"', "”": '"',
                             "«": '"', "»": '"', "–": "-", "—": "-"})


def flat(text):
    """Typography the model may not reproduce: apostrophes, guillemets, dashes, spaces (including no-break)."""
    text = unicodedata.normalize("NFKC", text or "").translate(QUOTE_MARKS)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"(?<=\d)[ .](?=\d{3}(?!\d))", "", text)  # 100.000, 100 000 and 100000 are one number
    return re.sub(r'\s*"\s*', '"', text).strip()


def quoted_in(quote, source):
    """The quote is in the article, word for word up to typography; « … » may skip a passage between two parts."""
    haystack, position, matched = flat(source), 0, 0
    for part in re.split(r"…|\.\.\.", flat(quote)):
        part = part.strip(' "')
        if not part:
            continue
        found = haystack.find(part, position)
        if found < 0:
            return False
        position, matched = found + len(part), matched + len(part)
    return matched >= 12


def excerpts(found, rejected=None):
    """The two closest articles, copied. Used when the model is down or its answer fails the guard."""
    rows = found["articles"][:2]
    result = {**found, "status": "excerpts", "citations": [row["id"] for row in rows],
              "text": "\n\n".join(row["id"] + "\n" + row["text_fr"] for row in rows)}
    if rejected:
        result["rejected"] = rejected
    return result


def verified(response, found):
    citations = response.get("citations", [])
    if not isinstance(citations, list) or not citations or not set(citations) <= set(found["retrieved"]):
        raise ValueError("Réponse rejetée pour citation non retrouvée")
    quotes = response.get("quotes", [])
    supported = set()
    for quote in quotes:
        article_id = quote.get("article")
        row = articles().get(article_id, {})
        if article_id not in citations or not quote.get("quote") or not quoted_in(
                quote["quote"], row.get("text_fr", "") + "\n" + (row.get("text_ar") or "")):
            raise ValueError("Réponse rejetée pour citation non vérifiable")
        supported.add(article_id)
    if supported != set(citations):
        raise ValueError("Chaque article doit avoir une citation vérifiable")
    # Figures must come from the cited articles themselves (their full official text), never from elsewhere.
    evidence = " ".join(articles()[article_id]["text_fr"] + " " + (articles()[article_id].get("text_ar") or "")
                        for article_id in citations)
    evidence += " " + " ".join(str(articles()[article_id]["article"]) for article_id in citations)
    if not figures(response.get("text", "")) <= figures(evidence):
        raise ValueError("Réponse rejetée pour chiffre absent des citations")
    return response


def answer(question, *, at=None, client=None):
    found = search(question, at)
    if not found["retrieved"]:
        return {**found, "citations": [], "text": "Aucun article retrouvé. Précisez votre question.", "status": "no_source"}
    response = request_json(client or default_client(),
        'Answer only from these articles. Return {"text":"", "citations":["exact article ids"],'
        '"quotes":[{"article":"id","quote":"verbatim supporting passage"}]}. Cite every legal claim. '
        'Each quote is one sentence or one list item copied character for character from the article, numbers '
        'written as in the article; use several quotes for several passages, never join or shorten them. '
        'If the passages do not answer the question, say so. Prefer regulatory sources to doctrine and internal practice.',
        {"question": question, "articles": found["articles"]})
    if response.get("status") == "unavailable":
        return excerpts(found)
    try:
        return {**found, **verified(response, found), "status": "projet_a_valider"}
    except ValueError as error:  # the model's wording is never shown unverified: the official text is
        return excerpts(found, str(error))
