"""Shared fixtures: an app with a temporary database and a stand-in frontend."""

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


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
def client(settings):
    with TestClient(create_app(settings)) as client:
        yield client
