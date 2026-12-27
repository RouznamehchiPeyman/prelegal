from datetime import date

from app.documents.library import DOCUMENTS, FIELDS
from app.documents.prompt import system_prompt

TODAY = date(2026, 12, 26)


def test_the_ai_knows_every_document_and_field():
    prompt = system_prompt(None, {}, TODAY)
    for document in DOCUMENTS.values():
        assert f"{document['id']} ({document['name']}" in prompt
    for id, field in FIELDS.items():
        assert f"- {id} ({field['label']}): " in prompt
    assert "No document is chosen yet." in prompt


def test_the_ai_must_ask_until_nothing_is_missing():
    prompt = system_prompt("mutual-nda", {}, TODAY)
    assert "always end your reply with a question" in prompt
    complete = dict.fromkeys(DOCUMENTS["mutual-nda"]["required"], "x")
    assert "still empty: none" in system_prompt("mutual-nda", complete, TODAY)


def test_the_ai_offers_the_closest_document():
    assert "name the closest document you can create" in system_prompt(None, {}, TODAY)


def test_rules_for_special_fields_are_explained():
    prompt = system_prompt(None, {}, TODAY)
    assert '1 to 99, or "perpetual" for no time limit' in prompt
    assert "Only in mutual-nda, governingLaw (Governing Law): the full name of a US state" in prompt
    assert 'It starts as "1".' in prompt
    assert "{openEnded}" not in prompt


def test_a_field_can_be_required_because_of_another():
    fields = dict.fromkeys(DOCUMENTS["partnership-agreement"]["required"], "x")
    assert "still empty: none" in system_prompt("partnership-agreement", fields, TODAY)
    fields["increasedClaims"] = "Data breaches"
    prompt = system_prompt("partnership-agreement", fields, TODAY)
    assert "still empty: increasedCapAmount\n" in prompt


def test_the_ai_sees_values_from_an_earlier_document():
    fields = {"customerCompany": "Harbor", "party1Name": ""}
    prompt = system_prompt("mutual-nda", fields, TODAY)
    assert prompt.endswith('has the same field:\n{\n  "customerCompany": "Harbor"\n}')
