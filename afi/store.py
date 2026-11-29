"""Domain operations over the DB: import commit, dossier views, confirm/correct with audit."""
from dataclasses import asdict
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import forecast, rules
from .db import Audit, DateRef, Dossier, Flag, ImportBatch, Lot

FACT_KINDS = ("opening", "eval_sent", "eval_received", "dossier_complet")
# The event that moves a dossier out of each phase (rules.phase), in the order a chargé records them.
NEXT_EVENTS = {0: ["tunepsInsertion"], 1: ["opening", "eval_sent"], 2: ["eval_received"],
               3: ["dossier_complet", "cm_date"], 4: ["signature"], 5: []}
EVENT_ORDER = ["plan", "tunepsInsertion", "opening", "eval_sent", "eval_received", "dossier_complet", "cm_date", "signature"]
DECISIONS = ("approuvé", "approuvé avec réserves", "ajourné", "refusé")


def commit_import(s: Session, batch: ImportBatch, actor: str, confirm_green: bool = True) -> dict:
    if batch.committed_at:
        raise ValueError("import déjà validé")
    p = batch.preview
    created = dict(dossiers=0, lots=0, confirmed=0, provisional=0)
    for d in p["dossiers"]:
        if s.scalar(select(Dossier).where(Dossier.ref == d["ref"])):
            continue  # the app is the source of truth after the first import
        dos = Dossier(ref=d["ref"], tracker_no=d["tracker_no"], objet=d["objet"], nature=d["nature"],
                      contract_days=_int(d["contract_days"]), received=d["received"], hors_plan=d["hors_plan"],
                      attempt=d["attempt"], cm_decision=d["cm_decision"], ca_number=_str(d["ca_number"]),
                      ca_decision=d["ca_decision"], infructueux=d["infructueux"])
        dos.lots = [Lot(num=l["num"], attributaire=l["attributaire"], amount=l["amount"],
                        infructueux=l["infructueux"]) for l in d["lots"]]
        for kind, x in d["dates"].items():
            ok = confirm_green and x["status"] == "green"
            dos.dates.append(DateRef(kind=kind, value=date.fromisoformat(x["value"]) if x["value"] else None,
                                     raw=x["raw"], confirmed=ok, doubt=x["reason"], source=x["source"],
                                     decided_by=actor if ok else None, decided_at=datetime.now() if ok else None))
            created["confirmed" if ok else "provisional"] += 1
        dos.flags = [Flag(kind=f["kind"], level=f["level"], text=f["text"], source=f["source"]) for f in d["flags"]]
        s.add(dos)
        created["dossiers"] += 1
        created["lots"] += len(dos.lots)
    batch.committed_at = datetime.now()
    s.add(Audit(actor=actor, action="import", target=f"{batch.filename} ({p['sheet']})",
                after=str(created)))
    s.commit()
    return created


def _int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def _str(v):
    return None if v is None else str(v)


def facts_of(dos: Dossier) -> dict[str, rules.Fact]:
    return {d.kind: rules.Fact(d.value, d.confirmed, d.source) for d in dos.dates
            if d.kind in FACT_KINDS and d.value}


def evaluate(dos: Dossier, today: date) -> dict:
    facts = facts_of(dos)
    signed = any(d.kind == "signature" and d.value for d in dos.dates)
    ech = rules.compute(facts, today, signed=signed, closed=dos.infructueux)
    published = any(d.kind in ("tunepsInsertion", "opening") and d.value for d in dos.dates)
    cm_ok = bool(dos.cm_decision and "approuv" in dos.cm_decision.lower())
    ph = rules.phase(facts, published=published, cm_approved=cm_ok and not dos.infructueux, signed=signed)
    if dos.infructueux:
        ph = min(ph, 3)
    state, nxt = rules.dossier_state(ech)
    amounts = [l.amount for l in dos.lots if l.amount]
    return dict(echeances=ech, phase=ph, state=state, next=nxt,
                provisional=any(e.provisional and e.state != "done" and e.alert for e in ech),
                amount=sum(amounts) if amounts else None)


