"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@/hooks/useChat";
import { ApiError, callApi, SAVED_LATE, type SavedDocument } from "@/lib/api";
import { type Message, messagesToSave, todayIso } from "@/lib/chat";
import { buildDocument, documentFilename } from "@/lib/document";
import type { Library } from "@/lib/library";
import {
  applyTurn,
  describeTurn,
  type Draft,
  EMPTY_DRAFT,
  GREETING,
  type Turn,
} from "@/lib/turn";
import { describeProgress, documentValues, missingFields } from "@/lib/validate";
import { ChatPanel } from "./ChatPanel";
import { DocumentPreview } from "./DocumentPreview";

type DownloadState = "idle" | "working" | "failed";
type SaveState = "none" | "working" | "saved" | "failed" | "outdated";

interface Stored {
  id: number;
  version: number;
}

/** The document so far is always sent, so older messages can be left out. */
const MAX_MESSAGES = 40;

function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revoking straight away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

interface Props {
  library: Library;
  /** Both are missing for a new document. */
  savedId: string | null;
  saved?: SavedDocument;
  /** Called when a new document is first saved, if the user is still here. */
  onCreated: (id: string) => void;
}

export function DocumentCreator({ library, savedId, saved, onCreated }: Props) {
  const [stored, setStored] = useState<Stored | undefined>(
    saved && { id: Number(savedId), version: saved.version },
  );
  const mounted = useRef(false);
  const [draft, setDraft] = useState<Draft>(
    saved ? { documentId: saved.document, values: saved.fields } : EMPTY_DRAFT,
  );
  const [saving, setSaving] = useState<SaveState>(saved ? "saved" : "none");
  const [download, setDownload] = useState<DownloadState>("idle");
  const chat = useChat(
    saved?.messages ?? [{ role: "assistant", content: GREETING }],
    exchange,
  );

  // The AI can answer after the user has left the page.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const chosen = draft.documentId ? library[draft.documentId] : undefined;
  const legalDocument = useMemo(
    () => chosen && buildDocument(chosen, draft.values),
    [chosen, draft.values],
  );
  const missing = chosen && missingFields(chosen, draft.values).length;

  async function exchange(history: Message[]): Promise<string> {
    const turn = await callApi<Turn>("POST", "/api/chat", {
      today: todayIso(),
      document: draft.documentId,
      fields: { ...draft.values, ...(chosen && documentValues(chosen, draft.values)) },
      messages: history.slice(-MAX_MESSAGES),
    });
    const result = applyTurn(library, draft, turn);
    setDraft(result.draft);
    const reply = describeTurn(library, turn.reply, result);
    // Waiting for this keeps the chat busy, so two saves can't overlap.
    await save(result.draft, [...history, { role: "assistant", content: reply }]);
    return reply;
  }

  /** Save the document once its type is chosen. A failure is shown, but keeps the answer. */
  async function save({ documentId, values }: Draft, messages: Message[]) {
    if (!documentId) return;
    setSaving("working");
    const content = { document: documentId, fields: values, messages: messagesToSave(messages) };
    try {
      const result = stored
        ? await callApi<Stored>("PUT", `/api/documents/${stored.id}`, {
            ...content,
            version: stored.version,
          })
        : await callApi<Stored>("POST", "/api/documents", content);
      setStored(result);
      setSaving("saved");
      if (!mounted.current) window.dispatchEvent(new Event(SAVED_LATE));
      else if (!stored) onCreated(String(result.id));
    } catch (error) {
      setSaving(error instanceof ApiError && error.status === 409 ? "outdated" : "failed");
    }
  }

  async function handleDownload() {
    setDownload("working");
    try {
      // The PDF library is large, so load it only when it's needed.
      const { createPdf } = await import("./DocumentPdf");
      saveFile(await createPdf(legalDocument!), documentFilename(chosen!, draft.values));
      setDownload("idle");
    } catch (error) {
      console.error("PDF creation failed", error);
      setDownload("failed");
    }
  }

  const status =
    download === "failed"
      ? "The PDF couldn't be created. Check your connection and try again."
      : missing === undefined
        ? "No document chosen yet"
        : describeProgress(missing);

  return (
    <main className="workspace">
      <div className="details">
        <header>
          <h1>{chosen?.name ?? "Create a legal document"}</h1>
          <p className="small-print">
            Your messages and the details in the document are sent to OpenAI to write the
            replies. Prelegal saves them to your account until the server restarts. It doesn&apos;t
            give legal advice.
          </p>
        </header>

        <ChatPanel {...chat} locked={saving === "working" || saving === "outdated"} />

        {saving === "failed" && (
          <p className="error" role="alert">
            Your latest changes aren&apos;t saved.{" "}
            <button
              type="button"
              className="link"
              disabled={chat.busy}
              onClick={() => save(draft, chat.messages)}
            >
              Save again
            </button>
          </p>
        )}
        {saving === "outdated" && (
          <p className="error" role="alert">
            This document was changed somewhere else, so your latest changes aren&apos;t saved.{" "}
            <button type="button" className="link" onClick={() => window.location.reload()}>
              Load the latest version
            </button>
          </p>
        )}
        <div className="actions">
          <p role="status" className={download === "failed" ? "error" : undefined}>
            {status}
            {saving === "saved" && <span className="small-print">Saved to My documents</span>}
          </p>
          <button
            type="button"
            className="primary"
            onClick={handleDownload}
            disabled={missing !== 0 || chat.busy || download === "working"}
          >
            {download === "working" ? "Creating PDF…" : "Download PDF"}
          </button>
        </div>
      </div>

      <DocumentPreview document={legalDocument} />
    </main>
  );
}
