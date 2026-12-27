# Prelegal Project

## Overview
This is a SaaS product to allow users to draft legal agreements based on templates in the templates directory. The goal is for the user to carry out AI chat in order to establish what document they want and how to fill in the fields. The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

See [Implementation status](#implementation-status) for what is built so far.

## Development process
When instructed to build a feature:
1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using your github tools

## AI design

When writing code to make calls to LLMs, use your openai-inference skill to use LiteLLM with the `openai/gpt-6-luna` model. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an OPENAI_API_KEY in the .env file in the project root.

## Technical design
The entire project should be packaged into a Docker container.
The backend should be in backend/ and be a uv project, using FastAPI.
The frontend should be in frontend/
The database should use SQLite and be created from scratch each time the Docker container is brought up, allowing for a users table with sign up and sign in.
The frontend is statically built and served via FastAPI.
There should be scripts in scripts/ for:

```
# Mac
scripts/start-mac.sh    # Start
scripts/stop-mac.sh     # Stop

# Linux
scripts/start-linux.sh
scripts/stop-linux.sh

# Windows
scripts/start-windows.ps1
scripts/stop-windows.ps1
```

Backend available at http://localhost:8000 (set `PRELEGAL_PORT` to use another port)

## Color Scheme
- Accent Yellow: `#ecad0a`
- Blue Primary: `#209dd7`
- Purple Secondary: `#753991` (submit buttons)
- Dark Navy: `#032147` (headings)
- Gray Text: `#888888`

## Project rules
- Work on a new branch for each Jira task.
- Don't change the legal wording in `templates/`, and keep the license credit.
- Tests must never call the real AI, because that can cost money.
- Run `/code-review` before merging.

## Implementation status

Built:
- Template dataset (PL-2): 12 Common Paper templates in `templates/`, indexed by `catalog.json`.
- Document creator (PL-3): live preview, validation and PDF download, all in the browser. The templates are read at build time.
- V1 foundation (PL-4): one Docker container, started and stopped by the scripts in `scripts/`. FastAPI serves the static frontend and `/api/health`, with API docs at `/api/docs`. SQLite is recreated at every start.
- AI chat (PL-5), which replaced the form. `POST /api/chat` gets the conversation, the chosen document and every value entered so far. It returns the `document` (null means no change), field `updates`, a `clear` list and a reply. The browser validates each value before using it.
- All 11 documents (PL-6), chosen in the chat. The Mutual NDA and its cover page count as one. The AI offers the closest document if the user wants an unsupported one.
  - `documents.json` lists every field, and which ones each document requires. The backend and frontend both read it, so a new field is added there. A new document also needs its template and a `catalog.json` entry. Documents share field ids, so values carry over when the user switches. `requiredWith` makes a field required once another one is filled.
  - Backend: `llm.py` (LiteLLM call), `documents/` (library, prompt and answer schema), `routers/chat.py`.
  - Frontend, in `lib/`: `templates.ts` (loads the library), `validate.ts`, `turn.ts` (applies answers, and adds a question if details are missing and the AI's reply has no question mark), `markdown.ts` (parses templates), `nda-cover.ts` (the NDA's own cover page), `cover-page.ts` (a generated one for the rest).
- The cursor returns to the message box after every answer or error (PL-6, in `ChatPanel.tsx`).
- The color scheme above, on the whole page.
- Users and saved documents (PL-7):
  - Backend: `auth.py` (Argon2 password hashes, 7-day sessions in an HttpOnly cookie, `CurrentUser`), `routers/auth.py`, `routers/documents.py` (every query checks the owner, and someone else's document is a 404) and `documents/saved.py` (checks sizes, dates and terms, using `documents.json` and the same limits as `validate.ts`). Each save must name the version it is based on, or it gets a 409. `main.py` refuses requests over 2 MB, and `text.py` refuses text that can't be stored. The chat needs a signed-in user.
  - Frontend pages: `/` (My documents), `/document/?id=`, `/signin/` and `/signup/`. The browser saves after every answer once a document is chosen, with the last 100 messages.
  - Signing out reloads every open tab, so the next user of the browser sees nothing of the last one's.
  - A draft disclaimer (`DISCLAIMER` in `lib/document.ts`) on every screen and PDF page.

Not built yet:
- Password reset, email confirmation, deleting documents, and a limit on sign-in attempts.

Tests, from the project root:

```
(cd backend && uv run pytest)
(cd frontend && npm test)
(cd frontend && npm run test:e2e)    # Playwright: builds the app, serves it via the backend
uv run --no-project python -m unittest discover tests    # templates and documents.json match the catalog
```

Known limits:
- The server doesn't check that the Mutual NDA's governing law is a US state, or which characters the PDF font can draw. The browser checks both again when it opens a document.
- If a session ends during a chat (7 days after signing in), the message just sent is lost, and so is a chat with no document chosen yet.
- If a save fails after the user has left the document, its last answer is lost without a message.
- If the server saves but its reply is lost, "Save again" adds a second copy of a new document, or asks to load the latest version of an existing one.
- A click on My documents is ignored if a new document gets its address before the list has loaded.
- If the same document is open in two places, only the first save is kept. The other place is asked to load the latest version.
- The follow-up check only looks for a question mark, so an unrelated question counts.
- The Mutual NDA's governing law must be a US state or the District of Columbia. The other documents accept any law.
- The PDF font only draws Latin, Greek and Cyrillic characters. Other characters are rejected.
- Only the Mutual NDA and the Cloud Service Agreement are known to have been completed with the real AI. The automated browser tests only use Chromium.
- A lawyer hasn't checked the generated cover page's wording, the required fields, or showing empty optional fields as "None".
