/** Applies the AI's answers to the document. */
import { type DocumentType, type Field, type Library, type Values } from "./library";
import { cleanText, incompleteFields, validateValue } from "./validate";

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
  return field.kind === "long" ? text : text.replace(/\s+/g, " ");
}

/** Drop values that the document doesn't allow, such as a country where it needs a US state. */
function allowedValues(document: DocumentType, values: Values): Values {
  return Object.fromEntries(
    Object.entries(values).filter(([id, value]) => {
      const field = document.fields[id];
      return !field || !value || !validateValue(field, value);
    }),
  );
}

/** The label of a field that the chosen document doesn't have. */
function labelOf(library: Library, id: string): string {
  return Object.values(library).find(({ fields }) => fields[id])!.fields[id].label;
}

/** Return the changed draft, and a message for every value that couldn't be used. */
export function applyTurn(
  library: Library,
  draft: Draft,
  turn: Turn,
): { draft: Draft; rejected: string[]; misplaced: string[] } {
  const documentId = turn.document ?? draft.documentId;
  if (!documentId) return { draft, rejected: [], misplaced: [] };

  const document = library[documentId];
  const values =
    documentId === draft.documentId ? { ...draft.values } : allowedValues(document, draft.values);
  const rejected: string[] = [];
  const misplaced: string[] = [];

  // If a cleared field gets a new value too, keep the old one in case the new one is rejected.
  const updated = new Set(turn.updates.filter(({ value }) => value.trim()).map((u) => u.field));
  for (const id of turn.clear) {
    if (document.fields[id] && !updated.has(id)) values[id] = "";
  }

  for (const update of turn.updates) {
    const field = document.fields[update.field];
    if (!update.value.trim()) continue;
    if (!field) {
      misplaced.push(`${labelOf(library, update.field)} isn't part of this document.`);
      continue;
    }
    const value = cleanValue(field, update.value);
    const error = validateValue(field, value);
    if (error) rejected.push(`${field.label}: ${error}`);
    else values[update.field] = value;
  }
  return { draft: { documentId, values }, rejected, misplaced };
}

/** What to ask next, or nothing if the document is complete. */
function nextQuestion(library: Library, { documentId, values }: Draft): string {
  if (!documentId) return "Which document do you need?";
  const document = library[documentId];
  const [missing] = incompleteFields(document, values);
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
