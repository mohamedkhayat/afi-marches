"""Document, proposal and draft routes sharing the app's session factory."""
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import documents, proposals, store
from .agent import draft, edit, extract, legal, studio, stt, voice
from .agent.models import Document, Draft, Proposal
from .db import Audit


class Decision(BaseModel):
    value: str | None = None
    reason: str | None = None
    document_ids: list[int] = Field(default_factory=list)


class DraftRequest(BaseModel):
    modele: str
    values: dict[str, str] = Field(default_factory=dict)


class SlotsRequest(BaseModel):
    values: dict[str, str]


class OffersRequest(BaseModel):
    offer_ids: list[int] = Field(min_length=1, max_length=20)
    cdc_id: int | None = None


class EditRequest(BaseModel):
    slot: str
    instruction: str = Field(min_length=1, max_length=5000)
    document_ids: list[int] = Field(default_factory=list)  # what the agent may read to suggest an empty field


class Speech(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    lang: str = "fr"


class MailEdit(BaseModel):
    subject: str | None = Field(default=None, min_length=1, max_length=500)
    body: str | None = Field(default=None, min_length=1, max_length=20000)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=10000)


def edit_context(session, row, document_ids, today):
    """Facts the agent may use to suggest a field: the dossier's view and the text of the documents the chargé chose."""
    from .db import Dossier
    view = store.dossier_view(session.get(Dossier, row.dossier_id), today)
    docs = [documents.get_document(session, i, row.dossier_id) for i in document_ids]
    return {"dossier": {k: view.get(k) for k in ("ref", "objet", "phase", "dates", "echeances")},
            "documents": [{"filename": d.filename, "text": "\n".join(p.get("text", "") for p in d.pages)[:6000]} for d in docs]}


