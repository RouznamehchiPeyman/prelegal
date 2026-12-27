"""Chat that chooses a document and fills it in."""

import logging
import os
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException
from openai import OpenAIError
from pydantic import BaseModel, Field, ValidationError

from app.documents.prompt import system_prompt
from app.documents.turn import DocumentId, FieldId, Turn
from app.llm import complete
from app.text import Text

logger = logging.getLogger(__name__)
router = APIRouter()


class UserMessage(BaseModel):
    """What the user wrote."""

    role: Literal["user"]
    content: Text = Field(max_length=10_000)


class AssistantMessage(BaseModel):
    """An earlier AI reply. It has no limit, because the user can't shorten it."""

    role: Literal["assistant"]
    content: Text


class ChatRequest(BaseModel):
    """The conversation and the document so far."""

    today: date
    document: DocumentId | None
    fields: dict[FieldId, Text]
    messages: list[UserMessage | AssistantMessage] = Field(min_length=1)


@router.post("/chat")
def chat(request: ChatRequest) -> Turn:
    """Answer the latest message and say what to change in the document."""
    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(
            503, "AI chat isn't set up. Add OPENAI_API_KEY to the .env file and restart Prelegal."
        )
    prompt = system_prompt(request.document, request.fields, request.today)
    system = {"role": "system", "content": prompt}
    history = [message.model_dump() for message in request.messages]
    try:
        return complete([system, *history], Turn)
    except (OpenAIError, ValidationError) as error:
        # Log only the type: provider messages can contain part of the key or the user's details.
        logger.error("AI call failed: %s", type(error).__name__)
        raise HTTPException(502, "The AI couldn't answer. Please try again.") from None
