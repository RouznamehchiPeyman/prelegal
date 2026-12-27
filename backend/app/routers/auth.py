"""Sign up, sign in and sign out."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, StringConstraints

from app.auth import (
    DUMMY_HASH,
    SESSION_COOKIE,
    SESSION_SECONDS,
    CurrentUser,
    SessionToken,
    User,
    create_session,
    delete_session,
    passwords,
)
from app.database import Database
from app.text import Text

router = APIRouter(prefix="/auth")

Email = Annotated[
    Text,
    StringConstraints(
        strip_whitespace=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    ),
]


class Credentials(BaseModel):
    """What the user enters to sign in."""

    email: Email
    password: Text = Field(max_length=128)


class NewCredentials(Credentials):
    """What the user enters to sign up."""

    password: Text = Field(min_length=8, max_length=128)


def _start_session(request: Request, response: Response, db: sqlite3.Connection, user: User) -> User:
    """End the browser's last session, and start one in a cookie that page scripts can't read."""
    delete_session(db, request.cookies.get(SESSION_COOKIE, ""))
    response.set_cookie(
        SESSION_COOKIE,
        create_session(db, user.id),
        max_age=SESSION_SECONDS,
        httponly=True,
        samesite="lax",
        secure=request.url.scheme == "https",
    )
    return user


@router.post("/signup", status_code=201)
def sign_up(new: NewCredentials, request: Request, response: Response, db: Database) -> User:
    """Create an account and sign in to it."""
    try:
        with db:
            user_id = db.execute(
                "INSERT INTO users (email, password_hash) VALUES (?, ?)",
                [new.email, passwords.hash(new.password)],
            ).lastrowid
    except sqlite3.IntegrityError:
        raise HTTPException(409, "This email already has an account. Sign in instead.") from None
    return _start_session(request, response, db, User(id=user_id, email=new.email))


@router.post("/signin")
def sign_in(entered: Credentials, request: Request, response: Response, db: Database) -> User:
    """Sign in to an existing account."""
    row = db.execute(
        "SELECT id, email, password_hash FROM users WHERE email = ?", [entered.email]
    ).fetchone()
    correct = passwords.verify(entered.password, row[2] if row else DUMMY_HASH)
    if row is None or not correct:
        raise HTTPException(401, "The email or password is wrong.")
    return _start_session(request, response, db, User(id=row[0], email=row[1]))


@router.post("/signout", status_code=204)
def sign_out(response: Response, db: Database, token: SessionToken = "") -> None:
    """End the session, on the server as well as in the browser."""
    delete_session(db, token)
    response.delete_cookie(SESSION_COOKIE)


@router.get("/me")
def me(user: CurrentUser) -> User:
    """Say who is signed in."""
    return user
