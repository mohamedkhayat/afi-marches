"""Plan prévisionnel annuel (SPEC module 28; art. 8, 11, 12): versions, lines, révisions, diff, export and the plan's rules.

The official plan changes only by decision: a new line or a change goes into a draft révision, a person validates it
(next number, today's date) and records when it was actually published. Amounts stay in thousand TND, as in the AFI's file.
The nine milestones are the nine planned-date columns of the AFI's plan."""
from datetime import date, datetime, timedelta
from io import BytesIO

from openpyxl import Workbook, load_workbook
from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, Integer, String, Text, select
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Audit, Base

MILESTONES = ("cdc_pret", "avis_commission_cdc", "publication", "ouverture", "evaluation", "avis_commission_eval",
              "attribution", "signature", "commencement")
MILESTONES_FR = {"cdc_pret": "Cahier des charges prêt", "avis_commission_cdc": "Avis de la commission sur le CDC",
                 "publication": "Publication", "ouverture": "Ouverture des plis", "evaluation": "Évaluation des offres",
                 "avis_commission_eval": "Avis de la commission sur l'évaluation", "attribution": "Attribution",
                 "signature": "Signature du marché", "commencement": "Commencement des prestations"}
# Gap from the previous milestone (days) and its source. Regulatory where the decree fixes it; otherwise a planning
# hypothesis of the AFI, labelled « interne AFI » and never presented as a legal delay.
STEPS = [
    ("avis_commission_cdc", 15, "interne AFI (hypothèse de planification : examen du cahier des charges)"),
    ("publication", 7, "interne AFI (hypothèse de planification)"),
    ("ouverture", 30, "Décret 2014-1039, art. 53 modifié par le décret 2018-416 (30 j de publicité, 15 en cas d'urgence)"),
    ("evaluation", 15, "interne AFI (note DG, 15 j, référence à confirmer)"),
    ("avis_commission_eval", 20, "Décret 2014-1039, art. 72 (20 j à compter du dossier complet)"),
    ("attribution", 7, "interne AFI (hypothèse de planification)"),
    ("signature", 15, "interne AFI (hypothèse de planification)"),
    ("commencement", 7, "interne AFI (hypothèse de planification : ordre de service)"),
]
NEEDED = ("object", "category", "amount_ttc", "financement", "debut_souhaite")


class PlanVersion(Base):
    __tablename__ = "plan_version"
    id: Mapped[int] = mapped_column(primary_key=True)
    year: Mapped[int] = mapped_column(Integer)
    revision: Mapped[int] = mapped_column(Integer)  # 0 = the imported plan
    status: Mapped[str] = mapped_column(String(10), default="brouillon")  # brouillon | validé
    validated_by: Mapped[str | None] = mapped_column(String(80))
    validated_on: Mapped[date | None] = mapped_column(Date)
    published_on: Mapped[date | None] = mapped_column(Date)  # entered by a person
    reason: Mapped[str | None] = mapped_column(Text)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("plan_version.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    lignes: Mapped[list["PlanLigne"]] = relationship(back_populates="version", cascade="all, delete-orphan",
                                                     order_by="PlanLigne.id")


class PlanLigne(Base):
    __tablename__ = "plan_ligne"
    id: Mapped[int] = mapped_column(primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("plan_version.id"))
    numero: Mapped[str] = mapped_column(String(20))
    type: Mapped[str] = mapped_column(String(15))  # AO | consultation
    objet: Mapped[str] = mapped_column(Text)
    cout_estime_kdt: Mapped[float | None] = mapped_column(Float)
    delai_execution_jours: Mapped[int | None] = mapped_column(Integer)
    mode: Mapped[str | None] = mapped_column(String(80))
    procedure: Mapped[str | None] = mapped_column(String(80))
    financement: Mapped[str | None] = mapped_column(String(80))
    jalons: Mapped[dict] = mapped_column(JSON, default=dict)
    sources: Mapped[dict] = mapped_column(JSON, default=dict)
    dossier_ref: Mapped[str | None] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(10), default="active")  # active | annulée
    change_reason: Mapped[str | None] = mapped_column(Text)
    version: Mapped[PlanVersion] = relationship(back_populates="lignes")


