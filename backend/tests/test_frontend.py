import pytest


@pytest.mark.parametrize(
    ("path", "text"), [("/", "home page"), ("/?a=1", "home page"), ("/about", "about page")]
)
def test_pages_are_served(client, path, text):
    response = client.get(path)
    assert response.status_code == 200
    assert response.text == text


@pytest.mark.parametrize("path", ["/missing", "/api/missing"])
def test_unknown_paths_are_not_found(client, path):
    assert client.get(path).status_code == 404


def test_unknown_page_shows_the_not_found_page(client):
    response = client.get("/missing", headers={"Accept": "text/html"})
    assert response.status_code == 404
    assert response.text == "not found page"


@pytest.mark.parametrize("path", ["/", "/about", "/_next/static/missing.js"])
def test_browsers_check_for_new_versions(client, path):
    assert client.get(path).headers["Cache-Control"] == "no-cache"


def test_hashed_files_are_cached_for_good(client):
    response = client.get("/_next/static/chunk-abc123.js")
    assert response.headers["Cache-Control"] == "public, max-age=31536000, immutable"
