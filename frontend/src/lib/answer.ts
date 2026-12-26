/** Shows the user's answers in a document. */
import type { Run } from "./markdown";
import { cleanText } from "./validate";

/** An answer, or a marked gap if it's still needed. */
export function answer(value: string, label: string): Run {
  const text = cleanText(value);
  return text ? { text, kind: "value" } : { text: `[${label}]`, kind: "missing" };
}

export function formatDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}
