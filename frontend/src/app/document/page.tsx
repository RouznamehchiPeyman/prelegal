import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentEditor } from "@/components/DocumentEditor";
import { loadLibrary } from "@/lib/templates";

export const metadata: Metadata = { title: "Document | Prelegal" };

export default function DocumentPage() {
  return (
    <Suspense>
      <DocumentEditor library={loadLibrary()} />
    </Suspense>
  );
}
