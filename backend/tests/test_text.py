import json

import pytest

BROKEN = "\ud83d"  # Half of an emoji.
LOGIN = {"email": "x@example.com", "password": "long enough"}
DOCUMENT = {"document": "mutual-nda", "fields": {}, "messages": []}
CHAT = DOCUMENT | {"today": "2026-12-27"}
MESSAGES = {"messages": [{"role": "user", "content": BROKEN}]}


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("auth/signup", LOGIN | {"email": f"{BROKEN}@example.com"}),
        ("auth/signup", LOGIN | {"password": BROKEN * 8}),
        ("auth/signin", LOGIN | {"password": BROKEN}),
        ("documents", DOCUMENT | {"fields": {"purpose": BROKEN}}),
        ("documents", DOCUMENT | {"fields": {BROKEN: "x"}}),
        ("documents", DOCUMENT | MESSAGES),
        ("chat", CHAT | MESSAGES),
    ],
)
def test_broken_characters_are_refused(ada, path, body):
    headers = {"Content-Type": "application/json"}
    response = ada.post(f"/api/{path}", content=json.dumps(body), headers=headers)
    assert response.status_code == 422
    assert ada.get("/api/documents").json() == []


def test_errors_never_repeat_a_password(client):
    response = client.post("/api/auth/signup", json=LOGIN | {"password": "short"})
    assert response.status_code == 422
    assert "short" not in response.text