FIELDS = ("type", "objet", "cout_estime_kdt", "delai_execution_jours", "mode", "procedure", "financement", "jalons",
          "dossier_ref", "status")


def ligne_dict(row):
    return {"id": row.id, "numero": row.numero, **{field: getattr(row, field) for field in FIELDS},
            "sources": row.sources or {}, "change_reason": row.change_reason}


def version_view(version):
    return {"id": version.id, "year": version.year, "revision": version.revision, "status": version.status,
            "validated_by": version.validated_by,
            "validated_on": version.validated_on.isoformat() if version.validated_on else None,
            "published_on": version.published_on.isoformat() if version.published_on else None,
            "reason": version.reason, "parent_id": version.parent_id,
            "lignes": [ligne_dict(row) for row in version.lignes],
            "financement": financing([ligne_dict(row) for row in version.lignes])}


# --- pure functions --------------------------------------------------------------------------------------------------

def back_plan(commencement, urgent=False):
    """The nine milestones back-planned from the wished start of the prestations, each with its source."""
    dates, sources = {"commencement": commencement}, {}
    for milestone, days, source in reversed(STEPS):
        if milestone == "ouverture" and urgent:
            days, source = 15, source.replace("30 j de publicité, 15 en cas d'urgence", "15 j, urgence justifiée")
        index = MILESTONES.index(milestone)
        dates[MILESTONES[index - 1]] = dates[milestone] - timedelta(days=days)
        sources[milestone] = f"{MILESTONES_FR[MILESTONES[index - 1]]} + {days} j — {source}"
    sources["cdc_pret"] = "point de départ du rétroplanning"
    return {key: dates[key].isoformat() for key in MILESTONES}, sources


def propose_line(need, today, numero=None):
    """« On a un nouveau projet »: what is missing, or a plan line (procedure from `prepare`, milestones back-planned)."""
    missing = [field for field in NEEDED if need.get(field) in (None, "")]
    if missing:
        return {"missing": missing, "ligne": None}
    from .passation import prepare  # A's preparation: procedure, commission, art. 50
    prepared = prepare({key: need.get(key) for key in ("object", "category", "amount_ttc", "urgent")}, today)
    procedure = (prepared.get("procedure") or {})
    commencement = date.fromisoformat(str(need["debut_souhaite"]))
    jalons, sources = back_plan(commencement, bool(need.get("urgent")))
    tender = procedure.get("position") == "above"  # above the art. 50 ceiling: appel d'offres
    warnings = []
    if date.fromisoformat(jalons["publication"]) < today + timedelta(days=7):
        warnings.append("La publication rétroplanifiée tombe moins de 7 jours après aujourd'hui : la révision du plan doit "
                        "être publiée au moins 7 jours avant (art. 12) ; décalez le début souhaité.")
    mode = {"in": "procédure simplifiée", "above": "appel d'offres ouvert"}.get(procedure.get("position"), "consultation")
    ligne = {"numero": numero, "type": "AO" if tender else "consultation", "objet": need["object"],
             "cout_estime_kdt": round(float(need["amount_ttc"]) / 1000, 3), "delai_execution_jours": need.get("delai_execution_jours"),
             "mode": mode, "procedure": procedure.get("procedure"),
             "financement": need["financement"], "jalons": jalons, "sources": sources, "dossier_ref": need.get("dossier_ref"),
             "status": "active", "commission": procedure.get("commission")}
    return {"missing": [], "ligne": ligne, "procedure": procedure, "warnings": warnings}


