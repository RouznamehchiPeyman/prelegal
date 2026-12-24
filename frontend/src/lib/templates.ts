import { readFileSync } from "node:fs";
import path from "node:path";
import type { NdaTemplates } from "./document";

const PROJECT_ROOT = path.join(process.cwd(), "..");

interface CatalogEntry {
  id: string;
  filename: string;
  version: string | null;
}

/** Read the Mutual NDA from the shared template dataset (build time only). */
export function loadNdaTemplates(): NdaTemplates {
  const catalog: { templates: CatalogEntry[] } = JSON.parse(
    readFileSync(path.join(PROJECT_ROOT, "catalog.json"), "utf-8"),
  );
  const load = (id: string) => {
    const entry = catalog.templates.find((t) => t.id === id);
    if (!entry?.version) throw new Error(`No versioned template “${id}” in catalog.json`);
    const file = path.join(PROJECT_ROOT, "templates", entry.filename);
    return { text: readFileSync(file, "utf-8"), version: entry.version };
  };

  const terms = load("mutual-nda");
  return {
    coverPage: load("mutual-nda-cover-page").text,
    standardTerms: terms.text,
    termsVersion: terms.version,
  };
}
