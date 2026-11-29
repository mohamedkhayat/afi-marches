"""Veille (SPEC module 17, stories 129–132, 134): the regulatory watch, the questions register and wrong-answer reports.

`run_veille` reads each source of `data/veille_sources.json`, lists its links, compares them with the last stored list and
stores a dated report. An empty diff says « aucune nouvelle publication détectée »; a new item becomes an « ajouter à la
bibliothèque » proposal that a person accepts or dismisses. A source whose certificate expired is read only if the
server's certificate matches the SHA-256 pinned for it, on that one connection; verification is never switched off.

The questions register and the wrong-answer reports are logs: the app sends nothing to the ONMP or the HAICOP.
"""
import hashlib
import http.client
import json
import os
import socket
import ssl
import threading
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, String, Text, select
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

DATA = Path(__file__).resolve().parent.parent / "data"
ACTOR = "S. Ben Ali"
NOTHING_NEW = "aucune nouvelle publication détectée"
PINNED_NOTE = "certificat expiré, empreinte vérifiée"
QUESTION_STATES = ("envoyée", "réponse reçue", "intégrée")
TIMEOUT = 15


class VeilleRun(Base):
    __tablename__ = "veille_run"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    trigger: Mapped[str] = mapped_column(String(20), default="bouton")  # bouton | quotidienne
    summary: Mapped[str] = mapped_column(Text, default="")
    sources: Mapped[list] = mapped_column(JSON, default=list)  # [{name, url, status, note, items, new, changed}]


class VeilleProposal(Base):
    """« Ajouter à la bibliothèque »: a new publication waits for a person's decision (story 131)."""
    __tablename__ = "veille_proposal"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("veille_run.id"))
    source: Mapped[str] = mapped_column(String(200))
    title: Mapped[str] = mapped_column(Text)
    url: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | accepted | dismissed
    actor: Mapped[str | None] = mapped_column(String(80))
    reason: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime)


class Question(Base):
    """A question put to the ONMP or the HAICOP by a person, outside the app (story 132)."""
    __tablename__ = "veille_question"
    id: Mapped[int] = mapped_column(primary_key=True)
    organisme: Mapped[str] = mapped_column(String(20))  # ONMP | HAICOP
    objet: Mapped[str] = mapped_column(Text)
    dossier_ref: Mapped[str | None] = mapped_column(String(40))
    sent_on: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="envoyée")
    answer: Mapped[str | None] = mapped_column(Text)
    history: Mapped[list] = mapped_column(JSON, default=list)


class AnswerReport(Base):
    """A wrong agent answer reported with a comment, then corrected; every step kept (story 134, §XI)."""
    __tablename__ = "answer_report"
    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[str] = mapped_column(String(64))
    turn: Mapped[int] = mapped_column(Integer)
    answer: Mapped[str] = mapped_column(Text)
    comment: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="ouvert")  # ouvert | corrigé
    correction: Mapped[str | None] = mapped_column(Text)
    history: Mapped[list] = mapped_column(JSON, default=list)


def sources():
    return json.loads((DATA / "veille_sources.json").read_text(encoding="utf-8"))


def baseline(source):
    """The first stored snapshot of a source, if any (data/veille/snapshots)."""
    for path in sorted((DATA / "veille" / "snapshots").glob("*.json")):
        snap = json.loads(path.read_text(encoding="utf-8"))
        if snap.get("url") == source["url"]:
            return snap.get("items", [])
    return None


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
CHROME_TAGS = {"nav", "header", "footer", "aside"}
CHROME_WORDS = ("menu", "nav", "footer", "header", "breadcrumb", "sidebar", "social", "toolbar")


class _Links(HTMLParser):
    """Content links only: a link inside the site's navigation, header, footer or menus is not a publication."""

    def __init__(self, base):
        super().__init__()
        self.base, self.items, self._href, self._text = base, [], None, []
        self._stack = []  # (tag, is_chrome)

    def _in_chrome(self):
        return any(chrome for _, chrome in self._stack)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag not in VOID and tag != "a":
            marks = f"{a.get('class') or ''} {a.get('id') or ''} {a.get('role') or ''}".lower()
            self._stack.append((tag, tag in CHROME_TAGS or any(w in marks for w in CHROME_WORDS)))
        if tag == "a":
            self._href, self._text, self._chrome = a.get("href"), [], self._in_chrome()

    def handle_endtag_stack(self, tag):
        for i in range(len(self._stack) - 1, -1, -1):  # tolerate unclosed tags: pop to the matching one
            if self._stack[i][0] == tag:
                del self._stack[i:]
                return

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag != "a":
            self.handle_endtag_stack(tag)
        if tag == "a" and self._href is not None:
            title = " ".join(" ".join(self._text).split())
            if len(title) > 20 and not self._href.startswith(("#", "javascript:", "mailto:")):
                self.items.append({"title": title, "url": urljoin(self.base, self._href), "chrome": self._chrome})
            self._href = None


