"""Checks that templates/catalog.json and the template files agree.

Run with: python3 -m unittest discover tests
"""
import hashlib
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "templates"
FIELD = re.compile(r'<span class="([a-z]+)_link"[^>]*>([^<]*)</span>')


def extract_fields(text):
    """Return {field name: set of sources}, merging possessives and plurals."""
    found = {}
    for source, raw in FIELD.findall(text):
        name = re.sub(r"['’]s$", "", raw.strip())
        found.setdefault(name, set()).add(source)
    for name in list(found):
        if name + "s" in found:
            found[name] |= found.pop(name + "s")
    return found


class TemplateDatasetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
        cls.templates = cls.catalog["templates"]

    def test_ids_are_unique(self):
        ids = [t["id"] for t in self.templates]
        self.assertEqual(len(ids), len(set(ids)))

    def test_every_template_file_is_catalogued_once(self):
        listed = sorted(t["filename"] for t in self.templates)
        on_disk = sorted(p.name for p in ROOT.glob("*.md") if p.name != "README.md")
        self.assertEqual(listed, on_disk)

    def test_related_templates_exist(self):
        ids = {t["id"] for t in self.templates}
        for t in self.templates:
            with self.subTest(t["id"]):
                self.assertLessEqual(set(t["related"]), ids)

    def test_files_match_checksums(self):
        for t in self.templates:
            with self.subTest(t["id"]):
                data = (ROOT / t["filename"]).read_bytes()
                self.assertEqual(hashlib.sha256(data).hexdigest(), t["sha256"])

    def test_fields_match_markup(self):
        for t in self.templates:
            with self.subTest(t["id"]):
                text = (ROOT / t["filename"]).read_text(encoding="utf-8")
                listed = {f["name"]: set(f["sources"]) for f in t["fields"]}
                self.assertEqual(listed, extract_fields(text))


if __name__ == "__main__":
    unittest.main()