def _next_json(e: rules.Echeance | None, today: date, dos: Dossier) -> dict | None:
    if dos.infructueux:
        return dict(rule_id="relance", label_fr="Relance à décider", label_ar="إعادة الإعلان: في انتظار القرار",
                    due=None, days=None)
    if not e:
        return None
    return dict(rule_id=e.rule_id, label_fr=e.note_fr or e.label_fr, label_ar=e.label_ar,
                due=e.due.isoformat(), days=(e.due - today).days, category=e.category)


def portfolio(s: Session, today: date) -> dict:
    items = []
    for dos in s.scalars(select(Dossier).order_by(Dossier.id)):
        ev = evaluate(dos, today)
        items.append(dict(
            id=dos.id, ref=dos.ref, objet=dos.objet, phase=ev["phase"],
            state="wait" if dos.infructueux else ev["state"], provisional=ev["provisional"],
            next=_next_json(ev["next"], today, dos), amount=ev["amount"],
            lots=len(dos.lots), lots_infructueux=sum(l.infructueux for l in dos.lots),
            infructueux=dos.infructueux, hors_plan=dos.hors_plan, received=dos.received,
            attempt=dos.attempt, flags=len(dos.flags),
            j120_expired=any(e.rule_id == "j120" and e.note_fr for e in ev["echeances"])))
    kpi = dict(
        total=len(items),
        late=sum(i["state"] == "late" for i in items), soon=sum(i["state"] == "soon" for i in items),
        provisional=sum(i["provisional"] for i in items),
        amount=sum(i["amount"] or 0 for i in items),
        programmes=sum(i["phase"] == 0 for i in items),
        realises=sum(i["phase"] >= 4 and not i["infructueux"] for i in items),  # attributaire approved
        infructueux=sum(i["infructueux"] for i in items),
        non_programmes=sum(i["hors_plan"] for i in items),
        j120_expired=sum(i["j120_expired"] for i in items))
    return dict(today=today.isoformat(), kpi=kpi, items=items)


def dossier_view(dos: Dossier, today: date) -> dict:
    ev = evaluate(dos, today)
    return dict(
        id=dos.id, ref=dos.ref, objet=dos.objet, nature=dos.nature, contract_days=dos.contract_days,
        charge=dos.charge, phase=ev["phase"], state="wait" if dos.infructueux else ev["state"],
        provisional=ev["provisional"], amount=ev["amount"], infructueux=dos.infructueux,
        hors_plan=dos.hors_plan, attempt=dos.attempt, cm_decision=dos.cm_decision,
        ca_number=dos.ca_number, ca_decision=dos.ca_decision, next=_next_json(ev["next"], today, dos),
        lots=[dict(id=l.id, num=l.num, attributaire=l.attributaire, amount=l.amount, infructueux=l.infructueux)
              for l in dos.lots],
        dates=[dict(id=d.id, kind=d.kind, value=d.value and d.value.isoformat(), raw=d.raw,
                    confirmed=d.confirmed, doubt=d.doubt, source=d.source, decided_by=d.decided_by,
                    corrected=d.corrected, reason=d.reason) for d in dos.dates],
        echeances=[{**asdict(e), "due": e.due.isoformat(), "days": (e.due - today).days} for e in ev["echeances"]],
        next_events=[] if dos.infructueux else [k for k in NEXT_EVENTS[ev["phase"]] if not any(d.kind == k and d.value for d in dos.dates)],
        flags=[dict(kind=f.kind, level=f.level, text=f.text, source=f.source) for f in dos.flags],
        forecast=forecast.track({d.kind: d.value for d in dos.dates if d.value}, today,
                                next((e.due for e in ev["echeances"] if e.rule_id == "j120"), None)))


def confirm_date(s: Session, d: DateRef, actor: str) -> None:
    d.confirmed, d.decided_by, d.decided_at = True, actor, datetime.now()
    s.add(Audit(actor=actor, action="confirm", dossier_id=d.dossier_id, target=f"date:{d.kind}",
                before=d.value and d.value.isoformat(), after=d.value and d.value.isoformat()))
    s.commit()


