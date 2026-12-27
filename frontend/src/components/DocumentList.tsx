"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { callApi, type DocumentSummary, SAVED_LATE } from "@/lib/api";
import type { Library } from "@/lib/library";
import { describeProgress, missingFields } from "@/lib/validate";
import { Disclaimer } from "./Disclaimer";
import { TopBar } from "./TopBar";

function DocumentRow({ library, saved }: { library: Library; saved: DocumentSummary }) {
  const type = library[saved.document];
  const parties = type.parties.map((role) => saved.fields[`${role}Company`]).filter(Boolean);
  const missing = missingFields(type, saved.fields).length;
  const changed = new Date(saved.updated_at).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <li>
      <Link href={`/document/?id=${saved.id}`} className="document-row">
        <span>
          <strong>{type.name}</strong>
          <span className="small-print">{parties.join(" and ") || "No parties yet"}</span>
        </span>
        <span className="status" data-ready={missing === 0}>
          {describeProgress(missing)}
        </span>
        <time className="small-print" dateTime={saved.updated_at}>
          {changed}
        </time>
      </Link>
    </li>
  );
}

export function DocumentList({ library }: { library: Library }) {
  const [documents, setDocuments] = useState<DocumentSummary[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      callApi<DocumentSummary[]>("GET", "/api/documents").then(setDocuments, (error: Error) =>
        setError(error.message),
      );
    load();
    window.addEventListener(SAVED_LATE, load);
    return () => window.removeEventListener(SAVED_LATE, load);
  }, []);

  return (
    <div className="page">
      <TopBar />
      <main className="dashboard">
        <div className="dashboard-title">
          <h1>My documents</h1>
          <Link href="/document/" className="primary">
            New document
          </Link>
        </div>
        <Disclaimer />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!documents && !error && <p className="small-print">Loading…</p>}
        {documents?.length === 0 && (
          <div className="empty">
            <h2>No documents yet</h2>
            <p>Start one, and it will be saved here as you chat.</p>
          </div>
        )}
        {documents && documents.length > 0 && (
          <ul className="document-list" aria-label="Documents">
            {documents.map((saved) => (
              <DocumentRow key={saved.id} library={library} saved={saved} />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
