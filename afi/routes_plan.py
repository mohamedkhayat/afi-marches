"""Plan prévisionnel routes (SPEC module 28). A change goes into a draft révision; a person validates and publishes."""
from datetime import date

from fastapi import APIRouter, Depends, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import live, plan, store
from .db import Dossier

ACTOR = "S. Ben Ali"
CHEF = "Chef du service des marchés"


class Need(BaseModel):
    object: str | None = None
    category: str | None = None
    amount_ttc: float | None = Field(None, ge=0)
    financement: str | None = None
    debut_souhaite: date | None = None
    delai_execution_jours: int | None = Field(None, gt=0)
    urgent: bool = False
    dossier_ref: str | None = None


class Revision(BaseModel):
    year: int
    reason: str = Field(min_length=1)


class NewLine(BaseModel):
    ligne: dict
    reason: str = Field(min_length=1)


class Change(BaseModel):
    changes: dict
    reason: str = Field(min_length=1)


class Publication(BaseModel):
    day: date


def router(db, now):
    r = APIRouter(prefix="/api/plan")

    def get_version(s, id_):
        version = s.get(plan.PlanVersion, id_)
        if version is None:
            raise HTTPException(404, "version du plan introuvable")
        return version

    def announce(request, version, text_fr, text_ar):
        live.HUB.publish("plan", version.id, text_fr, text_ar, ACTOR)
        request.state.announced = True

    @r.get("")
    def overview(year: int | None = None, s=Depends(db)):
        """The plan of the year: its versions, the current one, the draft révision and its diff, the plan's échéances,
        planned against real milestones, the art. 12 warnings and the financing per source (art. 11)."""
        today = now()
        year = year or today.year
        versions = plan.versions(s, year)
        current, draft = plan.current(s, year), plan.draft(s, year)
        views = [store.dossier_view(row, today) for row in s.scalars(select(Dossier).order_by(Dossier.id))]
        base_lines = [plan.ligne_dict(row) for row in current.lignes] if current else []
        draft_lines = [plan.ligne_dict(row) for row in draft.lignes] if draft else None
        return {"year": year, "today": today.isoformat(),
                "versions": [{key: value for key, value in plan.version_view(v).items() if key != "lignes"}
                             | {"lignes": len(v.lignes)} for v in versions],
                "current": plan.version_view(current) if current else None,
                "draft": plan.version_view(draft) if draft else None,
                "diff": plan.diff(base_lines, draft_lines) if draft_lines is not None else None,
                "financement": {"avant": plan.financing(base_lines),
                                "apres": plan.financing(draft_lines) if draft_lines is not None else None},
                "echeances": plan.plan_echeances(current, today) if current else [],
                "execution": plan.execution_du_plan(base_lines, views, today),
                "revisions": plan.revisions_summary(versions),
                # a dossier of another year is not in this year's plan: only « …/<year> » references are checked
                "warnings": plan.warnings_art12([v for v in views if v["ref"].endswith(f"/{year}")], versions)}

    @r.post("/propose")
    def propose(need: Need):
        """Amine's proposal for a new project (no write): what is missing, or the line with its back-planned milestones."""
        return plan.propose_line(need.model_dump(), now())

    @r.post("/revisions")
    def open_revision(body: Revision, request: Request, s=Depends(db)):
        version = plan.open_revision(s, body.year, body.reason, ACTOR)
        s.commit()
        announce(request, version, f"Plan {body.year} : révision {version.revision} ouverte", f"المخطط {body.year}: مراجعة")
        return plan.version_view(version)

    @r.post("/revisions/{id_}/lignes")
    def add_line(id_: int, body: NewLine, request: Request, s=Depends(db)):
        version = get_version(s, id_)
        try:
            row = plan.add_line(s, version, body.ligne, body.reason, ACTOR)
        except ValueError as error:
            raise HTTPException(409, str(error))
        s.commit()
        announce(request, version, f"Plan : ligne {row.numero} ajoutée au projet de révision", "المخطط: سطر جديد")
        return plan.version_view(version)

    @r.patch("/revisions/{id_}/lignes/{numero}")
    def edit_line(id_: int, numero: str, body: Change, request: Request, s=Depends(db)):
        version = get_version(s, id_)
        try:
            plan.edit_line(s, version, numero, body.changes, body.reason, ACTOR)
        except LookupError as error:
            raise HTTPException(404, str(error))
        except ValueError as error:
            raise HTTPException(409, str(error))
        s.commit()
        announce(request, version, f"Plan : ligne {numero} modifiée dans le projet de révision", "المخطط: تعديل سطر")
        return plan.version_view(version)

    @r.post("/revisions/{id_}/validation")
    def validate(id_: int, request: Request, s=Depends(db)):
        version = get_version(s, id_)
        try:
            plan.validate(s, version, CHEF, now())
        except ValueError as error:
            raise HTTPException(409, str(error))
        s.commit()
        announce(request, version, f"Plan {version.year} : révision {version.revision} validée par {CHEF}", "المخطط: مراجعة مصادق عليها")
        return plan.version_view(version)

    @r.post("/versions/{id_}/publication")
    def published(id_: int, body: Publication, request: Request, s=Depends(db)):
        """The date the version was actually put online (TUNEPS, national site): the art. 12 delay runs from it."""
        version = get_version(s, id_)
        try:
            plan.record_publication(s, version, body.day, ACTOR)
        except ValueError as error:
            raise HTTPException(409, str(error))
        s.commit()
        announce(request, version, f"Plan {version.year} : publication de la révision {version.revision} enregistrée", "المخطط: نشر")
        return plan.version_view(version)

    @r.get("/versions/{id_}/export")
    def export(id_: int, s=Depends(db)):
        version = get_version(s, id_)
        name = f"plan-previsionnel-{version.year}-revision-{version.revision}.xlsx"
        return Response(plan.export(version), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        headers={"Content-Disposition": f'attachment; filename="{name}"'})

    @r.post("/lignes/{id_}/dossier")
    def confirm_link(id_: int, request: Request, s=Depends(db)):
        """Story 168: the chargé confirms the dossier proposed for a plan line."""
        try:
            row = plan.confirm_link(s, id_, ACTOR)
        except ValueError as error:
            raise HTTPException(422, str(error))
        s.commit()
        live.HUB.publish("plan", row.version_id, f"Ligne {row.numero} rattachée à {row.dossier_ref}", "", ACTOR)
        request.state.announced = True
        return plan.ligne_dict(row)

    @r.post("/import")
    async def import_plan(file: UploadFile, request: Request, year: int = Form(...), s=Depends(db)):
        try:
            lignes = plan.import_xlsx(await file.read())
            version = plan.commit_import(s, year, lignes, ACTOR)
        except ValueError as error:
            raise HTTPException(422, str(error))
        s.commit()
        announce(request, version, f"Plan {year} importé : {len(lignes)} lignes (révision 0)", "المخطط مستورد")
        return plan.version_view(version)

    return r
