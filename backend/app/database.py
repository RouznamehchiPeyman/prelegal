"""Temporary SQLite database, rebuilt every time the app starts."""

import sqlite3
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request

SCHEMA = """
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE documents (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    document TEXT NOT NULL,
    fields TEXT NOT NULL,
    messages TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ'))
) STRICT;
CREATE INDEX documents_by_user ON documents (user_id, updated_at);
"""


def connect(path: Path) -> sqlite3.Connection:
    """Open a connection that FastAPI may hand between threads."""
    return sqlite3.connect(path, check_same_thread=False)


def reset_database(path: Path) -> None:
    """Delete any existing database and create an empty one."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.unlink(missing_ok=True)
    with closing(connect(path)) as db:
        db.executescript(SCHEMA)


def get_db(request: Request) -> Iterator[sqlite3.Connection]:
    """Provide one connection per request. Writers commit with `with db:`."""
    with closing(connect(request.app.state.settings.db_path)) as db:
        yield db


Database = Annotated[sqlite3.Connection, Depends(get_db)]