def correct_date(s: Session, d: DateRef, value: date, actor: str, reason: str | None) -> None:
    before = d.value and d.value.isoformat()
    reason = (reason or "").strip() or None
    d.value, d.confirmed, d.corrected, d.reason = value, True, True, reason
    d.decided_by, d.decided_at, d.doubt = actor, datetime.now(), None
    s.add(Audit(actor=actor, action="correct", dossier_id=d.dossier_id, target=f"date:{d.kind}",
                before=before, after=value.isoformat(), reason=reason))
    s.commit()


def history(s: Session, dossier_id: int) -> list[dict]:
    rows = s.scalars(select(Audit).where(Audit.dossier_id == dossier_id).order_by(Audit.id))
    return [dict(at=a.at.isoformat(timespec="seconds"), actor=a.actor, action=a.action, target=a.target,
                 before=a.before, after=a.after, reason=a.reason) for a in rows]


def create_from_need(s: Session, need: dict, prepared: dict, actor: str, today: date) -> Dossier:
    """Save a prepared need as a programmé dossier: the person decided, the plan dates stay provisional."""
    year = today.year
    n = 1 + sum(1 for d in s.scalars(select(Dossier.ref)) if d.startswith("Projet ") and d.endswith(f"/{year}"))
    proc = prepared["procedure"]
    dos = Dossier(ref=f"Projet {n:02d}/{year}", objet=need["object"], nature=proc["procedure"], received=True)
    # shortcut: the estimate rides on lot 1 (the model has no estimate column yet); the flag says it is an estimate
    dos.lots = [Lot(num=1, amount=need["amount_ttc"])]
    pub = next(st for st in prepared["planning"] if st["rule_id"] is None)
    dos.dates = [DateRef(kind="plan", value=date.fromisoformat(pub["date"]), confirmed=False,
                         doubt="date proposée par « Préparer un marché », à confirmer", source=f"Préparer un marché · {pub['source']}")]
    dos.flags = [Flag(kind="estimation", level="info", source="Préparer un marché",
                      text=f"Montant estimé {need['amount_ttc']:,.0f} DT TTC · {proc['procedure']} · {proc['commission_fr'] or 'commission à déterminer'}".replace(",", " "))]
    s.add(dos)
    s.flush()
    s.add(Audit(actor=actor, action="create", dossier_id=dos.id, target=dos.ref, after=need["object"]))
    s.commit()
    return dos


def record_event(s: Session, dos: Dossier, kind: str, value: date, decision: str | None, actor: str, today: date) -> None:
    """A person records the event that moves the dossier on (publication, PV, envoi, rapport, avis, signature)."""
    if kind not in EVENT_ORDER[1:]:
        raise ValueError(f"événement inconnu : {kind}")
    if any(d.kind == kind and d.value for d in dos.dates):
        raise ValueError("date déjà saisie : utilisez « Corriger »")
    if value > today and kind != "opening":  # only the opening can be scheduled ahead (it is the date limite)
        raise ValueError("date dans le futur")
    # the plan date is a target, not an event: the real publication may come before or after it
    earlier = [d.value for d in dos.dates if d.value and d.kind in EVENT_ORDER[1:EVENT_ORDER.index(kind)]]
    if earlier and value < max(earlier):
        raise ValueError(f"date antérieure à l'étape précédente ({max(earlier).strftime('%d/%m/%Y')})")
    if kind == "cm_date":
        if decision not in DECISIONS:
            raise ValueError("décision de la commission requise")
        dos.cm_decision = decision
    dos.dates.append(DateRef(kind=kind, value=value, confirmed=True, source="Saisie dans l'application",
                             decided_by=actor, decided_at=datetime.now()))
    s.add(Audit(actor=actor, action="record", dossier_id=dos.id, target=f"date:{kind}",
                after=value.isoformat() + (f" · {decision}" if decision else "")))
    s.commit()
