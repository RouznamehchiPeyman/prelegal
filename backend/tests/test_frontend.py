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