def diff(before, after):
    """Lines added, fields changed and lines removed between two versions (lists of ligne dicts), by numero."""
    old, new = {row["numero"]: row for row in before}, {row["numero"]: row for row in after}
    changed = []
    for numero in sorted(set(old) & set(new)):
        for field in FIELDS:
            if old[numero].get(field) != new[numero].get(field):
                changed.append({"numero": numero, "field": field, "before": old[numero].get(field), "after": new[numero].get(field),
                                "reason": new[numero].get("change_reason")})
    return {"added": [new[n] for n in sorted(set(new) - set(old))], "changed": changed,
            "removed": [old[n] for n in sorted(set(old) - set(new))]}


def financing(lignes):
    """Art. 11: the estimated cost per financing source (thousand TND), active lines only."""
    totals = {}
    for row in lignes:
        if row.get("status") != "annulée":
            totals[row.get("financement") or "non précisé"] = round(totals.get(row.get("financement") or "non précisé", 0)
                                                                    + (row.get("cout_estime_kdt") or 0), 3)
    return totals


def execution_du_plan(lignes, views, today):
    """Planned against real milestones for the lines linked to a dossier: publication and opening, slippage in days."""
    real_of = {view["ref"]: {row["kind"]: row["value"] for row in view.get("dates", []) if row.get("value")} for view in views}
    rows = []
    for ligne in lignes:
        if ligne.get("status") == "annulée":
            continue
        real = real_of.get(ligne.get("dossier_ref") or "", {})
        planned_pub, planned_open = ligne["jalons"].get("publication"), ligne["jalons"].get("ouverture")
        real_open = real.get("opening")
        real_pub = real.get("tunepsInsertion")
        slip = None
        if real_open and planned_open:
            slip = (date.fromisoformat(real_open) - date.fromisoformat(planned_open)).days
        elif planned_open and date.fromisoformat(planned_open) < today and not real_open:
            slip = (today - date.fromisoformat(planned_open)).days  # still not opened: the delay keeps growing
        rows.append({"numero": ligne["numero"], "objet": ligne["objet"], "dossier_ref": ligne.get("dossier_ref"),
                     "planned": {"publication": planned_pub, "ouverture": planned_open},
                     "real": {"publication": real_pub, "ouverture": real_open}, "slippage_days": slip,
                     "launched": bool(real_open or real_pub),
                     # story 178: the timeline compares the nine planned jalons with the dossier's real dates
                     "type": ligne.get("type"), "financement": ligne.get("financement"), "jalons": dict(ligne["jalons"]),
                     "reels": {jalon: real.get(kind) for jalon, kind in REAL_OF_JALON.items()}})
    return rows


# The dossier's date de référence that realises each jalon of the plan (the others have no recorded date).
REAL_OF_JALON = {"publication": "tunepsInsertion", "ouverture": "opening", "evaluation": "eval_sent",
                 "avis_commission_eval": "cm_date", "signature": "signature"}


def revisions_summary(versions):
    """Each révision of the year with what it changed against its parent (story 178: « combien de révisions et pourquoi »)."""
    by_id = {version.id: version for version in versions}
    out = []
    for version in versions:
        parent = by_id.get(version.parent_id)
        change = diff([ligne_dict(row) for row in parent.lignes] if parent else [], [ligne_dict(row) for row in version.lignes])
        out.append({"revision": version.revision, "status": version.status, "reason": version.reason,
                    "validated_on": version.validated_on.isoformat() if version.validated_on else None,
                    "published_on": version.published_on.isoformat() if version.published_on else None,
                    "added": len(change["added"]), "changed": len({c["numero"] for c in change["changed"]}),
                    "removed": len(change["removed"])})
    return out