def links(html, base):
    """The publication list of a page: its links with a meaningful title (more than 20 characters), first seen wins."""
    parser = _Links(base)
    parser.feed(html)
    section = urlsplit(base).path.rstrip("/").rsplit("/", 1)[0] + "/"  # « /fr/articles-references-legales/ »
    seen, out = set(), []
    for item in parser.items:
        path = urlsplit(item.pop("chrome") and item["url"] or "").path
        # a menu link counts only when it is a document or a page of the source's own section
        if path and not (path.lower().endswith((".pdf", ".doc", ".docx")) or (section != "/" and path.startswith(section))):
            continue
        if item["url"] not in seen:
            seen.add(item["url"])
            out.append(item)
    return out


def fingerprint(der: bytes) -> str:
    return ":".join(f"{b:02X}" for b in hashlib.sha256(der).digest())


def fetch(source):
    """Return (html, note). A normal TLS check first; only for a source with a pin, a failed check is retried on one
    connection that reads the server's certificate and goes on only if its SHA-256 equals the pin."""
    url = source["url"]
    try:
        return _get(url, ssl.create_default_context()), ""
    except ssl.SSLCertVerificationError:
        pin = source.get("tls_pin_sha256")
        if not pin:
            raise
    unchecked = ssl.create_default_context()
    unchecked.check_hostname = False
    unchecked.verify_mode = ssl.CERT_NONE  # this connection only, and only until the pin is compared below
    return _get(url, unchecked, pin=pin), PINNED_NOTE


def _get(url, context, pin=None, hops=3):
    parts = urlsplit(url)
    conn = (http.client.HTTPSConnection(parts.hostname, parts.port or 443, timeout=TIMEOUT, context=context)
            if parts.scheme == "https" else http.client.HTTPConnection(parts.hostname, parts.port or 80, timeout=TIMEOUT))
    try:
        conn.connect()
        if pin is not None:
            seen = fingerprint(conn.sock.getpeercert(binary_form=True))
            if seen.upper() != pin.upper():
                raise ssl.SSLError(f"empreinte du certificat inattendue : {seen}")
        conn.request("GET", (parts.path or "/") + (f"?{parts.query}" if parts.query else ""),
                     headers={"User-Agent": "AFI-Marches-veille/1.0"})
        response = conn.getresponse()
        if response.status in (301, 302, 303, 307, 308) and hops:
            target = urljoin(url, response.getheader("Location") or "/")
            if urlsplit(target).hostname == parts.hostname:  # same server: same certificate, same pin
                return _get(target, context, pin, hops - 1)
            return _get(target, ssl.create_default_context(), None, hops - 1)  # another host: full check
        if response.status >= 400:
            raise OSError(f"HTTP {response.status}")
        body, charset = response.read(), response.headers.get_content_charset() or "utf-8"
        try:
            return body.decode(charset, errors="replace")
        except LookupError:  # an unknown charset label in the header
            return body.decode("utf-8", errors="replace")
    finally:
        conn.close()


def last_items(session, source):
    for run in session.scalars(select(VeilleRun).order_by(VeilleRun.id.desc())):
        row = next((s for s in run.sources if s["url"] == source["url"] and s["status"] == "ok"), None)
        if row:
            return row["items"]
    return baseline(source)


def diff(before, after):
    """New items (url never seen) and changed ones (same url, another title); pure."""
    old = {item["url"]: item["title"] for item in before}
    new = [item for item in after if item["url"] not in old]
    changed = [{**item, "before": old[item["url"]]} for item in after if item["url"] in old and old[item["url"]] != item["title"]]
    return new, changed


