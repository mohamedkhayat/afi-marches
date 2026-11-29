"""Persistence. SQLite for the demo; plain types only so the schema stays MariaDB-compatible."""
from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker
from sqlalchemy.pool import StaticPool


class Base(DeclarativeBase):
    pass


class Dossier(Base):
    __tablename__ = "dossier"
    id: Mapped[int] = mapped_column(primary_key=True)
    ref: Mapped[str] = mapped_column(String(40), unique=True)
    tracker_no: Mapped[int | None]
    objet: Mapped[str] = mapped_column(Text)
    nature: Mapped[str | None] = mapped_column(String(80))
    contract_days: Mapped[int | None]
    received: Mapped[bool] = mapped_column(Boolean, default=True)
    hors_plan: Mapped[bool] = mapped_column(Boolean, default=False)
    attempt: Mapped[int] = mapped_column(Integer, default=1)
    cm_decision: Mapped[str | None] = mapped_column(String(80))
    ca_number: Mapped[str | None] = mapped_column(String(20))
    ca_decision: Mapped[str | None] = mapped_column(String(80))
    infructueux: Mapped[bool] = mapped_column(Boolean, default=False)
    charge: Mapped[str] = mapped_column(String(80), default="S. Ben Ali")
    lots: Mapped[list["Lot"]] = relationship(back_populates="dossier", order_by="Lot.num", cascade="all, delete-orphan")
    dates: Mapped[list["DateRef"]] = relationship(back_populates="dossier", cascade="all, delete-orphan")
    flags: Mapped[list["Flag"]] = relationship(back_populates="dossier", cascade="all, delete-orphan")


class Lot(Base):
    __tablename__ = "lot"
    id: Mapped[int] = mapped_column(primary_key=True)
    dossier_id: Mapped[int] = mapped_column(ForeignKey("dossier.id"))
    num: Mapped[int]
    attributaire: Mapped[str | None] = mapped_column(String(200))
    amount: Mapped[float | None] = mapped_column(Float)  # TND, contracted
    infructueux: Mapped[bool] = mapped_column(Boolean, default=False)
    dossier: Mapped[Dossier] = relationship(back_populates="lots")


class DateRef(Base):
    """A date de référence. Unconfirmed ones still drive échéances, marked provisoire."""
    __tablename__ = "date_ref"
    id: Mapped[int] = mapped_column(primary_key=True)
    dossier_id: Mapped[int] = mapped_column(ForeignKey("dossier.id"))
    kind: Mapped[str] = mapped_column(String(40))
    value: Mapped[date | None] = mapped_column(Date)
    raw: Mapped[str | None] = mapped_column(Text)
    confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    doubt: Mapped[str | None] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text, default="")
    decided_by: Mapped[str | None] = mapped_column(String(80))
    decided_at: Mapped[datetime | None] = mapped_column(DateTime)
    reason: Mapped[str | None] = mapped_column(Text)
    corrected: Mapped[bool] = mapped_column(Boolean, default=False)
    dossier: Mapped[Dossier] = relationship(back_populates="dates")


class Flag(Base):
    __tablename__ = "flag"
    id: Mapped[int] = mapped_column(primary_key=True)
    dossier_id: Mapped[int] = mapped_column(ForeignKey("dossier.id"))
    kind: Mapped[str] = mapped_column(String(40))
    level: Mapped[str] = mapped_column(String(10))
    text: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text, default="")
    dossier: Mapped[Dossier] = relationship(back_populates="flags")


class ImportBatch(Base):
    __tablename__ = "import_batch"
    id: Mapped[int] = mapped_column(primary_key=True)
    filename: Mapped[str] = mapped_column(String(255))
    preview: Mapped[dict] = mapped_column(JSON)
    committed_at: Mapped[datetime | None] = mapped_column(DateTime)


class Audit(Base):
    """Append-only: rows are inserted, never updated or deleted."""
    __tablename__ = "audit"
    id: Mapped[int] = mapped_column(primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    actor: Mapped[str] = mapped_column(String(80))
    action: Mapped[str] = mapped_column(String(40))
    dossier_id: Mapped[int | None] = mapped_column(ForeignKey("dossier.id"))
    target: Mapped[str] = mapped_column(Text)
    before: Mapped[str | None] = mapped_column(Text)
    after: Mapped[str | None] = mapped_column(Text)
    reason: Mapped[str | None] = mapped_column(Text)


def make_sessionmaker(url: str) -> sessionmaker:
    kw = dict(connect_args={"check_same_thread": False}, poolclass=StaticPool) if url == "sqlite://" else {}
    engine = create_engine(url, **kw)
    Base.metadata.create_all(engine)
    return sessionmaker(engine, expire_on_commit=False)


from .agent import models  # noqa: E402,F401 — register workstream B's tables
from . import alarmes  # noqa: E402,F401 — register the alarm tables (module 30)
from . import plan  # noqa: E402,F401 — register the plan tables (module 28)
from .agent import studio  # noqa: E402,F401 — register the courriel table (module 31)
from . import sweep  # noqa: E402,F401 — register the sweep tables (module 14)
from . import transmissions  # noqa: E402,F401 — register the transmissions log (story 113)
from . import veille  # noqa: E402,F401 — register the veille, questions and reports tables (module 17)
from . import library  # noqa: E402,F401 — register the texts added to the legal library (story 70)
from . import suivi_execution  # noqa: E402,F401 — register the execution data saved per lot (story 85)