def plan_echeances(version, today):
    """Art. 8: notification to the control commissions by the end of February; publication at least 30 days before the
    earliest procedure start of the version. Both regulatory, from the version's own dates."""
    out = [{"rule_id": "plan_notification", "label_fr": "Notification du plan aux commissions de contrôle",
            "due": date(version.year, 3, 1) - timedelta(days=1), "source": "Décret 2014-1039, art. 8",
            "category": "reglementaire"}]
    starts = [date.fromisoformat(row.jalons["publication"]) for row in version.lignes
              if row.status != "annulée" and (row.jalons or {}).get("publication")]
    if starts:
        out.append({"rule_id": "plan_publication", "label_fr": "Publication du plan prévisionnel",
                    "due": min(starts) - timedelta(days=30), "source": "Décret 2014-1039, art. 8 (30 j avant toute procédure)",
                    "category": "reglementaire"})
    for row in out:
        row["done"] = row["rule_id"] == "plan_publication" and bool(version.published_on and version.published_on <= row["due"])
        row["state"] = "done" if row["done"] else ("late" if row["due"] < today else "ok")
        row["due"] = row["due"].isoformat()
    return out


def warnings_art12(views, versions):
    """A dossier in Publication less than 7 days after the publication of the version holding its line, or whose line is in
    no published version: a warning, never a block (« urgence impérieuse » lifts it, with its reason)."""
    published = [version for version in versions if version.published_on]
    out = []
    for view in views:
        if view.get("phase", 0) < 1:
            continue
        holders = [version for version in published if any(row.dossier_ref == view["ref"] for row in version.lignes)]
        pub = next((row["value"] for row in view.get("dates", []) if row["kind"] in ("tunepsInsertion", "opening") and row.get("value")), None)
        if not holders:
            out.append({"ref": view["ref"], "kind": "hors_plan_publie",
                        "detail": "Ligne absente de toute version publiée du plan (art. 8 et 12)"})
        elif pub and date.fromisoformat(pub) < min(version.published_on for version in holders) + timedelta(days=7):
            out.append({"ref": view["ref"], "kind": "plan_delai_7j",
                        "detail": "Procédure engagée moins de 7 jours après la publication du plan ou de sa révision (art. 12)"})
    return out


# --- versions (session) -----------------------------------------------------------------------------------------------

def versions(session, year):
    return list(session.scalars(select(PlanVersion).where(PlanVersion.year == year).order_by(PlanVersion.revision)))


def current(session, year):
    validated = [version for version in versions(session, year) if version.status == "validé"]
    return validated[-1] if validated else None


def draft(session, year):
    return next((version for version in versions(session, year) if version.status == "brouillon"), None)


def open_revision(session, year, reason, actor):
    """A draft révision from the current validated plan; a new line or a change always lands here first."""
    existing = draft(session, year)
    if existing:
        return existing
    base = current(session, year)
    version = PlanVersion(year=year, revision=(max((v.revision for v in versions(session, year)), default=-1) + 1),
                          status="brouillon", reason=reason, parent_id=base.id if base else None)
    for row in (base.lignes if base else []):
        version.lignes.append(PlanLigne(**{field: getattr(row, field) for field in FIELDS},
                                        numero=row.numero, sources=dict(row.sources or {})))
    session.add(version)
    session.add(Audit(actor=actor, action="plan_revision", target=f"plan:{year}", after=f"révision {version.revision}", reason=reason))
    session.flush()
    return version


def add_line(session, version, ligne, reason, actor):
    if version.status != "brouillon":
        raise ValueError("Une version validée ne change plus : ouvrez une révision")
    numero = ligne.get("numero") or str(max((int(row.numero) for row in version.lignes if str(row.numero).isdigit()), default=0) + 1)
    row = PlanLigne(numero=numero, change_reason=reason, sources=ligne.get("sources") or {},
                    **{field: ligne.get(field) for field in FIELDS if field != "status"}, status="active")
    version.lignes.append(row)
    session.add(Audit(actor=actor, action="plan_ligne", target=f"plan:{version.year}:{numero}", after=ligne.get("objet"), reason=reason))
    session.flush()
    return row


