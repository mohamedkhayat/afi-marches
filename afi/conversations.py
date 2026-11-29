"""Persistent turns and dossier focus, shared by HTTP and headless runs."""
from uuid import uuid4

from sqlalchemy import select

from .agent.models import ChatTurn, Conversation


def open_conversation(session, conversation_id, assistant, dossier=None):
    if conversation_id:
        conversation = session.get(Conversation, conversation_id)
        if conversation is None:
            raise LookupError("Conversation introuvable")
        if conversation.assistant != assistant:
            raise ValueError("Cette conversation appartient à un autre assistant")
    else:
        conversation = Conversation(id=str(uuid4()), assistant=assistant, focus={})
        session.add(conversation)
    if dossier is not None:
        if dossier != conversation.focus.get("dossier"):
            conversation.focus = {"dossier": dossier}
    return conversation


def history(session, conversation):
    rows = session.scalars(select(ChatTurn).where(ChatTurn.conversation_id == conversation.id).order_by(ChatTurn.id))
    return [{"message": row.user_message, "response": row.response} for row in rows]


def append(session, conversation, message, response):
    conversation.revision = (conversation.revision or 0) + 1
    session.add(ChatTurn(conversation_id=conversation.id, user_message=message, response=response))
