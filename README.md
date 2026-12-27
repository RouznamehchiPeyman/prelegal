# Prelegal

Prelegal is a web app that drafts common legal agreements through a chat with AI. You describe what you need, the AI helps you choose a document and asks for the details, and the agreement fills in beside the chat. When it is complete, you download it as a PDF.

![The AI chat beside a completed cloud service agreement](docs/screenshots/chat.png)

_The AI chat fills in the agreement beside it. All names and companies in the screenshots are made up._

> **About this project:** it started as a project in Ed Donner's AI Coder course, and was built with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding tool. **Status: Working prototype.** It runs on your own computer and isn't hosted online.
>
> The documents it creates are drafts, not legal advice. Have a lawyer check them before you use or sign them.

## Screenshots

<img src="docs/screenshots/pdf.png" alt="First page of the downloaded PDF" width="420">

_The first page of the downloaded PDF._

![Anna's document list, with two documents](docs/screenshots/anna-documents.png)

_Anna's documents: one is ready to download, and one still needs details._

![Tom's document list, with one document](docs/screenshots/tom-documents.png)

_Tom's documents. Each user sees only their own._

![The sign-in page](docs/screenshots/sign-in.png)

_The sign-in page._

## Features

- **11 agreement types**, including a mutual NDA, a cloud service agreement, a data processing agreement and a software license. If you ask for one it doesn't have, the AI is told to offer the closest match.
- **Chat instead of forms.** The AI asks for missing details, and you can correct or remove a value, or switch to another document and keep the details both share.
- **Live preview** of the whole agreement, with your details filled in.
- **PDF download**, created in the browser. It is blocked while required details are missing.
- **Checked answers.** The browser validates every value from the AI before using it, and says in the chat if it refuses one.
- **Accounts and saved documents.** Documents are saved after each answer, and can be reopened with their chat.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Next.js 16 (static export), React 19, TypeScript, react-pdf |
| Backend | Python 3.14, FastAPI, Pydantic |
| AI | OpenAI `gpt-6-luna` through LiteLLM, with Structured Outputs |
| Database | SQLite |
| Sign-in | Argon2 password hashes, sessions in an HttpOnly cookie |
| Tests | pytest, Vitest, Playwright, unittest |
| Packaging | Docker, uv, npm |

## Architecture

```mermaid
flowchart LR
    Data["Templates and field lists"] -->|build time| UI
    Data -->|field lists| API
    subgraph Browser
        UI["Next.js pages: chat, preview, PDF"]
    end
    subgraph Docker["One Docker container"]
        API["FastAPI: API and static pages"]
        DB[("SQLite")]
    end
    UI <-->|"/api"| API
    API <--> DB
    API <-->|LiteLLM| AI["OpenAI"]
```

1. The browser sends the conversation, the chosen document and its details to `POST /api/chat`.
2. The backend builds the instructions and asks the AI for an answer in a fixed structure: the document, the values to change or clear, and a reply.
3. The browser validates the values, updates the preview, and saves the document to the user's account.

The document fields are defined once, in [`documents.json`](documents.json), which the frontend and backend both read. The [frontend README](frontend/README.md#how-it-works) explains the code in more detail.

## Run it

You need [Docker](https://docs.docker.com/get-started/get-docker/) and an OpenAI API key. Create a file named `.env` in this folder:

```
OPENAI_API_KEY=your-key
```

| | Start | Stop |
|---|---|---|
| Mac | `scripts/start-mac.sh` | `scripts/stop-mac.sh` |
| Linux | `scripts/start-linux.sh` | `scripts/stop-linux.sh` |
| Windows | `powershell -ExecutionPolicy Bypass -File scripts/start-windows.ps1` | `powershell -ExecutionPolicy Bypass -File scripts/stop-windows.ps1` |

Then open http://localhost:8000 and sign up. If that port is taken, set `PRELEGAL_PORT`, for example `PRELEGAL_PORT=8010 scripts/start-mac.sh`. On Windows, run `$env:PRELEGAL_PORT = 8010` in PowerShell first, then the start command.

**Your data:** chat messages and document details are sent to OpenAI, which charges for each message. Accounts and documents are stored in a temporary database that is erased at every start.

## Tests

The tests need [uv](https://docs.astral.sh/uv/) and Node.js. They use a fake AI, so they cost nothing.

```console
(cd backend && uv run pytest)
(cd frontend && npm install && npm test)
(cd frontend && npx playwright install chromium && npm run test:e2e)
uv run --no-project python -m unittest discover tests
```

| Suite | Tests | Covers |
|---|---|---|
| Backend | 119 | Accounts, saved documents, the chat API and the AI's instructions |
| Frontend | 162 | Validation, applying the AI's answers, document text and PDFs |
| Browser | 32 | Whole user journeys in Chromium, such as one user not seeing another's documents |
| Templates | 13 | The legal texts are unchanged and match the catalog |

## Known limitations

- It isn't ready to be put online: there is no password reset, email confirmation or limit on sign-in attempts, and the container runs as root.
- Accounts and documents are erased at every start, and users can't delete a document themselves.
- Only the mutual NDA and the cloud service agreement are known to have been completed with the real AI. The other documents are tested with a fake one.
- The browser tests only use Chromium. The Windows scripts haven't been tested, and the Linux scripts haven't been tested on Linux.
- The PDF font only covers Latin, Greek and Cyrillic characters, so others are refused.
- If the same document is open in two places, only the first save is kept. The other place is asked to load the latest version.
- A lawyer hasn't checked the generated cover pages or the choice of required fields.

## What I learned

- **A structured AI answer can still be wrong.** Structured Outputs fix the shape of an answer, not whether its values make sense, so the app validates each one and tells the user when it refuses it.
- **Data design can prevent AI mistakes.** A time limit and its number of years were once two fields, and a limit the user had removed could come back. Storing them as one value fixed it.
- **One source of truth saves work.** With every field in `documents.json`, the AI's instructions, the validation and the cover pages all follow the same list.
- **Saving needs care.** Each save names the version it is based on, so an old browser tab can't overwrite newer work.
- **Fake-AI tests only go so far.** They are free and repeatable, but don't show how well the real AI handles a conversation.
- **AI-written code needs checking too.** Working in small tasks, with tests and a code review for each feature, caught real bugs before they were merged.

## License and credits

- **Code:** [MIT](LICENSE).
- **Legal templates:** by [Common Paper](https://commonpaper.com), used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), not this repository's MIT license. The template texts are unmodified; only the files were renamed. In the documents it creates, Prelegal fills in or adds a cover page and says so. The sources are listed in [`templates/LICENSE.txt`](templates/LICENSE.txt). Common Paper doesn't endorse this project.
- **PDF font:** [Tinos](https://github.com/googlefonts/tinos), under the [SIL Open Font License](frontend/public/fonts/OFL.txt).
