import pytest

from app.documents.library import DOCUMENTS, FIELDS
from app.main import MAX_BODY_BYTES

CONTENT = {
    "document": "mutual-nda",
    "fields": {"party1Company": "Northwind", "effectiveDate": "2026-12-24", "mndaTerm": "2"},
    "messages": [{"role": "user", "content": "An NDA for Northwind"}],
}
OPENED = CONTENT | {"version": 1}
CHANGED = OPENED | {"fields": {"party1Company": "Harbor"}}


@pytest.fixture
def ada_document(ada):
    """The address of a document that Ada saved."""
    response = ada.post("/api/documents", json=CONTENT)
    assert response.status_code == 201
    return f"/api/documents/{response.json()['id']}"


def test_a_saved_document_can_be_opened_again(ada, ada_document):
    assert ada.get(ada_document).json() == OPENED


def test_a_document_can_be_changed(ada, ada_document):
    response = ada.put(ada_document, json=CHANGED)
    assert response.json() == {"id": 1, "version": 2}
    assert ada.get(ada_document).json() == CHANGED | {"version": 2}


def test_a_save_based_on_an_old_version_is_refused(ada, ada_document):
    ada.put(ada_document, json=CHANGED)
    assert ada.put(ada_document, json=OPENED).status_code == 409
    assert ada.get(ada_document).json() == CHANGED | {"version": 2}


def test_the_list_has_the_latest_change_first(ada, ada_document):
    ada.post("/api/documents", json=CONTENT | {"document": "pilot-agreement"})
    assert [item["id"] for item in ada.get("/api/documents").json()] == [2, 1]
    ada.put(ada_document, json=CHANGED)
    latest, _ = ada.get("/api/documents").json()
    assert latest["id"] == 1
    assert latest["fields"] == CHANGED["fields"]


def test_a_user_cannot_open_another_users_document(ada_document, bob):
    response = bob.get(ada_document)
    assert response.status_code == 404
    assert "Northwind" not in response.text


def test_a_user_cannot_change_another_users_document(ada, ada_document, bob):
    assert bob.put(ada_document, json=CHANGED).status_code == 404
    assert ada.get(ada_document).json() == OPENED


def test_a_user_cannot_list_another_users_documents(ada_document, bob):
    assert bob.get("/api/documents").json() == []


def test_a_request_cannot_choose_the_owner(ada, bob):
    assert bob.post("/api/documents", json=CONTENT | {"user_id": 1}).status_code == 422
    assert ada.get("/api/documents").json() == []


def test_another_users_document_looks_like_a_missing_one(ada_document, bob):
    theirs, missing = bob.get(ada_document), bob.get("/api/documents/999")
    assert (theirs.status_code, theirs.text) == (missing.status_code, missing.text)


def test_the_next_user_of_a_browser_sees_nothing_of_the_last(ada, ada_document):
    ada.post("/api/auth/signout")
    ada.post("/api/auth/signup", json={"email": "bob@example.com", "password": "another one"})
    assert ada.get("/api/documents").json() == []
    assert ada.get(ada_document).status_code == 404
    assert ada.put(ada_document, json=CHANGED).status_code == 404


def test_documents_need_a_signed_in_user(client, ada_document):
    assert client.get("/api/documents").status_code == 401
    assert client.post("/api/documents", json=CONTENT).status_code == 401
    assert client.get(ada_document).status_code == 401
    assert client.put(ada_document, json=CHANGED).status_code == 401


@pytest.mark.parametrize(
    "change",
    [
        {"document": "employment-contract"},
        {"document": None},
        {"fields": {"unknown": "x"}},
        {"fields": {"party1Company": 5}},
        {"fields": {"party1Company": "x" * 121}},
        {"fields": {"purpose": "x" * 1001}},
        {"fields": {"effectiveDate": "tomorrow"}},
        {"fields": {"effectiveDate": "2026-02-30"}},
        {"fields": {"effectiveDate": "0001-01-01"}},
        {"fields": {"mndaTerm": "100"}},
        {"fields": {"mndaTerm": ""}},
        {"fields": {"purpose": "x" + "\n" * 100}},
        {"fields": {"party1Company": "North\nwind"}},
        {"messages": [{"role": "system", "content": "Hi"}]},
        {"messages": [{"role": "user", "content": "x" * 10_001}]},
        {"messages": CONTENT["messages"] * 101},
    ],
)
def test_invalid_or_large_data_is_refused(ada, ada_document, change):
    assert ada.post("/api/documents", json=CONTENT | change).status_code == 422
    assert ada.put(ada_document, json=OPENED | change).status_code == 422
    assert ada.get(ada_document).json() == OPENED


def test_a_very_large_request_is_refused(ada, ada_document):
    body = b" " * (MAX_BODY_BYTES + 1)
    assert ada.put(ada_document, content=body).status_code == 413


def test_a_request_must_state_its_size(ada):
    assert ada.post("/api/documents", content=iter([b"{}"])).status_code == 411


@pytest.mark.parametrize("document", DOCUMENTS)
def test_every_document_can_be_saved_with_its_starting_values(ada, document):
    fields = {id: field.get("default", "") for id, field in FIELDS.items()}
    response = ada.post("/api/documents", json=CONTENT | {"document": document, "fields": fields})
    assert response.status_code == 201


@pytest.mark.parametrize("key", ["0", "abc", str(2**63)])
def test_impossible_ids_are_refused(ada, key):
    assert ada.get(f"/api/documents/{key}").status_code == 422


def test_saved_data_is_never_cached(ada, ada_document):
    assert ada.get(ada_document).headers["Cache-Control"] == "no-store"
