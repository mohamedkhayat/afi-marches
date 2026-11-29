"""Execution data saved per lot (story 85, workstream A): the ordres de service (commencement, arrêt, reprise), the delay,
the avancement physique, the décomptes, the penalty clause, the guarantees and the receptions. A person enters or
confirms every value; the app computes from them: execution.analyse (delays, penalties) and the deadlines the decree
sets on each décompte (art. 101 constatation, art. 103 mandatement and paiement) and after the réception définitive
(art. 104), with the delays of data/rules.json."""
from datetime import date, datetime, timedelta
import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import JSON, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from . import execution, forecast
from .db import Audit, Base, Dossier, Lot
from .routes_cycle import ACTOR
from .rules import RULES


class LotExecution(Base):
    __tablename__ = "lot_execution"
    id: Mapped[int] = mapped_column(primary_key=True)
    lot_id: Mapped[int] = mapped_column(ForeignKey("lot.id"), unique=True)
    data: Mapped[dict] = mapped_column(JSON)
    updated_by: Mapped[str] = mapped_column(String(80))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


class OrdreService(BaseModel):
    n: str = Field(min_length=1, max_length=20)
    date: date
    kind: Literal["commencement", "arret", "reprise", "autre"]
    objet: str = Field("", max_length=300)


class Decompte(BaseModel):
    n: int = Field(ge=1)
    periode: str = Field("", max_length=120)
    montant: float = Field(gt=0)
    recu_le: date
    constate_le: date | None = None
    paye_le: date | None = None


class ExecutionIn(BaseModel):
    type_prestation: Literal["travaux", "fournitures"] = "travaux"
    duration_days: int = Field(gt=0)
    amount_ttc: float = Field(gt=0)
    physical_pct: float = Field(ge=0, le=100)
    penalty_per_day: float = Field(ge=0)
    penalty_cap: float = Field(ge=0)
    ordres_service: list[OrdreService]
    decomptes: list[Decompte] = []
    caution_definitive: float | None = Field(None, ge=0)
    retenue_garantie: float | None = Field(None, ge=0)
    garantie_mois: int = Field(12, ge=0, le=120)
    reception_provisoire: date | None = None
    reception_definitive: date | None = None

    @model_validator(mode="after")
    def one_commencement(self):
        if sum(o.kind == "commencement" for o in self.ordres_service) != 1:
            raise ValueError("Un et un seul ordre de service de commencement")
        stops = sorted((o for o in self.ordres_service if o.kind in ("arret", "reprise")), key=lambda o: o.date)
        if any(a.kind == b.kind for a, b in zip(stops, stops[1:])) or (stops and stops[0].kind != "arret"):
            raise ValueError("Chaque ordre d'arrêt est suivi d'un ordre de reprise")
        return self


def normalise(data: dict) -> dict:
    """Records saved before the ordres de service existed (start + suspensions) read as ordres de service."""
    if "ordres_service" in data:
        return data
    os_ = [{"n": "OS 1", "date": data["start"], "kind": "commencement", "objet": ""}]
    for i, s in enumerate(data.get("suspensions") or []):
        os_ += [{"n": f"OS {len(os_) + 1}", "date": s["from"], "kind": "arret", "objet": ""},
                {"n": f"OS {len(os_) + 2}", "date": s["to"], "kind": "reprise", "objet": ""}]
    rest = {k: v for k, v in data.items() if k not in ("start", "suspensions", "paid_ttc", "difficulties")}
    decomptes = [{"n": 1, "periode": "", "montant": data["paid_ttc"], "recu_le": data["start"], "paye_le": data["start"]}] \
        if data.get("paid_ttc") else []
    return {**rest, "ordres_service": os_, "decomptes": decomptes}


