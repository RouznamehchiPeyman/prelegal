import type { DocumentType, Values } from "./library";

/** Details for a complete Mutual NDA, with the optional fields left blank. */
export const NDA_VALUES: Values = {
  effectiveDate: "2026-12-24",
  governingLaw: "Delaware",
  jurisdiction: "New Castle, Delaware",
  party1Name: "Ada Park",
  party1Company: "Northwind Robotics, Inc.",
  party1Address: "legal@northwind.example",
  party2Name: "Sam Osei",
  party2Company: "Harbor & Pine LLC",
  party2Address: "12 Quay Street\nPortland, ME 04101",
};

/** An answer for every required field of a document, or for every field. */
export function fillIn({ fields }: DocumentType, { optional = false } = {}): Values {
  const example = { date: "2026-12-24", usState: "Delaware", term: "2", long: "", text: "" };
  return Object.fromEntries(
    Object.entries(fields)
      .filter(([, field]) => field.required || optional)
      .map(([id, field]) => [id, example[field.kind ?? "text"] || `Answer for ${id}`]),
  );
}