def edit_line(session, version, numero, changes, reason, actor):
    if version.status != "brouillon":
        raise ValueError("Une version validée ne change plus : ouvrez une révision")
    row = next((item for item in version.lignes if item.numero == numero), None)
    if row is None:
        raise LookupError("Ligne introuvable")
    unknown = set(changes) - set(FIELDS)
    if unknown:
        raise ValueError(f"Champ inconnu : {', '.join(sorted(unknown))}")
    before = ligne_dict(row)
    for field, value in changes.items():
        setattr(row, field, value)
    row.change_reason = reason
    session.add(Audit(actor=actor, action="plan_modif", target=f"plan:{version.year}:{numero}",
                      before=str({k: before[k] for k in changes}), after=str(changes), reason=reason))
    session.flush()
    return row


def validate(session, version, actor, today):
    if version.status != "brouillon":
        raise ValueError("Cette version est déjà validée")
    version.status, version.validated_by, version.validated_on = "validé", actor, today
    session.add(Audit(actor=actor, action="plan_validation", target=f"plan:{version.year}", after=f"révision {version.revision}"))
    session.flush()
    return version


def record_publication(session, version, day, actor):
    if version.status != "validé":
        raise ValueError("Seule une version validée se publie")
    version.published_on = day
    session.add(Audit(actor=actor, action="plan_publication", target=f"plan:{version.year}", after=day.isoformat()))
    session.flush()
    return version


# --- the two-sheet file ------------------------------------------------------------------------------------------------

HEADERS = ["N°", "Objet", "Coût estimé (mDT)", "Délai d'exécution (j)", "Mode", "Procédure", "Financement",
           *[MILESTONES_FR[m] for m in MILESTONES], "Dossier"]
SHEETS = {"AO": "Appels d'offres", "consultation": "Consultations"}


def export(version):
    """The plan in the two-sheet layout (appels d'offres, consultations), dates dd/mm/yyyy, amounts in thousand TND."""
    book = Workbook()
    book.remove(book.active)
    for kind, title in SHEETS.items():
        sheet = book.create_sheet(title)
        sheet.append([f"Plan prévisionnel {version.year} — révision {version.revision}"
                      + (f", validée le {version.validated_on:%d/%m/%Y}" if version.validated_on else " (projet)")])
        sheet.append(HEADERS)
        for row in version.lignes:
            if row.type != kind or row.status == "annulée":
                continue
            jalons = row.jalons or {}
            sheet.append([row.numero, row.objet, row.cout_estime_kdt, row.delai_execution_jours, row.mode, row.procedure,
                          row.financement, *[_dmy(jalons.get(m)) for m in MILESTONES], row.dossier_ref])
    out = BytesIO()
    book.save(out)
    return out.getvalue()


# The AFI's own file (« المخطط التقديري للصفقات », September 2026 update): two Arabic sheets, header on row 7, the nine
# planned dates as months on row 8. Each column is mapped by its header to a jalon; the column the app has no jalon for
# (transmission to the commission / to the PDG) is kept under its own key so nothing read is lost.
AFI_SHEETS = {"طلبات العروض": "AO", "الإستشارات": "consultation"}
AFI_JALONS = [("كراس الشروط", "cdc_pret"), ("الإعلان", "publication"), ("فتح العروض", "ouverture"),
              ("تعهد لجنة", "evaluation"), ("للإحالة", "transmission"), ("إجابة لجنة", "avis_commission_eval"),
              ("رأي السيد", "avis_commission_eval"), ("نشر النتائج", "attribution"), ("تبليغ", "signature"),
              ("بداية الإنجاز", "commencement")]
AFI_MONTHS = {"جانفي": 1, "حانفي": 1, "فيفري": 2, "مارس": 3, "أفريل": 4, "افريل": 4, "ماي": 5, "جوان": 6, "جويلية": 7,
              "أوت": 8, "اوت": 8, "سبتمبر": 9, "أكتوبر": 10, "اكتوبر": 10, "نوفمبر": 11, "ديسمبر": 12}