def marche_of(x: ExecutionIn, today: date) -> dict:
    """The input of execution.analyse: start from the OS de commencement, suspensions from the arrêt / reprise pairs,
    paid from the décomptes marked paid."""
    os_ = sorted(x.ordres_service, key=lambda o: o.date)
    start = next(o.date for o in os_ if o.kind == "commencement")
    stops = [o for o in os_ if o.kind in ("arret", "reprise")]
    suspensions = [{"from": a.date, "to": b.date} for a, b in zip(stops[::2], stops[1::2])]
    if len(stops) % 2 and stops[-1].date < today:  # an arrêt still running: suspended until today
        suspensions.append({"from": stops[-1].date, "to": today})
    paid = sum(d.montant for d in x.decomptes if d.paye_le)
    return {"start": start, "duration_days": x.duration_days, "physical_pct": x.physical_pct, "amount_ttc": x.amount_ttc,
            "penalty_per_day": x.penalty_per_day, "penalty_cap": x.penalty_cap, "paid_ttc": paid or None,
            "suspensions": suspensions}


def _due(rule_id, base, done, today, note=""):
    r = RULES[rule_id]
    due = base + timedelta(days=r["days"])
    state = "done" if done else "late" if due < today else "soon" if (due - today).days <= 7 else "ok"
    return {"rule_id": rule_id, "label_fr": r["fr"], "label_ar": r.get("ar", r["fr"]), "due": due.isoformat(),
            "days": (due - today).days, "state": state, "source": r["source"], "category": r["category"],
            "base": base.isoformat(), "estimated": bool(note), "note": note}


def echeances(x: ExecutionIn, today: date) -> list[dict]:
    """Each décompte: constatation (art. 101, 8 j travaux / 15 j fournitures), mandatement (art. 103, 30 j from the
    constatation) and paiement (art. 103, 15 j from the ordre de paiement, estimated at the mandatement deadline).
    After the réception définitive: the règlement définitif (art. 104)."""
    out = []
    constat = "constat_travaux" if x.type_prestation == "travaux" else "constat_fournitures"
    for d in sorted(x.decomptes, key=lambda d: d.n):
        c = _due(constat, d.recu_le, bool(d.constate_le), today)
        base = d.constate_le or date.fromisoformat(c["due"])
        m = _due("mandatement", base, bool(d.paye_le), today, "" if d.constate_le else "à partir de la constatation estimée")
        p = _due("paiement", date.fromisoformat(m["due"]), bool(d.paye_le), today, "ordre de paiement estimé au mandatement")
        out += [{**e, "decompte": d.n} for e in (c, m, p)]
    if x.reception_definitive:
        out.append(_due("rd_soumission", x.reception_definitive, False, today))
    return out


def receptions(x: ExecutionIn, analysis: dict) -> dict:
    """Réception provisoire expected at the contractual end; définitive after the délai de garantie of the CCAP."""
    rp = x.reception_provisoire or analysis["contractual_end"]
    rd = x.reception_definitive or (rp + timedelta(days=round(x.garantie_mois * 365 / 12)))
    return {"provisoire": rp.isoformat(), "provisoire_estimee": x.reception_provisoire is None,
            "definitive": rd.isoformat(), "definitive_estimee": x.reception_definitive is None}


def summary(data):
    """One readable line for the audit log."""
    x = normalise(data)
    return (f"{len(x['ordres_service'])} OS · {x['duration_days']} j · avancement {x['physical_pct']} % · "
            f"{len(x.get('decomptes') or [])} décompte(s) · pénalité {x['penalty_per_day'] * 1000:g} ‰/j "
            f"plafonnée à {x['penalty_cap'] * 100:g} %")


