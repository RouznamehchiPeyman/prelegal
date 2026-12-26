"use client";

import { useMemo, useState } from "react";
import { useChat } from "@/hooks/useChat";
import { type Message, postChat, todayIso } from "@/lib/chat";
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
import { documentValues, missingFields } from "@/lib/validate";
import { ChatPanel } from "./ChatPanel";
import { DocumentPreview } from "./DocumentPreview";

type DownloadState = "idle" | "working" | "failed";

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

export function DocumentCreator({ library }: { library: Library }) {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [download, setDownload] = useState<DownloadState>("idle");
  const chat = useChat(GREETING, exchange);

  const chosen = draft.documentId ? library[draft.documentId] : undefined;
  const legalDocument = useMemo(
    () => chosen && buildDocument(chosen, draft.values),
    [chosen, draft.values],
  );
  const missing = chosen && missingFields(chosen, draft.values).length;

  async function exchange(history: Message[]): Promise<string> {
    const turn = await postChat<Turn>({
      today: todayIso(),
      document: draft.documentId,
      fields: { ...draft.values, ...(chosen && documentValues(chosen, draft.values)) },
      messages: history.slice(-MAX_MESSAGES),
    });
    const result = applyTurn(library, draft, turn);
    setDraft(result.draft);
    return describeTurn(library, turn.reply, result);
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
        : missing
          ? `${missing} ${missing === 1 ? "detail" : "details"} left to complete`
          : "Ready to download and sign";

  return (
    <main className="workspace">
      <div className="details">
        <header>
          <p className="brand">Prelegal</p>
          <h1>{chosen?.name ?? "Create a legal document"}</h1>
          <p className="small-print">
            Your messages and the details in the document are sent to OpenAI to write the
            replies. Prelegal doesn&apos;t save them. It is a prototype and doesn&apos;t give
            legal advice: have a lawyer review the document before you sign it.
          </p>
        </header>

        <ChatPanel {...chat} />

        <div className="actions">
          <p role="status" className={download === "failed" ? "error" : undefined}>
            {status}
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
