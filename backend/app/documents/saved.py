"""What a user can save. The browser checks values too, but can't be trusted."""

import re
from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.documents.library import FIELDS
from app.documents.turn import DocumentId, FieldId
from app.text import Text

# The same limits as in the frontend's validate.ts.
FIRST_YEAR, LAST_YEAR = 2000, 2099
MAX_LENGTH = 200
MAX_LONG_LENGTH = 1000
MAX_LONG_LINES = 20


def _is_date(value: str) -> bool:
    try:
        parsed = date.fromisoformat(value)
    except ValueError:
        return False
    return parsed.isoformat() == value and FIRST_YEAR <= parsed.year <= LAST_YEAR


def is_valid(field: dict, value: str) -> bool:
    """Check a value's size and format. Only a term can't be blank."""
    kind = field.get("kind")
    if kind == "term":
        return value == field["openEnded"] or bool(re.fullmatch("[1-9][0-9]?", value))
    if kind == "date":
        return not value or _is_date(value)
    long = kind == "long"
    max_length = field.get("maxLength", MAX_LONG_LENGTH if long else MAX_LENGTH)
    max_lines = field.get("maxLines", MAX_LONG_LINES if long else 1)
    return len(value) <= max_length and value.count("\n") < max_lines


class SavedMessage(BaseModel):
    """One message of the conversation."""

    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: Text = Field(max_length=10_000)


class DocumentContent(BaseModel):
    """A document with its values and conversation."""

    model_config = ConfigDict(extra="forbid")

    document: DocumentId
    fields: dict[FieldId, Text]
    messages: Annotated[list[SavedMessage], Field(max_length=100)]

    @model_validator(mode="after")
    def check_values(self) -> Self:
        """Refuse any value that its field doesn't allow."""
        invalid = [id for id, value in self.fields.items() if not is_valid(FIELDS[id], value)]
        if invalid:
            raise ValueError(f"Invalid values: {', '.join(invalid)}")
        return self


class VersionedDocument(DocumentContent):
    """A saved document. Its version goes up with every save."""

    version: int = Field(ge=1, le=2**63 - 2)