def proposal(lot, today: date) -> dict:
    """What the app already knows for a lot with no execution data yet, every value with its source and « à confirmer »:
    the lot's amount and the contractual delay from the tracker, the commencement from the signature (+ the plan's
    7 days for the ordre de service) or from the dossier's estimated Exécution date, the nature from the objet, and the
    art. 171 cap of 5 %. The avancement physique is never guessed."""
    dos = lot.dossier
    dates = {d.kind: d.value for d in dos.dates if d.value}
    days, _ = forecast.GAP["commencement"]
    if dates.get("signature"):
        start = dates["signature"] + timedelta(days=days)
        start_src = f"signature du {dates['signature']:%d/%m/%Y} + {days} j (hypothèse interne AFI : ordre de service)"
    else:
        est = forecast.track(dates, today)[-1]["estimate"]
        start = date.fromisoformat(est) if est else None
        start_src = "date estimée de la phase Exécution (calendrier du dossier)" if est else None
    travaux = bool(re.search(r"travaux|أشغال|تهيئة", f"{dos.objet} {dos.nature or ''}", re.I))
    values = {"type_prestation": "travaux" if travaux else "fournitures", "duration_days": dos.contract_days,
              "amount_ttc": lot.amount, "physical_pct": None, "penalty_per_day": 0.001, "penalty_cap": 0.05,
              "ordres_service": [{"n": "OS 1", "date": start.isoformat(), "kind": "commencement", "objet": ""}] if start else [],
              "decomptes": [], "caution_definitive": None, "retenue_garantie": None, "garantie_mois": 12,
              "reception_provisoire": None, "reception_definitive": None}
    sources = {"type_prestation": "déduite de l'objet du dossier", "duration_days": "tracker AFI : délai contractuel" if dos.contract_days else None,
               "amount_ttc": "tracker AFI : montant du lot" if lot.amount else None, "commencement": start_src,
               "penalty_per_day": "taux usuel 1 ‰ par jour : à vérifier dans le CCAP",
               "penalty_cap": "Décret 2014-1039, art. 171 : 5 % sauf clause contraire du cahier des charges",
               "garantie_mois": "12 mois par défaut : à vérifier dans le CCAP"}
    out = {"values": values, "sources": sources,
           "missing": [k for k, v in (("duration_days", dos.contract_days), ("amount_ttc", lot.amount), ("commencement", start),
                                      ("physical_pct", None)) if v is None]}
    if start and dos.contract_days:
        end = start + timedelta(days=dos.contract_days)
        out["contractual_end"] = end.isoformat()
        out["time_pct"] = round(max(0, (today - start).days) / dos.contract_days * 100, 1) if today > start else 0
    return out


def lot_view(s, lot, today):
    row = s.query(LotExecution).filter_by(lot_id=lot.id).one_or_none()
    out = {"lot_id": lot.id, "num": lot.num, "attributaire": lot.attributaire, "amount": lot.amount,
           "saved": None, "analysis": None, "echeances": [], "receptions": None}
    if not row:
        out["proposed"] = proposal(lot, today)
    else:
        x = ExecutionIn.model_validate(normalise(row.data))
        marche = marche_of(x, today)
        analysis = execution.analyse(marche, today)
        out.update(saved={**x.model_dump(mode="json"), "updated_by": row.updated_by,
                          "updated_at": row.updated_at.isoformat(timespec="minutes")},
                   analysis=analysis, echeances=echeances(x, today), receptions=receptions(x, analysis),
                   marche={**marche, "start": marche["start"].isoformat(),  # what the arrêt simulation sends back
                           "suspensions": [{k: v.isoformat() for k, v in sp.items()} for sp in marche["suspensions"]]})
    return out


def router(db, now) -> APIRouter:
    r = APIRouter(prefix="/api")

    @r.get("/dossiers/{id_}/execution")
    def dossier_execution(id_: int, s=Depends(db)):
        dossier = s.get(Dossier, id_)
        if dossier is None:
            raise HTTPException(404, "Dossier introuvable")
        return {"phase_execution": any(d.kind == "signature" and d.value for d in dossier.dates),
                "lots": [lot_view(s, lot, now()) for lot in dossier.lots]}

    @r.put("/lots/{lot_id}/execution")
    def save(lot_id: int, body: ExecutionIn, s=Depends(db)):
        lot = s.get(Lot, lot_id)
        if lot is None:
            raise HTTPException(404, "Lot introuvable")
        data = body.model_dump(mode="json")
        row = s.query(LotExecution).filter_by(lot_id=lot_id).one_or_none()
        before = row.data if row else None
        if row:
            row.data, row.updated_by, row.updated_at = data, ACTOR, datetime.now()
        else:
            s.add(LotExecution(lot_id=lot_id, data=data, updated_by=ACTOR))
        s.add(Audit(actor=ACTOR, action="execution", dossier_id=lot.dossier_id, target=f"lot {lot.num} : suivi d'exécution",
                    before=None if before is None else summary(before), after=summary(data)))
        s.commit()
        return lot_view(s, lot, now())

    return r
