import { readFileSync } from "node:fs";
import path from "node:path";
import type { DocumentType, Field, Library } from "./library";

const PROJECT_ROOT = path.join(process.cwd(), "..");
const NDA_COVER_PAGE = "mutual-nda-cover-page";

interface CatalogEntry {
  id: string;
  name: string;
  filename: string;
  version: string | null;
  source_url: string;
}

interface DocumentEntry {
  id: string;
  parties: string[];
  required: string[];
  optional: string[];
  overrides?: Record<string, Partial<Field>>;
}

const read = (...file: string[]) => readFileSync(path.join(PROJECT_ROOT, ...file), "utf-8");

/** Read every document from the shared template dataset (build time only). */
export function loadLibrary(): Library {
  const catalog: { templates: CatalogEntry[] } = JSON.parse(read("catalog.json"));
  const { fields, documents }: { fields: Record<string, Field>; documents: DocumentEntry[] } =
    JSON.parse(read("documents.json"));
  const find = (id: string) => catalog.templates.find((template) => template.id === id)!;

  const load = ({ id, parties, required, optional, overrides }: DocumentEntry): DocumentType => {
    const { name, version, filename, source_url } = find(id);
    const describe = (fieldId: string): [string, Field] => [
      fieldId,
      { ...fields[fieldId], ...overrides?.[fieldId], required: required.includes(fieldId) },
    ];
    return {
      id,
      name,
      version,
      sourceUrl: source_url,
      parties,
      fields: Object.fromEntries([...required, ...optional].map(describe)),
      standardTerms: read("templates", filename),
      ...(id === "mutual-nda" && { coverPage: read("templates", find(NDA_COVER_PAGE).filename) }),
    };
  };
  return Object.fromEntries(documents.map((entry) => [entry.id, load(entry)]));
}
