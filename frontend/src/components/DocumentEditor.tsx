"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { callApi, type SavedDocument } from "@/lib/api";
import type { Library } from "@/lib/library";
import { DocumentCreator } from "./DocumentCreator";
import { TopBar } from "./TopBar";

interface ViewProps {
  library: Library;
  id: string | null;
  onCreated: (id: string) => void;
}

/** Loads one document, or starts a new one. */
function DocumentView({ library, id, onCreated }: ViewProps) {
  // A new document gets its id when it is first saved, which mustn't load it again.
  const [savedId] = useState(id);
  const [saved, setSaved] = useState<SavedDocument>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!savedId) return;
    callApi<SavedDocument>("GET", `/api/documents/${encodeURIComponent(savedId)}`).then(
      setSaved,
      (error: Error) => setError(error.message),
    );
  }, [savedId]);

  if (!savedId || saved) {
    return (
      <DocumentCreator library={library} savedId={savedId} saved={saved} onCreated={onCreated} />
    );
  }
  return (
    <main className="dashboard">
      {error ? (
        <>
          <h1>This document can&apos;t be opened</h1>
          <p role="alert">{error}</p>
          <p>
            <Link href="/">Go to my documents</Link>
          </p>
        </>
      ) : (
        <p className="small-print">Loading…</p>
      )}
    </main>
  );
}

/** Shows the document named in the address, or a new one. */
export function DocumentEditor({ library }: { library: Library }) {
  const id = useSearchParams().get("id");
  const [view, setView] = useState({ id, key: 0, created: "" });

  // Start again when the address names another document, but not when the one on
  // screen has just been given its id.
  if (id !== view.id) {
    const key = id === view.created ? view.key : view.key + 1;
    setView({ id, key, created: "" });
  }

  function handleCreated(created: string) {
    setView((view) => ({ ...view, created }));
    window.history.replaceState(null, "", `/document/?id=${created}`);
  }

  return (
    <div className="page">
      <TopBar />
      <DocumentView key={view.key} library={library} id={id} onCreated={handleCreated} />
    </div>
  );
}
