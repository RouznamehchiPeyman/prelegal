"""Shared fixtures: an app with a temporary database, a stand-in frontend and a fake AI."""

import os
from unittest.mock import Mock

# Set before the app is imported, so the real key in .env is never loaded.
os.environ["OPENAI_API_KEY"] = "fake-key"
os.environ["LITELLM_LOCAL_MODEL_COST_MAP"] = "True"

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

PASSWORD = "correct horse"


@pytest.fixture(autouse=True)
def fake_completion(monkeypatch):
    """Replace the AI in every test. A test that uses it must set the result."""
    fake = Mock(side_effect=AssertionError("This test didn't set an AI answer"))
    monkeypatch.setattr("app.llm.completion", fake)
    return fake


@pytest.fixture
def settings(tmp_path):
    static = tmp_path / "static"
    (static / "about").mkdir(parents=True)
    (static / "index.html").write_text("home page")
    (static / "about" / "index.html").write_text("about page")
    (static / "_next" / "static").mkdir(parents=True)
    (static / "_next" / "static" / "chunk-abc123.js").write_text("script")
    (static / "404.html").write_text("not found page")
    return Settings(db_path=tmp_path / "data" / "test.db", static_dir=static)


@pytest.fixture
def app(settings):
    return create_app(settings)


@pytest.fixture
def client(app):
    """A browser that isn't signed in."""
    with TestClient(app) as client:
        yield client


@pytest.fixture
def sign_up(app, client):
    """Return a function that opens another browser, signed in to a new account."""

    def sign_up(email):
        browser = TestClient(app)
        response = browser.post("/api/auth/signup", json={"email": email, "password": PASSWORD})
        assert response.status_code == 201
        return browser

    return sign_up


@pytest.fixture
def ada(sign_up):
    return sign_up("ada@example.com")


@pytest.fixture
def bob(sign_up):
    return sign_up("bob@example.com")
