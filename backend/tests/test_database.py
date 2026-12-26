import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.database import connect, reset_database
from app.main import create_app

ADD_USER = "INSERT INTO users (email, password_hash) VALUES (?, 'hash')"


def count_users(path):
    with closing(connect(path)) as db:
        return db.execute("SELECT count(*) FROM users").fetchone()[0]


def test_reset_creates_an_empty_users_table(tmp_path):
    path = tmp_path / "new" / "test.db"
    reset_database(path)
    assert count_users(path) == 0


def test_restarting_the_app_discards_users(settings):
    with TestClient(create_app(settings)):
        with closing(connect(settings.db_path)) as db, db:
            db.execute(ADD_USER, ["ada@example.com"])
        assert count_users(settings.db_path) == 1
    with TestClient(create_app(settings)):
        assert count_users(settings.db_path) == 0


def test_emails_are_unique_ignoring_case(tmp_path):
    path = tmp_path / "test.db"
    reset_database(path)
    with closing(connect(path)) as db:
        db.execute(ADD_USER, ["ada@example.com"])
        with pytest.raises(sqlite3.IntegrityError):
            db.execute(ADD_USER, ["Ada@Example.com"])
