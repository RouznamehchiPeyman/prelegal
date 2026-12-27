"""What a user can save. The browser checks values too, but can't be trusted."""

import re
from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.documents.library import FIELDS
from app.documents.turn import DocumentId, FieldId

MAX_LENGTH = 200
MAX_LONG_LENGTH = 1000


def is_valid(field: dict, value: str) -> bool:
    """Check a value's size and format. A blank is always allowed."""
    if not value:
        return True
    match field.get("kind"):
        case "date":
            try:
                return date.fromisoformat(value).isoformat() == value
            except ValueError:
                return False
        case "term":
            return value == field["openEnded"] or bool(re.fullmatch("[1-9][0-9]?", value))
        case "long":
            return len(value) <= field.get("maxLength", MAX_LONG_LENGTH)
    return len(value) <= field.get("maxLength", MAX_LENGTH)


class SavedMessage(BaseModel):
    """One message of the conversation."""

    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(max_length=10_000)


class DocumentContent(BaseModel):
    """A document with its values and conversation."""

    model_config = ConfigDict(extra="forbid")

    document: DocumentId
    fields: dict[FieldId, str]
    messages: Annotated[list[SavedMessage], Field(max_length=100)]

    @model_validator(mode="after")
    def check_values(self) -> Self:
        """Refuse any value that its field doesn't allow."""
        invalid = [id for id, value in self.fields.items() if not is_valid(FIELDS[id], value)]
        if invalid:
            raise ValueError(f"Invalid values: {', '.join(invalid)}")
        return self