def build_router(db, now, model):
    router = APIRouter()
    actor = "S. Ben Ali"

    def get(session, cls, id):
        row = session.get(cls, id)
        if row is None:
            raise HTTPException(404, "Introuvable")
        return row

    @router.get("/api/dossiers/{ref:path}/documents")
    def document_list(ref: str, session=Depends(db)):
        dossier = documents.dossier_by_ref(session, ref)
        return [documents.view(row) for row in session.scalars(select(Document).where(Document.dossier_id == dossier.id))]

    @router.post("/api/dossiers/{ref:path}/documents")
    async def upload(ref: str, file: UploadFile, session=Depends(db), client=Depends(model)):
        dossier = documents.dossier_by_ref(session, ref)
        content = await file.read(documents.MAX_BYTES + 1)
        row = documents.upload(session, dossier, file.filename or "document", content, actor, client)
        return documents.view(row)

    @router.post("/api/documents/{id}/extract")
    def extraction(id: int, session=Depends(db), client=Depends(model)):
        get(session, Document, id)
        result = extract.extract(id, session=session, client=client)
        session.flush()
        session.expire_all()
        return result

    @router.get("/api/dossiers/{ref:path}/proposals")
    def proposal_list(ref: str, session=Depends(db)):
        dossier = documents.dossier_by_ref(session, ref)
        return [proposals.view(row) for row in session.scalars(select(Proposal).where(Proposal.dossier_id == dossier.id))]

    def decision_route(action):
        def decision(id: int, body: Decision = Decision(), session=Depends(db), client=Depends(model)):
            proposal = get(session, Proposal, id)
            if action == "regenerate":
                if proposal.status != "pending":
                    raise HTTPException(409, "Cette proposition a déjà été traitée")
                if proposal.kind == "edit":
                    row = get(session, Draft, proposal.source["draft_id"])
                    replacement = edit.propose_edit(session, row, proposal.source["slot"], proposal.source["instruction"], client=client)
                    proposals.decide(session, proposal, action, actor, reason=body.reason)
                    return {"proposal": proposals.view(proposal), "replacement": proposals.view(replacement)}
                if proposal.confidence_reason == "ocr":
                    document = documents.get_document(session, proposal.document_id)
                    document.pages = documents.read_pages(document.filename, document.content, client, force_ocr=True)
                # Supersede only if a replacement extraction succeeds.
                proposals.decide(session, proposal, action, actor, reason=body.reason)
                result = extract.extract(proposal.document_id, session=session, client=client, context_document_ids=body.document_ids)
                return {"proposal": proposals.view(proposal), "replacement": result}
            proposals.decide(session, proposal, action, actor, body.value, body.reason)
            session.flush()
            session.expire_all()
            dossier = documents.dossier_by_ref(session, proposal.dossier_id)
            return {"proposal": proposals.view(proposal), "dossier": store.dossier_view(dossier, now())}
        return decision

    for action in ("accept", "correct", "refuse", "regenerate"):
        router.add_api_route("/api/proposals/{id}/" + action, decision_route(action), methods=["POST"])

    @router.post("/api/dossiers/{ref:path}/drafts")
    def create_draft(ref: str, body: DraftRequest, session=Depends(db)):
        dossier = documents.dossier_by_ref(session, ref)
        try:
            prepared = draft.draft(body.modele, store.dossier_view(dossier, now()), today=now(), values=body.values)
        except ValueError as error:  # unknown modèle, a modèle rule (art. 119) or the decision guard (art. 62)
            raise HTTPException(422, str(error)) from error
        return draft.view(draft.save(session, dossier.id, prepared, actor))

    @router.get("/api/dossiers/{ref:path}/drafts")
    def draft_list(ref: str, session=Depends(db)):
        dossier = documents.dossier_by_ref(session, ref)
        return [draft.view(row) for row in session.scalars(select(Draft).where(Draft.dossier_id == dossier.id))]

    @router.post("/api/drafts/{id}/edit")
    def edit_draft(id: int, body: SlotsRequest, session=Depends(db)):
        row = get(session, Draft, id)
        try:
            draft.update_slots(session, row, body.values, actor)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        return draft.view(row)

    @router.post("/api/drafts/{id}/propose-edit")
    def propose_edit(id: int, body: EditRequest, session=Depends(db), client=Depends(model)):
        row = get(session, Draft, id)
        context = edit_context(session, row, body.document_ids, now())
        try:
            return proposals.view(edit.propose_edit(session, row, body.slot, body.instruction, client=client, context=context))
        except RuntimeError:
            raise HTTPException(503, "Agent indisponible pour le moment.")

    @router.post("/api/drafts/{id}/propose-from-offers")
    def propose_from_offers(id: int, body: OffersRequest, session=Depends(db), client=Depends(model)):
        """Story 199: « plis reçus » and « tableau comparatif » proposed from the joined offers; the chargé decides."""
        row = get(session, Draft, id)
        try:
            return [proposals.view(p) for p in edit.propose_from_offers(session, row, body.offer_ids, body.cdc_id, client=client)]
        except RuntimeError:
            raise HTTPException(503, "Agent indisponible pour le moment.")

    @router.post("/api/drafts/{id}/validate")
    def validate_draft(id: int, session=Depends(db)):
        row = get(session, Draft, id)
        try:
            draft.validate(session, row, actor)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        return draft.view(row)

    @router.get("/api/drafts/{id}/export")
    def export_draft(id: int, format: str = "docx", session=Depends(db)):
        row = get(session, Draft, id)
        content = draft.export(row, format)
        mime = "application/pdf" if format == "pdf" else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        return Response(content, media_type=mime, headers={"Content-Disposition": f'attachment; filename="projet-{id}.{format}"'})

    # Document catalogue and studio (module 31). Nothing here sends a mail: the person sends it from their own mailbox.
    @router.get("/api/documents/catalogue")
    def document_catalogue():
        return studio.catalogue()

    @router.get("/api/dossiers/{ref:path}/attendus")
    def expected_documents(ref: str, session=Depends(db)):
        dossier = documents.dossier_by_ref(session, ref)
        drafts = [draft.view(row) for row in session.scalars(select(Draft).where(Draft.dossier_id == dossier.id))]
        return studio.expected(store.dossier_view(dossier, now()), drafts)

    @router.get("/api/drafts/{id}/mentions")
    def draft_mentions(id: int, session=Depends(db)):
        row = get(session, Draft, id)
        try:
            return studio.check_mentions(row)
        except LookupError as error:
            raise HTTPException(404, str(error)) from error

    @router.get("/api/drafts/{id}/tuneps")
    def draft_tuneps(id: int, session=Depends(db)):
        row = get(session, Draft, id)
        if row.status != "validated":
            raise HTTPException(409, "Validez le document avant de le reporter dans TUNEPS")
        return studio.tuneps_fields(row.modele, row.slots)

    @router.post("/api/drafts/{id}/courriel")
    def cover_mail(id: int, session=Depends(db)):
        row = get(session, Draft, id)
        try:
            return studio.view(studio.compose(session, documents.dossier_by_ref(session, row.dossier_id), row, actor))
        except LookupError as error:
            raise HTTPException(404, str(error)) from error

    @router.get("/api/dossiers/{ref:path}/courriels")
    def mail_list(ref: str, session=Depends(db)):
        dossier = documents.dossier_by_ref(session, ref)
        return [studio.view(row) for row in session.scalars(select(studio.Courriel).where(studio.Courriel.dossier_id == dossier.id))]

    @router.patch("/api/courriels/{id}")
    def edit_mail(id: int, body: MailEdit, session=Depends(db)):
        row = get(session, studio.Courriel, id)
        for field in ("subject", "body"):
            value = getattr(body, field)
            if value is not None:
                setattr(row, field, value)
        row.status = "brouillon"  # an edited mail is validated again
        return studio.view(row)

    @router.post("/api/courriels/{id}/validation")
    def validate_mail(id: int, session=Depends(db)):
        row = get(session, studio.Courriel, id)
        row.status = "validé"
        session.add(Audit(actor=actor, action="validate", dossier_id=row.dossier_id, target=f"courriel:{row.id}", after="validé"))
        return studio.view(row)

    @router.get("/api/courriels/{id}/eml")
    def mail_file(id: int, session=Depends(db)):
        row = get(session, studio.Courriel, id)
        attached = session.get(Draft, row.draft_id) if row.draft_id else None
        try:
            content = studio.eml(row, draft.export(attached) if attached is not None and attached.status == "validated" else None)
        except ValueError as error:
            raise HTTPException(409, str(error)) from error
        return Response(content, media_type="message/rfc822",
                        headers={"Content-Disposition": f'attachment; filename="courriel-{id}.eml"'})

    @router.get("/api/legal/search")
    def legal_search(q: str, session=Depends(db)):
        return legal.search(q, at=now())

    @router.get("/api/legal/articles/{article_id:path}")
    def legal_article(article_id: str):
        if article_id not in legal.articles():
            raise HTTPException(404, "Article introuvable")
        return legal.articles()[article_id]

    @router.get("/api/legal/toc")
    def toc(node: str = "toc"):
        return legal.toc(node)

    @router.post("/api/agent/ask")
    def ask(body: Question, client=Depends(model)):
        try:
            return legal.answer(body.question, at=now(), client=client)
        except ValueError as error:  # citation guard: the model's answer is refused, never shown
            raise HTTPException(422, str(error)) from error

    @router.get("/api/agent/voice")
    def voice_status():
        return voice.status()

    @router.post("/api/agent/speakable")
    def voice_text(body: Speech):
        return voice.speakable(body.text, body.lang)

    @router.post("/api/agent/speak")
    def voice_audio(body: Speech):
        try:
            return Response(voice.synthesize(body.text, body.lang), media_type="audio/wav")
        except RuntimeError as error:
            raise HTTPException(503, str(error)) from error

    @router.post("/api/agent/transcribe")
    async def transcribe(file: UploadFile):
        return stt.transcribe(await file.read(10 * 1024 * 1024 + 1), Path(file.filename or "audio.webm").suffix)

    return router
