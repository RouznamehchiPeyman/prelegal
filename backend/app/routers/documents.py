"""The signed-in user's saved documents. Every query checks the owner."""

import json
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel

from app.auth import CurrentUser
from app.database import Database
from app.documents.saved import DocumentContent, VersionedDocument

router = APIRouter(prefix="/documents")

# The largest id SQLite can hold.
DocumentKey = Annotated[int, Path(ge=1, le=2**63 - 1)]


class DocumentSummary(BaseModel):
    """A document in the user's list."""

    id: int
    document: str
    fields: dict[str, str]
    updated_at: str


class SavedVersion(BaseModel):
    """Which document was saved, and its new version."""

    id: int
    version: int


@router.get("")
def list_documents(user: CurrentUser, db: Database) -> list[DocumentSummary]:
    """List the user's documents, latest first."""
    rows = db.execute(
        "SELECT id, document, fields, updated_at FROM documents"
        " WHERE user_id = ? ORDER BY updated_at DESC, id DESC",
        [user.id],
    )
    return [
        DocumentSummary(id=id, document=document, fields=json.loads(fields), updated_at=updated_at)
        for id, document, fields, updated_at in rows
    ]


@router.post("", status_code=201)
def create_document(content: DocumentContent, user: CurrentUser, db: Database) -> SavedVersion:
    """Save a new document for the user."""
    saved = content.model_dump()
    with db:
        cursor = db.execute(
            "INSERT INTO documents (user_id, document, fields, messages) VALUES (?, ?, ?, ?)",
            [user.id, content.document, json.dumps(saved["fields"]), json.dumps(saved["messages"])],
        )
    return SavedVersion(id=cursor.lastrowid, version=1)


@router.get("/{id}")
def open_document(id: DocumentKey, user: CurrentUser, db: Database) -> VersionedDocument:
    """Open one of the user's documents."""
    row = db.execute(
        "SELECT document, fields, messages, version FROM documents WHERE id = ? AND user_id = ?",
        [id, user.id],
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Document not found.")
    return VersionedDocument(
        document=row[0], fields=json.loads(row[1]), messages=json.loads(row[2]), version=row[3]
    )


@router.put("/{id}")
def save_document(
    id: DocumentKey, content: VersionedDocument, user: CurrentUser, db: Database
) -> SavedVersion:
    """Replace one of the user's documents, unless it changed since it was opened."""
    saved = content.model_dump()
    with db:
        cursor = db.execute(
            "UPDATE documents SET document = ?, fields = ?, messages = ?, version = version + 1,"
            " updated_at = strftime('%Y-%m-%dT%H:%M:%fZ')"
            " WHERE id = ? AND user_id = ? AND version = ?",
            [
                content.document,
                json.dumps(saved["fields"]),
                json.dumps(saved["messages"]),
                id,
                user.id,
                content.version,
            ],
        )
    if cursor.rowcount == 0:
        open_document(id, user, db)  # Not found, if it's missing or someone else's.
        raise HTTPException(409, "This document was changed somewhere else.")
    return SavedVersion(id=id, version=content.version + 1)
