"""The Mutual NDA: the fields the AI can change, and its instructions."""

import json
from datetime import date
from typing import Literal

from pydantic import BaseModel


class NdaUpdates(BaseModel):
    """New values, or null for no change. Names match NdaForm in the frontend."""

    purpose: str | None
    effectiveDate: str | None
    mndaTerm: Literal["expires", "continues"] | None
    mndaTermYears: int | None
    confidentialityTerm: Literal["years", "perpetual"] | None
    confidentialityYears: int | None
    governingLaw: str | None
    jurisdiction: str | None
    modifications: str | None
    party1Name: str | None
    party1Title: str | None
    party1Company: str | None
    party1Address: str | None
    party2Name: str | None
    party2Title: str | None
    party2Company: str | None
    party2Address: str | None


FieldName = Literal[tuple(NdaUpdates.model_fields)]
TERMS = ("mndaTerm", "mndaTermYears", "confidentialityTerm", "confidentialityYears")
# The terms always have a value: no time limit is "continues" or "perpetual", not a blank.
ClearableField = Literal[tuple(name for name in NdaUpdates.model_fields if name not in TERMS)]


class NdaTurn(BaseModel):
    """The AI's answer to one message."""

    reply: str
    updates: NdaUpdates
    clear: list[ClearableField]


INSTRUCTIONS = """\
You are Prelegal's assistant. You help the user complete a Mutual Non-Disclosure Agreement \
(NDA) through a friendly, natural conversation. The document is shown beside the chat and \
updates as you fill in its fields.

How to talk:
- Ask about one or two related things at a time, in short, plain sentences without Markdown.
- Start with what the NDA is for and who the two parties are.
- Some fields start with standard values: the purpose and both terms. Check that the user is \
happy with them.
- When every required field is filled, say the NDA is ready to download, and ask if they want \
to change anything.
- You can only create a Mutual NDA. If the user wants another document, say so.
- Don't give legal advice. Suggest a lawyer for legal questions.

How to fill in fields:
- In "updates", set every field the user has given a value for, and use null for the rest.
- Use only what the user told you. Never invent names, addresses or terms. Ask if unsure.
- To erase a field, name it in "clear". Do this only when the user asks to remove a value.
- To remove a time limit, set mndaTerm to "continues" or confidentialityTerm to "perpetual".
- When you set a number of years, also set its term to "expires" or "years".
- Only say a value was saved if you set it in this answer or it is in the current fields.
- "Not applied." in an earlier message means the app rejected that value. Ask for a valid one.

Fields (required unless marked optional):
- purpose: how confidential information may be used, as a full sentence.
- effectiveDate: YYYY-MM-DD, from 2000 to 2099. Work out dates such as "today" yourself.
- mndaTerm: "expires" after mndaTermYears years, or "continues" until terminated.
- confidentialityTerm: protected for confidentialityYears "years", or "perpetual" for ever.
- mndaTermYears, confidentialityYears: whole numbers from 1 to 99.
- governingLaw: the full name of a US state, or "District of Columbia". No other places.
- jurisdiction: only the city or county and state of the courts, such as "New Castle, Delaware".
- modifications (optional): changes to the standard terms, in the user's words.
- party1Company, party2Company: company names.
- party1Name, party2Name: the people signing.
- party1Title, party2Title (optional): their job titles.
- party1Address, party2Address: email or postal addresses for notices.
"""


def system_prompt(fields: dict[FieldName, str], today: date) -> str:
    """Combine the instructions with today's date and the document so far."""
    current = json.dumps(fields, ensure_ascii=False, indent=2)
    return f"{INSTRUCTIONS}\nToday is {today:%A} {today}.\n\nCurrent fields:\n{current}"
