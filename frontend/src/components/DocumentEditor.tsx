"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { callApi, type SavedDocument } from "@/lib/api";
import type { Library } from "@/lib/library";
import { DocumentCreator } from "./DocumentCreator";
import { TopBar } from "./TopBar";

/** Opens the document named in the address, or a new one. */
export function DocumentEditor({ library }: { library: Library }) {
  const params = useSearchParams();
  // Saving a new document adds its id to the address, which mustn't load it again.
  const [id] = useState(params.get("id"));
  const [saved, setSaved] = useState<SavedDocument>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    callApi<SavedDocument>("GET", `/api/documents/${encodeURIComponent(id)}`).then(
      setSaved,
      (error: Error) => setError(error.message),
    );
  }, [id]);

  return (
    <div className="page">
      <TopBar />
      {!id || saved ? (
        <DocumentCreator library={library} savedId={id} saved={saved} />
      ) : (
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
      )}
    </div>
  );
}
