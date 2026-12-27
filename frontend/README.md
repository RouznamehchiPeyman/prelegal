# Prelegal frontend

A Next.js app that creates legal documents. It is built as static files, which the FastAPI backend serves. The user chats with an AI to choose a document, sees it fill in beside the chat, and downloads it as a PDF. Each message is sent with the document's details to the backend, which passes them to OpenAI. The backend saves the conversation and document to the user's account after every answer.

## Run it

```console
npm install
npm run dev
```

Then open http://localhost:3000. The chat needs the backend too, so run this in `backend/`:

```console
uv run uvicorn app.main:create_app --factory
```

`next dev` passes `/api` requests to it on port 8000. Building needs internet access to fetch the interface font.

## Check it

```console
npm run lint
npm test
npx playwright install chromium  # once
npm run test:e2e
```

`test:e2e` needs [uv](https://docs.astral.sh/uv/). It builds the app and serves it through the backend on port 3100. To test an app that is already running, such as the container, set `E2E_BASE_URL`, for example `E2E_BASE_URL=http://localhost:8000`. The AI is always faked.

## How it works

- `src/lib/templates.ts` reads the documents from `../templates`, `../catalog.json` and `../documents.json` at build time, so the whole repository must be checked out to build.
- `src/lib/validate.ts` checks values against the fields in `documents.json`.
- `src/lib/turn.ts` applies the AI's answers. Values that fail validation are left out and reported in the chat. If something is still missing and the AI didn't ask a question, it adds one.
- `src/lib/api.ts` calls the backend, and goes to the sign-in page if the session has ended.
- `src/lib/session.ts` signs out. It reloads the page and any other open tabs, so the next user can't see the last one's documents.
- `src/components/DocumentList.tsx` is the home page. `DocumentEditor.tsx` opens a saved document or a new one, and `DocumentCreator.tsx` edits and saves it.
- `src/hooks/useChat.ts` and `src/components/ChatPanel.tsx` are the chat itself, and know nothing about documents.
- `src/lib/document.ts` turns a document into a list of blocks. The Mutual NDA's own cover page is filled in by `nda-cover.ts`, which fails if the template no longer has a blank it expects. `cover-page.ts` generates one for the other documents, whose templates have none.
- `src/components/DocumentPreview.tsx` and `DocumentPdf.tsx` render those same blocks as a web page and a PDF.

The NDA's cover page cites the version of the Standard Terms given in the catalog, and the Standard Terms are never changed. For the District of Columbia, where "the State of" would be wrong, the correction is added to the cover page's modifications.

The PDF uses the [Tinos](https://github.com/googlefonts/tinos) font ([license](public/fonts/OFL.txt)), which covers Latin, Greek and Cyrillic. The validation rejects other characters because they would be missing from the PDF.