def afi_month(value):
    """« أفريل 2026 » → the month's last day (a jalon planned « in April » is late only after April); « جويلية وأوت 2026 »
    → the later month; a date cell stays that date; anything else → None."""
    import calendar
    import re
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = str(value or "")
    # each month takes the year written after it: « ديسمبر 2026 وجانفي 2027 » → janvier 2027, not décembre 2027
    found = sorted((match.start(), m) for word, m in AFI_MONTHS.items() for match in re.finditer(word, text))
    years = [(match.start(), int(match.group())) for match in re.finditer(r"20\d\d", text)]
    pairs = [(next((y for at, y in years if at > pos), None), m) for pos, m in found]
    pairs = [(y, m) for y, m in pairs if y]
    if not pairs:
        return None
    year, month = max(pairs)
    return date(year, month, calendar.monthrange(year, month)[1]).isoformat()


def _clean(value):
    return " ".join(str(value).split()) if value not in (None, "") else None


def import_afi_xlsx(book):
    lignes = []
    for title, kind in AFI_SHEETS.items():
        if title not in book.sheetnames:
            continue
        rows = list(book[title].iter_rows(values_only=True))
        top = next((i for i, r in enumerate(rows) if r and str(r[0] or "").strip() == "رقم"), None)
        if top is None:
            raise ValueError(f"En-tête « رقم » introuvable dans la feuille « {title} »")
        head = [str(c or "").strip() for c in rows[top]]
        sub = [str(c or "").strip() for c in rows[top + 1]]
        col = lambda word: next((i for i, h in enumerate(head) if word in h), None)  # noqa: E731
        c_cost, c_delay, c_mode, c_proc = col("الكلفة"), col("آجال"), col("طريقة"), col("الإجراءات")
        c_fin = col("التمويل")
        jalon_cols = [(i, key) for i, h in enumerate(sub) for word, key in AFI_JALONS if h and word in h]
        for values in rows[top + 2:]:
            if not values or not isinstance(values[0], (int, float)):
                continue  # the total line and the footnotes
            at = lambda i: values[i] if i is not None and i < len(values) else None  # noqa: E731
            jalons = {m: None for m in MILESTONES}
            raw = {}
            for i, key in jalon_cols:
                jalons[key] = afi_month(at(i))
                raw[key] = _clean(at(i))
            prefix = "" if kind == "AO" else "C-"
            lignes.append({"numero": f"{prefix}{int(values[0])}", "type": kind, "objet": _clean(at(1)),
                           "cout_estime_kdt": at(c_cost), "delai_execution_jours": at(c_delay),
                           "mode": _clean(at(c_mode)) or ("consultation" if kind == "consultation" else None),
                           "procedure": _clean(at(c_proc)), "financement": _clean(at(c_fin)), "jalons": jalons,
                           "dossier_ref": None, "status": "active",
                           "sources": {"jalons": "mois prévus au plan de l'AFI, lus comme fin de mois", "lu": raw}})
    if not lignes:
        raise ValueError("Aucune ligne lue dans les feuilles « طلبات العروض » et « الإستشارات »")
    return lignes


def import_xlsx(content):
    """Reads the AFI's own plan file (Arabic sheets) or the two-sheet layout written by `export` (header on row 2)."""
    book = load_workbook(BytesIO(content), data_only=True, read_only=True)
    if set(AFI_SHEETS) & set(book.sheetnames):
        return import_afi_xlsx(book)
    lignes = []
    for kind, title in SHEETS.items():
        if title not in book.sheetnames:
            continue
        rows = list(book[title].iter_rows(values_only=True))
        header = [str(cell or "").strip() for cell in rows[1]] if len(rows) > 1 else []
        if header[:len(HEADERS)] != HEADERS:
            raise ValueError(f"En-têtes inattendues dans la feuille « {title} »")
        for values in rows[2:]:
            if not values or values[0] in (None, ""):
                continue
            cells = dict(zip(HEADERS, values))
            lignes.append({"numero": str(cells["N°"]), "type": kind, "objet": cells["Objet"],
                           "cout_estime_kdt": cells["Coût estimé (mDT)"], "delai_execution_jours": cells["Délai d'exécution (j)"],
                           "mode": cells["Mode"], "procedure": cells["Procédure"], "financement": cells["Financement"],
                           "jalons": {m: _iso(cells[MILESTONES_FR[m]]) for m in MILESTONES}, "dossier_ref": cells["Dossier"],
                           "status": "active"})
    return lignes