def collect(fetcher=None):
    """Read every source, with no database session open: the network may take minutes, the database must not wait."""
    fetcher, out = fetcher or fetch, []
    for source in sources():
        row = {"name": source["name"], "url": source["url"], "category": source.get("category"), "status": "ok",
               "note": "", "items": [], "new": [], "changed": []}
        try:
            html, row["note"] = fetcher(source)
            row["items"] = links(html, source["url"])
        except Exception as error:  # noqa: BLE001 — one source failing never stops the others, nor the rules tick
            row.update(status="refusée" if isinstance(error, ssl.SSLError) else "injoignable",
                       note=f"{type(error).__name__} : {error}"[:300])
        out.append((source, row))
    return out


def run_veille(session, trigger="bouton", fetcher=None, hub=None, collected=None):
    rows, proposals = [], []
    for source, row in collected if collected is not None else collect(fetcher):
        if row["status"] != "ok":
            rows.append(row)
            continue
        before = last_items(session, source)
        if before is None:  # first look at this source: the list is the baseline, nothing is « new »
            row["note"] = (row["note"] + " · " if row["note"] else "") + "premier relevé (référence)"
        else:
            row["new"], row["changed"] = diff(before, row["items"])
        rows.append(row)
    found = sum(len(r["new"]) + len(r["changed"]) for r in rows)
    down = [r["name"] for r in rows if r["status"] != "ok"]
    summary = (f"{found} publication(s) nouvelle(s) ou modifiée(s)" if found else NOTHING_NEW) + \
              (f" · {len(down)} source(s) injoignable(s) ou refusée(s)" if down else "")
    run = VeilleRun(trigger=trigger, summary=summary, sources=rows)
    session.add(run)
    session.flush()
    for r in rows:
        for item in r["new"] + r["changed"]:
            proposals.append(VeilleProposal(run_id=run.id, source=r["name"], title=item["title"], url=item["url"]))
    session.add_all(proposals)
    session.flush()
    if hub:
        hub.publish("veille", run.id, f"Veille : {summary}", "")
    return run


def run_view(run):
    return {"id": run.id, "run_at": run.run_at.isoformat(timespec="minutes"), "trigger": run.trigger, "summary": run.summary,
            "sources": [{k: v for k, v in s.items() if k != "items"} | {"count": len(s["items"])} for s in run.sources]}


def due_today(session, now=None):
    """The daily run, once a day from AFI_VEILLE_AT (default 06:00); AFI_VEILLE_AUTO=0 switches it off (tests)."""
    now = now or datetime.now()
    if os.getenv("AFI_VEILLE_AUTO", "1") == "0" or now.strftime("%H:%M") < os.getenv("AFI_VEILLE_AT", "06:00"):
        return False
    start = datetime.combine(now.date(), datetime.min.time())
    return session.scalar(select(VeilleRun.id).where(VeilleRun.trigger == "quotidienne", VeilleRun.run_at >= start)) is None


_daily = threading.Lock()


def daily(engine):
    """The daily run off the tick: fetch with no session open, then store in a short session of its own."""
    from sqlalchemy.orm import Session
    from .live import HUB
    if not _daily.acquire(blocking=False):  # a run is already reading the sources
        return
    try:
        fetched = collect()
        with Session(engine) as session:
            if due_today(session):
                run_veille(session, trigger="quotidienne", hub=HUB, collected=fetched)
                session.commit()
    finally:
        _daily.release()


def on_tick(session, views, today):
    """Listener of the rules tick: it only decides; the network work runs in its own thread, never in the tick's
    transaction (SQLite would lock every user's write while a source times out)."""
    if due_today(session) and not _daily.locked():
        threading.Thread(target=daily, args=(session.get_bind(),), name="afi-veille", daemon=True).start()


def _view(row, *keys):
    return {k: (v.isoformat() if isinstance(v := getattr(row, k), (date, datetime)) else v) for k in keys}


class Decision(BaseModel):
    reason: str | None = Field(None, max_length=2000)


class NewQuestion(BaseModel):
    organisme: str = Field(pattern="^(ONMP|HAICOP)$")
    objet: str = Field(min_length=3, max_length=4000)
    dossier_ref: str | None = Field(None, max_length=40)
    sent_on: date


class QuestionStep(BaseModel):
    status: str
    answer: str | None = Field(None, max_length=8000)


