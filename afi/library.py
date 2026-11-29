"""Legal library (stories 69, 70, 133): search the decree by words or « art. N », read every version of an article with
its date d'effet and amending text, and texts the legal administrator adds (circulaires, CCAG, notes internes).

Added texts are searchable here but never cited by Amine: its citations stay limited to data/legal/articles.jsonl,
which is copied from the official text (HANDOFF « the legal text is copied, never generated »).
"""
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Date, DateTime, String, Text, or_, select
from sqlalchemy.orm import Mapped, mapped_column

from .agent import legal
from .db import Audit, Base

ACTOR = "S. Ben Ali"
KINDS = ("circulaire", "ccag", "note_interne", "decret", "autre")


class LibraryText(Base):
    __tablename__ = "library_text"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(Text)
    reference: Mapped[str | None] = mapped_column(String(200))
    date_effet: Mapped[date | None] = mapped_column(Date)
    url: Mapped[str | None] = mapped_column(Text)
    text: Mapped[str] = mapped_column(Text)
    added_by: Mapped[str] = mapped_column(String(80))
    added_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


def article_view(row):
    keys = ("id", "article", "text_fr", "text_ar", "version", "date_effet", "amended_by", "repealed_by", "replaces",
            "source_url", "category", "path_fr", "path_ar")
    return {k: row.get(k) for k in keys}


def versions(base):
    """Every stored version of one article, oldest first (« 2014-1039/art53 » and « …@2018-416 »)."""
    rows = [r for r in legal.articles().values() if r["id"].split("@")[0] == base]
    return sorted((article_view(r) for r in rows), key=lambda r: r["date_effet"] or "")


def text_view(row):
    return {"id": row.id, "kind": row.kind, "title": row.title, "reference": row.reference,
            "date_effet": row.date_effet and row.date_effet.isoformat(), "url": row.url, "text": row.text,
            "added_by": row.added_by, "added_at": row.added_at.isoformat(timespec="minutes")}


class NewText(BaseModel):
    kind: str = Field(pattern="^(" + "|".join(KINDS) + ")$")
    title: str = Field(min_length=3, max_length=500)
    reference: str | None = Field(None, max_length=200)
    date_effet: date | None = None
    url: str | None = Field(None, max_length=1000, pattern=r"^https?://")
    text: str = Field(min_length=10, max_length=200_000)


def router(db, now):
    r = APIRouter(prefix="/api/library")

    @r.get("")
    def search(q: str = "", s=Depends(db)):
        """The decree's articles in force at today's date, then the added texts whose title or text contains the words."""
        found = legal.search(q, at=now(), limit=8) if q.strip() else {"retrieved": []}
        words = [w for w in q.split() if len(w) > 2]
        query = select(LibraryText).order_by(LibraryText.added_at.desc())
        if words:
            query = query.where(or_(*[LibraryText.title.ilike(f"%{w}%") | LibraryText.text.ilike(f"%{w}%") for w in words]))
        return {"articles": [article_view(legal.articles()[i]) for i in found["retrieved"][:12]],
                "texts": [text_view(t) for t in s.scalars(query.limit(50))]}

    @r.get("/versions/{base:path}")
    def article_versions(base: str):
        rows = versions(base)
        if not rows:
            raise HTTPException(404, "Article introuvable")
        return rows

    @r.post("/texts")
    def add_text(body: NewText, s=Depends(db)):
        row = LibraryText(**body.model_dump(), added_by=ACTOR)
        s.add(row)
        s.add(Audit(actor=ACTOR, action="library_add", target=f"texte:{body.title[:60]}", after=body.kind))
        s.commit()
        return text_view(row)

    return r
