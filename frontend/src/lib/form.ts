/** The details a user enters, and the rules for a complete Mutual NDA. */

export const PARTY_NUMBERS = [1, 2] as const;
export type PartyNumber = (typeof PARTY_NUMBERS)[number];

type PartyField = "Name" | "Title" | "Company" | "Address";
export type PartyKey = `party${PartyNumber}${PartyField}`;

export interface NdaForm extends Record<PartyKey, string> {
  purpose: string;
  /** ISO date, e.g. 2026-12-24 */
  effectiveDate: string;
  mndaTerm: "expires" | "continues";
  mndaTermYears: string;
  confidentialityTerm: "years" | "perpetual";
  confidentialityYears: string;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
}

export type FieldKey = keyof NdaForm;
export type FormErrors = Partial<Record<FieldKey, string>>;

export const EMPTY_FORM: NdaForm = {
  purpose:
    "Evaluating whether to enter into a business relationship with the other party.",
  effectiveDate: "",
  mndaTerm: "expires",
  mndaTermYears: "1",
  confidentialityTerm: "years",
  confidentialityYears: "1",
  governingLaw: "",
  jurisdiction: "",
  modifications: "",
  party1Name: "",
  party1Title: "",
  party1Company: "",
  party1Address: "",
  party2Name: "",
  party2Title: "",
  party2Company: "",
  party2Address: "",
};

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

const REQUIRED: Partial<Record<FieldKey, string>> = {
  purpose: "Enter how confidential information may be used.",
  effectiveDate: "Choose the date the NDA takes effect.",
  governingLaw: "Choose the state whose law governs the NDA.",
  jurisdiction: "Enter where the courts are located.",
  party1Name: "Enter the name of the person signing.",
  party1Company: "Enter the company name.",
  party1Address: "Enter an email or postal address.",
  party2Name: "Enter the name of the person signing.",
  party2Company: "Enter the company name.",
  party2Address: "Enter an email or postal address.",
};

/**
 * Characters outside the ranges the PDF font can draw: Latin, Greek, Cyrillic
 * and common punctuation. Anything else would silently vanish from the PDF.
 */
const UNSUPPORTED =
  /[^\s\u0020-\u007E\u00A0-\u024F\u0386-\u03CE\u0400-\u045F\u0490\u0491\u1E80-\u1E85\u1EF2\u1EF3\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u20AC\u2116\u2122]/u;

/** Effective dates outside this range are almost certainly typing mistakes. */
export const MIN_EFFECTIVE_DATE = "2000-01-01";
export const MAX_EFFECTIVE_DATE = "2099-12-31";

/** Limits that keep each row of the signature table within a page. */
const MAX_PARTY_LENGTH = 120;
const MAX_ADDRESS_LENGTH = 300;
const MAX_ADDRESS_LINES = 8;

/** Limits on the other free text, far above what an NDA normally needs. */
const MAX_LENGTHS: Partial<Record<FieldKey, number>> = {
  purpose: 1000,
  jurisdiction: 200,
  modifications: 2000,
};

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

function isValidYears(value: string): boolean {
  return /^[1-9]\d?$/.test(value);
}

/** Return a message for every field that stops the NDA from being complete. */
export function validateForm(form: NdaForm): FormErrors {
  const errors: FormErrors = {};
  // The number of years is unused, and can't be edited, when a term is open-ended.
  const unused = new Set<FieldKey>();
  if (form.mndaTerm !== "expires") unused.add("mndaTermYears");
  if (form.confidentialityTerm !== "years") unused.add("confidentialityYears");

  for (const key of Object.keys(form) as FieldKey[]) {
    if (unused.has(key)) continue;
    const value = cleanText(form[key]);
    const unsupported = value.match(UNSUPPORTED);
    if (!value && REQUIRED[key]) {
      errors[key] = REQUIRED[key];
    } else if (unsupported) {
      errors[key] =
        `The PDF can't show “${unsupported[0]}”. Use Latin, Greek or Cyrillic characters.`;
    } else if (value.length > (MAX_LENGTHS[key] ?? Infinity)) {
      errors[key] = `Use ${MAX_LENGTHS[key]} characters or fewer.`;
    }
  }

  if (form.governingLaw && !GOVERNING_LAWS.includes(form.governingLaw)) {
    errors.governingLaw = "Choose a US state or the District of Columbia.";
  }

  const date = form.effectiveDate;
  if (
    date &&
    (!isCalendarDate(date) || date < MIN_EFFECTIVE_DATE || date > MAX_EFFECTIVE_DATE)
  ) {
    errors.effectiveDate = "Enter a date with a year from 2000 to 2099.";
  }

  for (const n of PARTY_NUMBERS) {
    for (const key of [`party${n}Name`, `party${n}Title`, `party${n}Company`] as const) {
      if (cleanText(form[key]).length > MAX_PARTY_LENGTH) {
        errors[key] = `Use ${MAX_PARTY_LENGTH} characters or fewer.`;
      }
    }
    const address = cleanText(form[`party${n}Address`]);
    if (
      address.length > MAX_ADDRESS_LENGTH ||
      address.split("\n").length > MAX_ADDRESS_LINES
    ) {
      errors[`party${n}Address`] =
        `Use ${MAX_ADDRESS_LENGTH} characters and ${MAX_ADDRESS_LINES} lines or fewer.`;
    }
  }

  const yearsMessage = "Enter a whole number of years from 1 to 99.";
  if (!unused.has("mndaTermYears") && !isValidYears(form.mndaTermYears)) {
    errors.mndaTermYears = yearsMessage;
  }
  if (!unused.has("confidentialityYears") && !isValidYears(form.confidentialityYears)) {
    errors.confidentialityYears = yearsMessage;
  }
  return errors;
}
