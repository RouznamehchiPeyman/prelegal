"use client";

import { useMemo, useState } from "react";
import { useChat } from "@/hooks/useChat";
import { type Message, postChat, todayIso } from "@/lib/chat";
import { buildDocument, documentFilename, type NdaTemplates } from "@/lib/document";
import { EMPTY_FORM, type NdaForm, validateForm } from "@/lib/form";
import { applyTurn, describeTurn, GREETING, type NdaTurn } from "@/lib/nda-chat";
import { ChatPanel } from "./ChatPanel";
import { NdaPreview } from "./NdaPreview";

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

export function NdaCreator({ templates }: { templates: NdaTemplates }) {
  const [form, setForm] = useState<NdaForm>(EMPTY_FORM);
  const [download, setDownload] = useState<DownloadState>("idle");
  const chat = useChat(GREETING, exchange);

  const nda = useMemo(() => buildDocument(templates, form), [templates, form]);
  const missing = Object.keys(validateForm(form)).length;

  async function exchange(history: Message[]): Promise<string> {
    const turn = await postChat<NdaTurn>({
      today: todayIso(),
      fields: form,
      messages: history.slice(-MAX_MESSAGES),
    });
    const result = applyTurn(form, turn);
    setForm(result.form);
    return describeTurn(turn.reply, result.rejected);
  }

  async function handleDownload() {
    setDownload("working");
    try {
      // The PDF library is large, so load it only when it's needed.
      const { createPdf } = await import("./NdaPdf");
      saveFile(await createPdf(nda), documentFilename(form));
      setDownload("idle");
    } catch (error) {
      console.error("PDF creation failed", error);
      setDownload("failed");
    }
  }

  const status =
    download === "failed"
      ? "The PDF couldn't be created. Check your connection and try again."
      : missing
        ? `${missing} ${missing === 1 ? "detail" : "details"} left to complete`
        : "Ready to download and sign";

  return (
    <main className="workspace">
      <div className="details">
        <header>
          <p className="brand">Prelegal</p>
          <h1>Create a Mutual NDA</h1>
          <p className="small-print">
            Your messages and the details in the document are sent to OpenAI to write the
            replies. Prelegal doesn&apos;t save them. It is a prototype and doesn&apos;t give
            legal advice: have a lawyer review the NDA before you sign it.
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
            disabled={missing > 0 || chat.busy || download === "working"}
          >
            {download === "working" ? "Creating PDF…" : "Download PDF"}
          </button>
        </div>
      </div>

      <NdaPreview nda={nda} />
    </main>
  );
}
