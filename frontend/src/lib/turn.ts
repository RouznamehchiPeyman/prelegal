/** Applies the AI's answers to the document. */
import type { Field, Library, Values } from "./library";
import { cleanText, missingFields, validateValue } from "./validate";

/** What the AI answers; matches Turn in the backend. */
export interface Turn {
  /** null leaves the document as it is. */
  document: string | null;
  updates: { field: string; value: string }[];
  /** Never includes a term, which always has a value. */
  clear: string[];
  reply: string;
}

/** The chosen document and everything entered so far, including for earlier documents. */
export interface Draft {
  documentId: string | null;
  values: Values;
}

export const EMPTY_DRAFT: Draft = { documentId: null, values: {} };

export const GREETING =
  "Hi! I can help you create a legal document, such as an NDA or a cloud service agreement. What do you need it for?";

/** Tidy a value, and replace special hyphens and spaces that the PDF font can't draw. */
function cleanValue(field: Field, value: string): string {
  const text = cleanText(value)
    .replace(/[\u2010\u2011\u2212]/g, "-")
    .replace(/[^\S\n]/g, " ");
  if (field.kind === "long") return text;
  const line = text.replace(/\s+/g, " ");
  // The AI may write "2 years" or "Perpetual".
  return field.kind === "term" ? line.toLowerCase().replace(/ years?$/, "") : line;
}

/** Every field of every document. */
function allFields(library: Library): Record<string, Field> {
  return Object.assign({}, ...Object.values(library).map(({ fields }) => fields));
}

/** Return the changed draft, and a message for every value that couldn't be used. */
export function applyTurn(
  library: Library,
  draft: Draft,
  turn: Turn,
): { draft: Draft; rejected: string[]; misplaced: string[] } {
  const documentId = turn.document ?? draft.documentId;
  // Anything given before a document is chosen is kept for later.
  const fields = documentId ? library[documentId].fields : allFields(library);
  const values = { ...draft.values };
  const rejected: string[] = [];
  const misplaced: string[] = [];

  const updates = turn.updates.filter(({ value }) => value.trim());
  const updated = new Set(updates.map(({ field }) => field));
  // If a cleared field gets a new value too, keep the old one in case the new one is rejected.
  for (const id of turn.clear) {
    if (fields[id] && !updated.has(id)) values[id] = "";
  }

  const reject = (field: Field, value: string) => {
    const error = validateValue(field, value);
    if (error) rejected.push(`${field.label}: ${error}`);
    return Boolean(error);
  };
  if (documentId !== draft.documentId) {
    for (const id of Object.keys(values)) {
      if (fields[id] && !updated.has(id)) reject(fields[id], values[id]);
    }
  }
  for (const update of updates) {
    const field = fields[update.field];
    if (!field) {
      misplaced.push(`${allFields(library)[update.field].label} isn't part of this document.`);
      continue;
    }
    const value = cleanValue(field, update.value);
    if (!reject(field, value)) values[update.field] = value;
  }
  return { draft: { documentId, values }, rejected, misplaced };
}

/** What to ask next, or nothing if the document is complete. */
function nextQuestion(library: Library, { documentId, values }: Draft): string {
  if (!documentId) return "Which document do you need?";
  const document = library[documentId];
  const [missing] = missingFields(document, values);
  return missing ? `What should I put for “${document.fields[missing].label}”?` : "";
}

/**
 * Add unused values to the reply, so the user and the AI both see them. If something
 * is still needed and the AI didn't ask for it, add a question too.
 */
export function describeTurn(
  library: Library,
  reply: string,
  { draft, rejected, misplaced }: ReturnType<typeof applyTurn>,
): string {
  const notes = [...rejected, ...misplaced].map((message) => `Not applied. ${message}`);
  const asked = /[?？؟]/.test(reply);
  const question = rejected.length
    ? "What should I use instead?"
    : asked
      ? ""
      : nextQuestion(library, draft);
  return [reply, ...notes, question].filter(Boolean).join("\n\n");
}
