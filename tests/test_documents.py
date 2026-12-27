"""Checks that documents.json describes every document in catalog.json.

Run with: uv run --no-project python -m unittest discover tests
"""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = json.loads((ROOT / "documents.json").read_text(encoding="utf-8"))
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
AGREEMENTS = {t["id"]: t for t in CATALOG["templates"] if t["type"] != "cover-page"}


class DocumentLibraryTest(unittest.TestCase):
    def each_document(self):
        for document in LIBRARY["documents"]:
            with self.subTest(document["id"]):
                yield document

    def test_every_agreement_is_described_once(self):
        ids = [document["id"] for document in LIBRARY["documents"]]
        self.assertEqual(sorted(ids), sorted(AGREEMENTS))

    def test_documents_use_known_fields_once(self):
        for document in self.each_document():
            ids = document["required"] + document["optional"]
            self.assertEqual(len(ids), len(set(ids)))
            self.assertLessEqual(set(ids), set(LIBRARY["fields"]))
            self.assertLessEqual(set(document.get("overrides", {})), set(ids))

    def test_every_field_is_used(self):
        used = {i for d in LIBRARY["documents"] for i in d["required"] + d["optional"]}
        self.assertEqual(used, set(LIBRARY["fields"]))

    def test_every_variable_in_a_template_has_a_field(self):
        for document in self.each_document():
            overrides = document.get("overrides", {})
            labels = {
                (LIBRARY["fields"][i] | overrides.get(i, {}))["label"]
                for i in document["required"] + document["optional"]
            }
            # These are filled in through each party's own fields.
            labels |= {party.title() for party in document["parties"]} | {"Notice Address"}
            variables = {field["name"] for field in AGREEMENTS[document["id"]]["fields"]}
            self.assertLessEqual(variables, labels)

    def test_every_party_can_sign_and_get_notices(self):
        for document in self.each_document():
            for party in document["parties"]:
                for detail in ("Company", "Name", "Address"):
                    self.assertIn(party + detail, document["required"])

    def test_an_addendum_names_its_main_agreement(self):
        for document in self.each_document():
            is_addendum = AGREEMENTS[document["id"]]["type"] == "addendum"
            self.assertEqual("agreement" in document["required"], is_addendum)


if __name__ == "__main__":
    unittest.main()
