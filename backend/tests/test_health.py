import sqlite3
from contextlib import closing

import pytest


def test_health_reports_ok(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_fails_without_the_users_table(client, settings):
    with closing(sqlite3.connect(settings.db_path)) as db:
        db.execute("DROP TABLE users")
    with pytest.raises(sqlite3.OperationalError, match="no such table"):
        client.get("/api/health")
