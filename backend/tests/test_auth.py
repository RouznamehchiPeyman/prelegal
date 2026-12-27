from contextlib import closing
from unittest.mock import Mock

import pytest

from app.auth import SESSION_COOKIE, SESSION_SECONDS
from app.database import connect
from conftest import PASSWORD

ADA = {"email": "ada@example.com", "password": PASSWORD}


def query(settings, sql):
    with closing(connect(settings.db_path)) as db:
        return db.execute(sql).fetchall()


def test_signing_up_signs_in(ada):
    assert ada.get("/api/auth/me").json() == {"id": 1, "email": "ada@example.com"}


def test_a_user_can_sign_out_and_come_back(ada):
    assert ada.post("/api/auth/signout").status_code == 204
    assert ada.get("/api/auth/me").status_code == 401
    assert ada.post("/api/auth/signin", json=ADA).status_code == 200
    assert ada.get("/api/auth/me").json()["email"] == "ada@example.com"


def test_signing_out_ends_the_session_on_the_server(ada):
    token = ada.cookies[SESSION_COOKIE]
    ada.post("/api/auth/signout")
    headers = {"Cookie": f"{SESSION_COOKIE}={token}"}
    assert ada.get("/api/auth/me", headers=headers).status_code == 401


def test_passwords_are_hashed(ada, settings):
    [(stored,)] = query(settings, "SELECT password_hash FROM users")
    assert stored.startswith("$argon2id$")
    assert PASSWORD.encode() not in settings.db_path.read_bytes()


def test_session_tokens_are_hashed(ada, settings):
    [(stored,)] = query(settings, "SELECT token_hash FROM sessions")
    assert stored != ada.cookies[SESSION_COOKIE]


def test_page_scripts_cannot_read_the_session_cookie(client):
    cookie = client.post("/api/auth/signup", json=ADA).headers["Set-Cookie"]
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie


def test_sessions_expire(ada, monkeypatch):
    from app import auth

    later = auth.time.time() + SESSION_SECONDS + 1
    monkeypatch.setattr("app.auth.time.time", lambda: later)
    assert ada.get("/api/auth/me").status_code == 401


@pytest.mark.parametrize(
    "change", [{"password": "wrong password"}, {"email": "nobody@example.com"}]
)
def test_wrong_details_are_refused_without_saying_which(ada, client, change):
    response = client.post("/api/auth/signin", json=ADA | change)
    assert response.status_code == 401
    assert response.json() == {"detail": "The email or password is wrong."}


def test_an_email_can_only_be_used_once(ada, client):
    response = client.post("/api/auth/signup", json=ADA | {"email": " Ada@Example.com "})
    assert response.status_code == 409


@pytest.mark.parametrize(
    "change", [{"email": "ada"}, {"email": "a b@example.com"}, {"password": "short"},
               {"password": "x" * 129}]
)
def test_unusable_details_are_refused(client, change):
    assert client.post("/api/auth/signup", json=ADA | change).status_code == 422


def test_an_unknown_email_takes_the_same_work_as_a_known_one(ada, client, monkeypatch):
    checked = Mock(return_value=False)
    monkeypatch.setattr("app.routers.auth.passwords.verify", checked)
    for email in ["ada@example.com", "nobody@example.com"]:
        client.post("/api/auth/signin", json=ADA | {"email": email})
    assert checked.call_count == 2


def test_the_next_user_ends_the_last_users_session(ada):
    token = ada.cookies[SESSION_COOKIE]
    ada.post("/api/auth/signup", json=ADA | {"email": "bob@example.com"})
    headers = {"Cookie": f"{SESSION_COOKIE}={token}"}
    ada.cookies.clear()
    assert ada.get("/api/auth/me", headers=headers).status_code == 401
