"""Password hashing, sessions and the signed-in user."""

import secrets
import sqlite3
import time
from hashlib import sha256
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from pwdlib import PasswordHash
from pydantic import BaseModel

from app.database import Database

SESSION_COOKIE = "prelegal_session"
SESSION_SECONDS = 7 * 24 * 60 * 60

passwords = PasswordHash.recommended()
# Checked when an email is unknown, so that the answer takes as long as for a known one.
DUMMY_HASH = passwords.hash("")


class User(BaseModel):
    """The signed-in user."""

    id: int
    email: str


def _hash_token(token: str) -> str:
    """Hash a session token, so that a leaked database can't be used to sign in."""
    return sha256(token.encode()).hexdigest()


def create_session(db: sqlite3.Connection, user_id: int) -> str:
    """Start a session and return its token."""
    token = secrets.token_urlsafe(32)
    with db:
        db.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            [_hash_token(token), user_id, int(time.time()) + SESSION_SECONDS],
        )
    return token


def delete_session(db: sqlite3.Connection, token: str) -> None:
    """End a session."""
    with db:
        db.execute("DELETE FROM sessions WHERE token_hash = ?", [_hash_token(token)])


SessionToken = Annotated[str, Cookie(alias=SESSION_COOKIE)]


def current_user(db: Database, token: SessionToken = "") -> User:
    """Return the user the session cookie belongs to, or refuse the request."""
    row = db.execute(
        "SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id"
        " WHERE token_hash = ? AND expires_at > ?",
        [_hash_token(token), int(time.time())],
    ).fetchone()
    if row is None:
        raise HTTPException(401, "Please sign in.")
    return User(id=row[0], email=row[1])


CurrentUser = Annotated[User, Depends(current_user)]
