"""What the AI answers to one message."""

from typing import Literal

from pydantic import BaseModel

from app.documents.library import DOCUMENTS, FIELDS

DocumentId = Literal[tuple(DOCUMENTS)]
FieldId = Literal[tuple(FIELDS)]
# A term always has a value: no time limit is "continues" or "perpetual", not a blank.
ClearableFieldId = Literal[tuple(id for id in FIELDS if FIELDS[id].get("kind") != "term")]


class Update(BaseModel):
    """A new value for one field."""

    field: FieldId
    value: str


class Turn(BaseModel):
    """The changes come before the reply, so the AI knows them when it writes the reply."""

    document: DocumentId | None
    updates: list[Update]
    clear: list[ClearableFieldId]
    reply: str
