"use client";

import { useMemo, useState } from "react";
import { useChat } from "@/hooks/useChat";
import { callApi, type SavedDocument } from "@/lib/api";
import { type Message, todayIso } from "@/lib/chat";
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
type SaveState = "none" | "saved" | "failed";

/** The document so far is always sent, so older messages can be left out. */
const MAX_MESSAGES = 40;

/** What the server lets a document keep of its conversation. */
const MAX_SAVED_MESSAGES = 100;
const MAX_SAVED_LENGTH = 10_000;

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
}

export function DocumentCreator({ library, savedId, saved }: Props) {
  const [id, setId] = useState(savedId);
  const [draft, setDraft] = useState<Draft>(
    saved ? { documentId: saved.document, values: saved.fields } : EMPTY_DRAFT,
  );
  const [saving, setSaving] = useState<SaveState>(saved ? "saved" : "none");
  const [download, setDownload] = useState<DownloadState>("idle");
  const chat = useChat(
    saved?.messages ?? [{ role: "assistant", content: GREETING }],
    exchange,
  );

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
    const content = {
      document: documentId,
      fields: values,
      messages: messages.slice(-MAX_SAVED_MESSAGES).map(({ role, content }) => ({
        role,
        content: content.slice(0, MAX_SAVED_LENGTH),
      })),
    };
    try {
      if (id) {
        await callApi("PUT", `/api/documents/${id}`, content);
      } else {
        const created = await callApi<{ id: number }>("POST", "/api/documents", content);
        setId(String(created.id));
        // Reloading the page now opens this document.
        window.history.replaceState(null, "", `/document/?id=${created.id}`);
      }
      setSaving("saved");
    } catch {
      setSaving("failed");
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

        <ChatPanel {...chat} />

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
