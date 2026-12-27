# prelegal
A platform for drafting common legal agreement

## Status

🚧 This project is in progress. Expected completion: December 30, 2026.

## Run it

Prelegal creates legal documents, such as NDAs and cloud service agreements, through a chat with AI and downloads them as PDFs. Users sign up, and can come back to the documents they made. The documents are drafts and are subject to legal review. It needs [Docker](https://docs.docker.com/get-started/get-docker/) and an OpenAI API key, in a file named `.env` in this folder:

```
OPENAI_API_KEY=your-key
```

Chat messages and the document's details are sent to OpenAI, which charges for each message. Prelegal saves them, with the user's email and hashed password, until the next start.

| | Start | Stop |
|---|---|---|
| Mac | `scripts/start-mac.sh` | `scripts/stop-mac.sh` |
| Linux | `scripts/start-linux.sh` | `scripts/stop-linux.sh` |
| Windows | `powershell -ExecutionPolicy Bypass -File scripts/start-windows.ps1` | `powershell -ExecutionPolicy Bypass -File scripts/stop-windows.ps1` |

Then open http://localhost:8000. If that port is taken, set `PRELEGAL_PORT`, for example `PRELEGAL_PORT=8010 scripts/start-mac.sh`. On Windows, run `$env:PRELEGAL_PORT = 8010` in PowerShell first, then the start command.

One container runs the FastAPI app in `backend/`, which serves the API under `/api` and the static build of [`frontend/`](frontend/README.md). The SQLite database is temporary: it is recreated empty at every start.

## Check it

```console
(cd backend && uv run pytest)
(cd frontend && npm install && npm test)
uv run --no-project python -m unittest discover tests
```

The tests use a fake AI, so they cost nothing. The [frontend README](frontend/README.md#check-it) covers the browser tests.

## Templates

The legal document templates are in [`templates/`](templates/README.md), indexed by [`catalog.json`](catalog.json). [`documents.json`](documents.json) lists the details each document needs. They are by [Common Paper](https://commonpaper.com) and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([details](templates/LICENSE.txt)), not this repository's MIT license.
