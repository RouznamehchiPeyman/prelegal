/** Applies the AI's answers to the Mutual NDA. */
import { cleanText, type FieldKey, type NdaForm, validateForm } from "./form";

/** What the AI answers; matches NdaTurn in the backend. */
export interface NdaTurn {
  reply: string;
  /** null leaves a field as it is. */
  updates: Partial<Record<FieldKey, string | number | null>>;
  /** Never includes the terms, which always have a value. */
  clear: FieldKey[];
}

export const GREETING =
  "Hi! I'll help you create a Mutual NDA. Who are the two companies, and what do you want to share information about?";

const LABELS: Record<FieldKey, string> = {
  purpose: "Purpose",
  effectiveDate: "Effective date",
  mndaTerm: "How long the NDA lasts",
  mndaTermYears: "Years the NDA lasts",
  confidentialityTerm: "How long information stays protected",
  confidentialityYears: "Years information stays protected",
  governingLaw: "Governing law",
  jurisdiction: "Courts located in",
  modifications: "Changes to the standard terms",
  party1Name: "Party 1 signer",
  party1Title: "Party 1 job title",
  party1Company: "Party 1 company",
  party1Address: "Party 1 notice address",
  party2Name: "Party 2 signer",
  party2Title: "Party 2 job title",
  party2Company: "Party 2 company",
  party2Address: "Party 2 notice address",
};

const MULTILINE: FieldKey[] = ["purpose", "modifications", "party1Address", "party2Address"];

/** Tidy a value, and replace special hyphens and spaces that the PDF font can't draw. */
function cleanValue(key: FieldKey, value: string | number | null | undefined): string {
  const text = cleanText(String(value ?? ""))
    .replace(/[\u2010\u2011\u2212]/g, "-")
    .replace(/[^\S\n]/g, " ");
  return MULTILINE.includes(key) ? text : text.replace(/\s+/g, " ");
}

/** Years are checked even while a term is open-ended, so a bad number is never kept. */
function findError(form: NdaForm, key: FieldKey): string | undefined {
  return validateForm({ ...form, mndaTerm: "expires", confidentialityTerm: "years" })[key];
}

/** Drop a time limit that comes with its years: applying the years sets the limit too. */
function joinLimits(updates: NdaTurn["updates"]): NdaTurn["updates"] {
  const joined = { ...updates };
  if (updates.mndaTerm === "expires" && updates.mndaTermYears != null) {
    joined.mndaTerm = null;
  }
  if (updates.confidentialityTerm === "years" && updates.confidentialityYears != null) {
    joined.confidentialityTerm = null;
  }
  return joined;
}

/** Return the changed form, and a message for every value that isn't allowed in it. */
export function applyTurn(form: NdaForm, turn: NdaTurn): { form: NdaForm; rejected: string[] } {
  let next = form;
  const rejected: string[] = [];
  const updates = joinLimits(turn.updates);
  for (const key of turn.clear) {
    // If there's a new value too, keep the old one in case the new one is rejected.
    if (!cleanValue(key, updates[key])) next = { ...next, [key]: "" };
  }

  for (const key of Object.keys(updates) as FieldKey[]) {
    const value = cleanValue(key, updates[key]);
    if (!value) continue;
    const changed: NdaForm = { ...next, [key]: value };
    // A number of years only counts if its term has a limit.
    if (key === "mndaTermYears" && !updates.mndaTerm) changed.mndaTerm = "expires";
    if (key === "confidentialityYears" && !updates.confidentialityTerm) {
      changed.confidentialityTerm = "years";
    }
    const error = findError(changed, key);
    if (error) rejected.push(`${LABELS[key]}: ${error}`);
    else next = changed;
  }
  return { form: next, rejected };
}

/** Add rejected values to the reply, so the user and the AI both see them. */
export function describeTurn(reply: string, rejected: string[]): string {
  return [reply, ...rejected.map((message) => `Not applied. ${message}`)].join("\n\n");
}
