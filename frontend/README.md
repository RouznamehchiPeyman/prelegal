# Prelegal frontend

A Next.js app that creates a Mutual NDA. It is built as static files, which the FastAPI backend serves. The user chats with an AI, sees the agreement fill in beside the chat, and downloads it as a PDF. Each message is sent with the document's details to the backend, which passes them to OpenAI. The conversation and document are kept only in the browser tab.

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

- `src/lib/templates.ts` reads the NDA from `../templates` through `../catalog.json` at build time, so the whole repository must be checked out to build.
- `src/lib/form.ts` defines the NDA's fields and their validation.
- `src/lib/nda-chat.ts` applies the AI's answers to those fields. Values that fail validation are left out and reported in the chat.
- `src/hooks/useChat.ts` and `src/components/ChatPanel.tsx` are the chat itself, and know nothing about NDAs.
- `src/lib/document.ts` fills in the cover page and turns both templates into a list of blocks. The build fails if a blank it expects is missing from the template.
- `src/components/NdaPreview.tsx` and `NdaPdf.tsx` render those same blocks as a web page and a PDF.

The cover page cites the version of the Standard Terms given in the catalog, and the Standard Terms are never changed. For the District of Columbia, where "the State of" would be wrong, the correction is added to the cover page's modifications.

The PDF uses the [Tinos](https://github.com/googlefonts/tinos) font ([license](public/fonts/OFL.txt)), which covers Latin, Greek and Cyrillic. The validation rejects other characters because they would be missing from the PDF.
