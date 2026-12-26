"""Chat that fills in the Mutual NDA."""

import logging
import os
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException
from openai import OpenAIError
from pydantic import BaseModel, Field, ValidationError

from app.documents.nda import FieldName, NdaTurn, system_prompt
from app.llm import complete

logger = logging.getLogger(__name__)
router = APIRouter()


class UserMessage(BaseModel):
    """What the user wrote."""

    role: Literal["user"]
    content: str = Field(max_length=10_000)


class AssistantMessage(BaseModel):
    """An earlier AI reply. It has no limit, because the user can't shorten it."""

    role: Literal["assistant"]
    content: str


class ChatRequest(BaseModel):
    """The conversation and the document so far. The server stores neither."""

    today: date
    fields: dict[FieldName, str]
    messages: list[UserMessage | AssistantMessage] = Field(min_length=1)


@router.post("/chat")
def chat(request: ChatRequest) -> NdaTurn:
    """Answer the latest message and say which fields to change."""
    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(
            503, "AI chat isn't set up. Add OPENAI_API_KEY to the .env file and restart Prelegal."
        )
    system = {"role": "system", "content": system_prompt(request.fields, request.today)}
    history = [message.model_dump() for message in request.messages]
    try:
        return complete([system, *history], NdaTurn)
    except (OpenAIError, ValidationError) as error:
        # Log only the type: provider messages can contain part of the key or the user's details.
        logger.error("AI call failed: %s", type(error).__name__)
        raise HTTPException(502, "The AI couldn't answer. Please try again.") from None
