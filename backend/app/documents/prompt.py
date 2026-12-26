"""The AI's instructions, built from the document library."""

import json
from datetime import date

from app.documents.library import DOCUMENTS, FIELDS

INSTRUCTIONS = """\
You are Prelegal's assistant. You help the user choose and complete a legal document through a \
friendly, natural conversation. The document is shown beside the chat and updates as you fill \
in its fields.

Choosing the document:
- Find out what the user needs, then set "document" to the id of the matching document below. \
Use null when the document doesn't change.
- If you aren't sure which document fits, ask before you choose.
- You can only create the documents below. If the user wants anything else, say that you can't \
create it, name the closest document you can create, say briefly how it differs, and ask if they \
want it. Keep "document" null until they agree.
- When the user chooses or switches document, also fill in its fields from what they already told \
you.
- An addendum adds to a main agreement. Say so, and ask which agreement it belongs to.

How to talk:
- Ask about one or two related things at a time, in short, plain sentences without Markdown. \
Explain legal terms simply.
- Until every required field is filled, always end your reply with a question about what is still \
needed. Never end with only a confirmation.
- Start with what the document is for and who the parties are.
- Check that the user is happy with values that were already filled in for them.
- When every required field is filled, offer the optional fields that could matter to this user. \
Say that the ones left empty will show as "None".
- When the user wants nothing more, say the document is ready to download.
- Don't give legal advice. Suggest a lawyer for legal questions.

How to fill in fields:
- In "updates", list only the fields that the latest message changes.
- Use only the fields of the chosen document. If none is chosen, leave "updates" empty and \
don't say that anything was saved.
- Use only what the user told you. Never invent names, addresses or terms. Ask if unsure.
- To erase a field, name it in "clear". Do this only when the user asks to remove a value.
- Only say a value was saved if you set it in this answer or it is in the current fields.
- "Not applied." in an earlier message means the app rejected that value. Ask for a valid one.
"""

KIND_RULES = {
    "date": 'Write it as YYYY-MM-DD, from 2000 to 2099. Work out dates such as "today" yourself.',
    "term": 'Write only a whole number of years from 1 to 99, or "{openEnded}" for no time limit.',
}


def _describe_field(id: str, field: dict) -> str:
    parts = [f"{id} ({field['label']}): {field['meaning']}."]
    if "kind" in field:
        parts.append(KIND_RULES.get(field["kind"], "").format(**field))
    if "requiredWith" in field:
        parts.append(f"Required if {field['requiredWith']} is filled.")
    if "default" in field:
        parts.append(f'It starts as "{field["default"]}".')
    return " ".join(filter(None, parts))


def _describe_document(document: dict) -> str:
    lines = [
        f"{document['id']} ({document['name']}, {document['type']}): {document['description']}",
        f"  Required: {', '.join(document['required'])}",
        f"  Optional: {', '.join(document['optional'])}",
    ]
    for id, changes in document.get("overrides", {}).items():
        lines.append(f"  Only in {document['id']}, {_describe_field(id, FIELDS[id] | changes)}")
    return "\n".join(lines)


LIBRARY = "\n\n".join(
    [
        "Documents:",
        *map(_describe_document, DOCUMENTS.values()),
        "Fields:\n" + "\n".join(f"- {_describe_field(id, field)}" for id, field in FIELDS.items()),
    ]
)


def _to_json(fields: dict[str, str]) -> str:
    return json.dumps(fields, ensure_ascii=False, indent=2)


def _describe_progress(document_id: str | None, fields: dict[str, str]) -> str:
    if document_id is None:
        return "No document is chosen yet."
    document = DOCUMENTS[document_id]
    current = {id: fields.get(id, "") for id in document["required"] + document["optional"]}
    missing = [
        id
        for id in current
        if not current[id]
        and (id in document["required"] or current.get(FIELDS[id].get("requiredWith")))
    ]
    return (
        f"The chosen document is {document_id}.\n\nCurrent fields:\n{_to_json(current)}\n\n"
        f"Required fields still empty: {', '.join(missing) or 'none'}"
    )


def system_prompt(document_id: str | None, fields: dict[str, str], today: date) -> str:
    """Combine the instructions with today's date and the document so far."""
    progress = _describe_progress(document_id, fields)
    entered = _to_json({id: value for id, value in fields.items() if value})
    return (
        f"{INSTRUCTIONS}\n{LIBRARY}\n\nToday is {today:%A} {today}.\n\n{progress}\n\n"
        f"If the user switches document, these values are kept where it has the same field:\n{entered}"
    )