LINK_THRESHOLD = 0.8
UNCONFIRMED_LINK = "rapproché par l'objet ({score:.0%}), à confirmer"


def propose_links(lignes, dossiers, threshold=LINK_THRESHOLD):
    """Story 168: each plan line's likely dossier, by the similarity of their objets, one-to-one, best pairs first; pure.
    `dossiers` are (ref, objet, hors_plan); a dossier marked « غير مبرمج » is never linked."""
    import difflib
    import re
    norm = lambda text: " ".join(re.sub(r"[^\w ]", " ", text or "").split())  # noqa: E731
    pairs = sorted(((difflib.SequenceMatcher(None, norm(objet), norm(ligne["objet"])).ratio(), ligne["numero"], ref)
                    for ref, objet, hors_plan in dossiers if not hors_plan for ligne in lignes if not ligne.get("dossier_ref")),
                   reverse=True)
    used_lines, used_refs, out = set(), set(), {}
    for score, numero, ref in pairs:
        if score < threshold:
            break
        if numero in used_lines or ref in used_refs:
            continue
        used_lines.add(numero); used_refs.add(ref)
        out[numero] = (ref, score)
    return out


def confirm_link(session, ligne_id, actor):
    """The chargé confirms (or the app keeps unconfirmed) a proposed line ↔ dossier link; app metadata, not a plan change."""
    row = session.get(PlanLigne, ligne_id)
    if not row or not row.dossier_ref:
        raise ValueError("Aucun dossier proposé pour cette ligne")
    row.sources = {**(row.sources or {}), "dossier_ref": f"confirmé par {actor}"}
    session.add(Audit(actor=actor, action="plan_link", target=f"plan_ligne:{row.id}", after=row.dossier_ref))
    session.flush()
    return row


def commit_import(session, year, lignes, actor):
    """The imported plan as révision 0, validated: it is the plan the AFI already adopted. Lines are linked to their
    likely dossier (story 168), each link « à confirmer »."""
    if versions(session, year):
        raise ValueError(f"Le plan {year} existe déjà : modifiez-le par une révision")
    from .db import Dossier
    links = propose_links(lignes, [(d.ref, d.objet, d.hors_plan) for d in session.scalars(select(Dossier))])
    for ligne in lignes:
        if ligne["numero"] in links:
            ref, score = links[ligne["numero"]]
            ligne["dossier_ref"] = ref
            ligne["sources"] = {**(ligne.get("sources") or {}), "dossier_ref": UNCONFIRMED_LINK.format(score=score)}
    version = PlanVersion(year=year, revision=0, status="validé", validated_by=actor, reason="plan importé")
    for ligne in lignes:
        version.lignes.append(PlanLigne(numero=ligne["numero"], sources=ligne.get("sources") or {}, **{field: ligne.get(field) for field in FIELDS}))
    session.add(version)
    session.add(Audit(actor=actor, action="plan_import", target=f"plan:{year}", after=f"{len(lignes)} lignes"))
    session.flush()
    return version


def _dmy(iso):
    return date.fromisoformat(iso).strftime("%d/%m/%Y") if iso else None


def _iso(value):
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    day, month, year = str(value).split("/")
    return date(int(year), int(month), int(day)).isoformat()