class NewReport(BaseModel):
    turn: int = Field(ge=0)
    answer: str = Field(max_length=20000)
    comment: str = Field(min_length=3, max_length=4000)


class Correction(BaseModel):
    correction: str = Field(min_length=3, max_length=20000)


def router(db, now):
    r = APIRouter(prefix="/api")

    @r.post("/veille/run")
    def run(s=Depends(db)):
        from .live import HUB
        result = run_veille(s, hub=HUB)
        s.commit()
        return run_view(result)

    @r.get("/veille")
    def overview(s=Depends(db)):
        runs = s.scalars(select(VeilleRun).order_by(VeilleRun.id.desc()).limit(10)).all()
        props = s.scalars(select(VeilleProposal).order_by(VeilleProposal.status != "pending", VeilleProposal.id.desc())).all()
        return {"runs": [run_view(x) for x in runs],
                "proposals": [_view(p, "id", "source", "title", "url", "status", "actor", "reason", "decided_at") for p in props],
                "sources": [{k: v for k, v in x.items() if k in ("name", "url", "category", "tls_expired_on")} for x in sources()]}

    def decide(status):
        def route(id_: int, body: Decision = Decision(), s=Depends(db)):
            p = s.get(VeilleProposal, id_)
            if not p:
                raise HTTPException(404, "introuvable")
            if p.status != "pending":
                raise HTTPException(409, "Cette proposition a déjà été traitée")
            p.status, p.actor, p.reason, p.decided_at = status, ACTOR, body.reason, datetime.now()
            s.commit()
            return _view(p, "id", "status", "actor", "reason", "decided_at")
        return route

    r.add_api_route("/veille/proposals/{id_}/accept", decide("accepted"), methods=["POST"])
    r.add_api_route("/veille/proposals/{id_}/dismiss", decide("dismissed"), methods=["POST"])

    qkeys = ("id", "organisme", "objet", "dossier_ref", "sent_on", "status", "answer", "history")

    @r.get("/questions")
    def questions(s=Depends(db)):
        return [_view(q, *qkeys) for q in s.scalars(select(Question).order_by(Question.id.desc()))]

    @r.post("/questions")
    def add_question(body: NewQuestion, s=Depends(db)):
        q = Question(**body.model_dump(), history=[{"at": now().isoformat(), "status": "envoyée", "actor": ACTOR}])
        s.add(q)
        s.commit()
        return _view(q, *qkeys)

    @r.post("/questions/{id_}/status")
    def step(id_: int, body: QuestionStep, s=Depends(db)):
        q = s.get(Question, id_)
        if not q:
            raise HTTPException(404, "introuvable")
        if body.status not in QUESTION_STATES or QUESTION_STATES.index(body.status) <= QUESTION_STATES.index(q.status):
            raise HTTPException(422, "Statut suivant attendu : " + " → ".join(QUESTION_STATES))
        if body.status == "réponse reçue" and not (body.answer or "").strip():
            raise HTTPException(422, "Saisissez la réponse reçue")
        q.status, q.answer = body.status, body.answer or q.answer
        q.history = q.history + [{"at": now().isoformat(), "status": body.status, "actor": ACTOR}]
        s.commit()
        return _view(q, *qkeys)

    rkeys = ("id", "conversation_id", "turn", "answer", "comment", "status", "correction", "history")

    @r.post("/chat/{conversation_id}/reports")
    def report(conversation_id: str, body: NewReport, s=Depends(db)):
        x = AnswerReport(conversation_id=conversation_id, **body.model_dump(),
                         history=[{"at": datetime.now().isoformat(timespec="seconds"), "step": "signalé", "actor": ACTOR}])
        s.add(x)
        s.commit()
        return _view(x, *rkeys)

    @r.get("/reports")
    def reports(s=Depends(db)):
        return [_view(x, *rkeys) for x in s.scalars(select(AnswerReport).order_by(AnswerReport.id.desc()))]

    @r.post("/reports/{id_}/correct")
    def correct(id_: int, body: Correction, s=Depends(db)):
        x = s.get(AnswerReport, id_)
        if not x:
            raise HTTPException(404, "introuvable")
        x.status, x.correction = "corrigé", body.correction
        x.history = x.history + [{"at": datetime.now().isoformat(timespec="seconds"), "step": "corrigé", "actor": ACTOR}]
        s.commit()
        return _view(x, *rkeys)

    return r
