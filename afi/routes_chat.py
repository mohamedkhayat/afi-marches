"""Mount B's HTTP routes with the same database and clock as the existing app."""
import os

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm.exc import StaleDataError

from .agent import chat, legal
from .agent.assistants import REGISTRY
from .agent.client import default_client
from .agent.models import Conversation
from . import conversations
from .routes_agent import build_router as agent_router


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=20000)
    conversation_id: str | None = None
    dossier: str | None = None
    assistant: str = "marches"
    document_ids: list[int] = Field(default_factory=list)
    reading: dict | None = None  # the letter and paragraph on screen: {draft_id, target, title}


def model_dependency():
    return default_client()


def build_router(Session, now):
    router = APIRouter()

    def db():
        with Session() as session:
            try:
                yield session
                session.commit()
            except LookupError as error:
                session.rollback()
                raise HTTPException(404, str(error)) from error
            except (ValueError, KeyError, TypeError) as error:
                session.rollback()
                raise HTTPException(422, str(error)) from error
            except StaleDataError as error:
                session.rollback()
                raise HTTPException(409, "La conversation a été modifiée. Rechargez-la.") from error
            except RuntimeError as error:
                session.rollback()
                raise HTTPException(503, "Agent indisponible pour cette opération.") from error

    @router.get("/api/assistants")
    def assistants():
        return [{"id": a.id, "name_fr": a.name_fr, "name_ar": a.name_ar, "scope": a.scope,
                 "tools": list(a.tools), "modeles": a.modeles, "available": bool(a.tools), "parent": a.parent,
                 "persona": a.persona or (REGISTRY[a.parent].persona if a.parent else None)} for a in REGISTRY.values()]

    @router.get("/api/agent/status")
    def status(client=Depends(model_dependency)):
        state = client.status()
        return {**state, "embeddings": "configured" if legal.embedding_model_path() else "unconfigured"}

    @router.post("/api/chat")
    def reply(body: ChatRequest, session=Depends(db), client=Depends(model_dependency)):
        return chat.reply(body.conversation_id, body.message, body.dossier, body.assistant,
                          session=session, client=client, document_ids=body.document_ids, today=now(), reading=body.reading)

    @router.get("/api/chat/{conversation_id}")
    def history(conversation_id: str, session=Depends(db)):
        conversation = session.get(Conversation, conversation_id)
        if conversation is None:
            raise HTTPException(404, "Conversation introuvable")
        return {"id": conversation.id, "focus": conversation.focus, "turns": conversations.history(session, conversation)}

    router.include_router(agent_router(db, now, model_dependency))
    return router
