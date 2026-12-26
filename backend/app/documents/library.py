"""Every document and its fields, from documents.json and catalog.json."""

import json

from app.config import BACKEND_DIR


def _load(filename: str) -> dict:
    return json.loads((BACKEND_DIR.parent / filename).read_text(encoding="utf-8"))


_library = _load("documents.json")
_catalog = {template["id"]: template for template in _load("catalog.json")["templates"]}

FIELDS: dict[str, dict] = _library["fields"]
# Names and descriptions come from the catalog, so they are written down only once.
DOCUMENTS: dict[str, dict] = {
    document["id"]: _catalog[document["id"]] | document for document in _library["documents"]
}
