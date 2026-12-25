"use client";

import { type FormEvent, useMemo, useState, useSyncExternalStore } from "react";
import { buildDocument, documentFilename, type NdaTemplates } from "@/lib/document";
import {
  EMPTY_FORM,
  type FieldKey,
  GOVERNING_LAWS,
  MAX_EFFECTIVE_DATE,
  MIN_EFFECTIVE_DATE,
  type NdaForm,
  PARTY_NUMBERS,
  validateForm,
} from "@/lib/form";
import { FormProvider, SelectField, TermField, TextField } from "./fields";
import { NdaPreview } from "./NdaPreview";

type DownloadState = "idle" | "working" | "failed";

const subscribeToNothing = () => () => {};

/** False in the server-rendered page, true once React has taken over in the browser. */
function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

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
  const hydrated = useHydrated();
  const [form, setForm] = useState<NdaForm>(EMPTY_FORM);
  const [showErrors, setShowErrors] = useState(false);
  const [download, setDownload] = useState<DownloadState>("idle");

  const nda = useMemo(() => buildDocument(templates, form), [templates, form]);
  const errors = useMemo(() => validateForm(form), [form]);
  const errorCount = Object.keys(errors).length;

  const setField = (key: FieldKey, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (errorCount) {
      setShowErrors(true);
      const controls = Array.from(event.currentTarget.elements) as HTMLElement[];
      controls.find((control) => control.id in errors)?.focus();
      return;
    }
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
      : errorCount
        ? `${errorCount} ${errorCount === 1 ? "detail" : "details"} left to complete`
        : "Ready to download and sign";

  return (
    <main className="workspace">
      <form className="details" onSubmit={handleSubmit} noValidate>
        <header>
          <p className="brand">Prelegal</p>
          <h1>Create a Mutual NDA</h1>
          <p>
            Fill in the details and check them against the document. Your entries stay in
            this browser tab and are lost when you close it.
          </p>
        </header>

        <FormProvider value={{ form, errors: showErrors ? errors : {}, setField }}>
          <section>
            <h2>The agreement</h2>
            <TextField name="purpose" label="How confidential information may be used" rows={3} />
            <TextField
              name="effectiveDate"
              label="Effective date"
              type="date"
              min={MIN_EFFECTIVE_DATE}
              max={MAX_EFFECTIVE_DATE}
              action={
                <button type="button" onClick={() => setField("effectiveDate", todayIso())}>
                  Use today
                </button>
              }
            />
            <TermField
              name="mndaTerm"
              yearsName="mndaTermYears"
              label="How long the NDA lasts"
              yearsOption={{ value: "expires", label: "Expires" }}
              openOption={{ value: "continues", label: "Continues until terminated" }}
            />
            <TermField
              name="confidentialityTerm"
              yearsName="confidentialityYears"
              label="How long information stays protected"
              yearsOption={{ value: "years", label: "For" }}
              openOption={{ value: "perpetual", label: "Forever" }}
            />
          </section>

          {PARTY_NUMBERS.map((n) => (
            <section key={n} aria-labelledby={`party${n}-heading`}>
              <h2 id={`party${n}-heading`}>Party {n}</h2>
              <TextField name={`party${n}Company`} label="Company" />
              <TextField name={`party${n}Name`} label="Name of person signing" />
              <TextField name={`party${n}Title`} label="Job title" optional />
              <TextField
                name={`party${n}Address`}
                label="Email or postal address for notices"
                rows={2}
              />
            </section>
          ))}

          <section>
            <h2>Law and changes</h2>
            <SelectField name="governingLaw" label="Governing law" options={GOVERNING_LAWS} />
            <TextField
              name="jurisdiction"
              label="Courts located in"
              placeholder="New Castle, Delaware"
            />
            <TextField
              name="modifications"
              label="Changes to the standard terms"
              rows={3}
              optional
            />
          </section>
        </FormProvider>

        <p className="small-print">
          Prelegal is a prototype and doesn&apos;t give legal advice. Have a lawyer review the
          NDA before you sign it.
        </p>

        <div className="actions">
          <p role="status" className={download === "failed" ? "error" : undefined}>
            {status}
          </p>
          {/* Until React handles the submit event, the browser would submit the form itself. */}
          <button
            type="submit"
            className="primary"
            disabled={!hydrated || download === "working"}
          >
            {download === "working" ? "Creating PDF…" : "Download PDF"}
          </button>
        </div>
      </form>

      <NdaPreview nda={nda} />
    </main>
  );
}
