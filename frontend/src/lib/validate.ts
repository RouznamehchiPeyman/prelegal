/** The rules for a value, and for a complete document. */
import { type DocumentType, documentValues, type Field, type Values } from "./library";

export const DISTRICT_OF_COLUMBIA = "District of Columbia";

export const GOVERNING_LAWS = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado",
  "Connecticut", "Delaware", DISTRICT_OF_COLUMBIA, "Florida", "Georgia",
  "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky",
  "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota",
  "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire",
  "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota",
  "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
  "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
  "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
];

/**
 * Characters outside the ranges the PDF font can draw: Latin, Greek, Cyrillic
 * and common punctuation. Anything else would silently vanish from the PDF.
 */
const UNSUPPORTED =
  /[^\s\u0020-\u007E\u00A0-\u024F\u0386-\u03CE\u0400-\u045F\u0490\u0491\u1E80-\u1E85\u1EF2\u1EF3\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u20AC\u2116\u2122]/u;

/** Dates outside this range are almost certainly typing mistakes. */
const MIN_DATE = "2000-01-01";
const MAX_DATE = "2099-12-31";

/** Limits that keep each table row within a page of the PDF. A field can set its own. */
const MAX_LENGTH = 200;
const MAX_LONG_LENGTH = 1000;
const MAX_LONG_LINES = 20;

/** Trim and normalise typed text so the preview and PDF show the same thing. */
export function cleanText(value: string): string {
  return value.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ").trim();
}

/** Whether the value is a real calendar date, written YYYY-MM-DD. */
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Return a message if a value isn't allowed in a field. */
export function validateValue(field: Field, value: string): string | undefined {
  const text = cleanText(value);
  if (!text) return field.required ? "This detail is required." : undefined;

  const unsupported = text.match(UNSUPPORTED);
  if (unsupported) {
    return `The PDF can't show “${unsupported[0]}”. Use Latin, Greek or Cyrillic characters.`;
  }
  switch (field.kind) {
    case "usState":
      return GOVERNING_LAWS.includes(text)
        ? undefined
        : "Choose a US state or the District of Columbia.";
    case "date":
      return isCalendarDate(text) && text >= MIN_DATE && text <= MAX_DATE
        ? undefined
        : "Enter a date with a year from 2000 to 2099.";
    case "term":
      return text === field.openEnded || /^[1-9]\d?$/.test(text)
        ? undefined
        : "Enter a whole number of years from 1 to 99.";
  }
  const long = field.kind === "long";
  const maxLength = field.maxLength ?? (long ? MAX_LONG_LENGTH : MAX_LENGTH);
  const maxLines = field.maxLines ?? (long ? MAX_LONG_LINES : 1);
  if (text.length > maxLength || text.split("\n").length > maxLines) {
    return maxLines === 1
      ? `Use ${maxLength} characters or fewer.`
      : `Use ${maxLength} characters and ${maxLines} lines or fewer.`;
  }
}

/** Return the ids of the fields that stop a document from being complete. */
export function incompleteFields(document: DocumentType, values: Values): string[] {
  const current = documentValues(document, values);
  return Object.keys(document.fields).filter((id) =>
    validateValue(document.fields[id], current[id]),
  );
}
