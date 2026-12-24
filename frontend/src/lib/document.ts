/**
 * Turns the Mutual NDA templates and the user's details into a list of blocks
 * that both the web preview and the PDF render.
 *
 * Values are inserted as marker tokens and resolved after the Markdown is
 * parsed, so nothing a user types is ever treated as markup.
 */
import {
  cleanText,
  DISTRICT_OF_COLUMBIA,
  type FieldKey,
  type NdaForm,
  PARTY_NUMBERS,
} from "./form";

export interface NdaTemplates {
  coverPage: string;
  standardTerms: string;
  /** Version of the standard terms, from catalog.json */
  termsVersion: string;
}

export interface Run {
  text: string;
  /** `value` is a detail the user entered; `missing` is one still needed. */
  kind?: "bold" | "term" | "hint" | "value" | "missing";
  href?: string;
}

export type Block =
  | { type: "heading"; level: number; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "hint"; runs: Run[] }
  | { type: "checkbox"; checked: boolean; runs: Run[] }
  | { type: "clause"; number: string; runs: Run[] }
  | { type: "table"; rows: Run[][][] };

export interface NdaDocument {
  coverPage: Block[];
  standardTerms: Block[];
}

type Values = Partial<Record<FieldKey, Run>>;

const token = (key: FieldKey) => `\uE000${key}\uE001`;

/** Replace text that must appear exactly once, so template changes can't go unnoticed. */
function replaceOnce(text: string, search: string, replacement: string): string {
  const parts = text.split(search);
  if (parts.length !== 2) {
    throw new Error(`Expected “${search}” once in the template, found ${parts.length - 1}`);
  }
  return parts.join(replacement);
}

function addTokens(coverPage: string, termsVersion: string): string {
  let text = coverPage;
  const replace = (search: string, replacement: string) => {
    text = replaceOnce(text, search, replacement);
  };

  // Upstream's cover page cites 1.0 but is published beside newer terms.
  text = text
    .replaceAll("Version 1.0", `Version ${termsVersion}`)
    .replaceAll("mutual-nda/1.0", `mutual-nda/${termsVersion}`);

  replace(
    "[Evaluating whether to enter into a business relationship with the other party.]",
    token("purpose"),
  );
  replace("[Today’s date]", token("effectiveDate"));
  replace("Expires [1 year(s)]", `Expires ${token("mndaTermYears")}`);
  replace("[1 year(s)]", token("confidentialityYears"));
  replace("[Fill in state]", token("governingLaw"));
  replace(
    "[Fill in city or county and state, i.e. “courts located in New Castle, DE”]",
    token("jurisdiction"),
  );
  replace("List any modifications to the MNDA", token("modifications"));

  const partyRow = (field: "Name" | "Title" | "Company" | "Address") =>
    `| ${PARTY_NUMBERS.map((n) => token(`party${n}${field}`)).join(" | ")} |`;
  replace("| Print Name | | |", `| Print Name ${partyRow("Name")}`);
  replace("| Title | | |", `| Title ${partyRow("Title")}`);
  replace("| Company | | |", `| Company ${partyRow("Company")}`);
  replace("postal address</label> | | |", `postal address</label> ${partyRow("Address")}`);
  return text;
}

export function formatDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

function formatYears(years: string): string {
  return years && `${years} ${years === "1" ? "year" : "years"}`;
}

function formatModifications(form: NdaForm): string {
  const modifications = [cleanText(form.modifications)];
  if (form.governingLaw === DISTRICT_OF_COLUMBIA) {
    // The standard terms say "the laws of the State of <Governing Law>".
    modifications.push(
      "In Section 9 of the Standard Terms, “the laws of the State of” is replaced with “the laws of the”.",
    );
  }
  return modifications.filter(Boolean).join("\n\n") || "None.";
}

function buildValues(form: NdaForm): Values {
  const required = (value: string, label: string): Run => {
    const text = cleanText(value);
    return text ? { text, kind: "value" } : { text: `[${label}]`, kind: "missing" };
  };
  const years = (selected: boolean, value: string): Run =>
    selected ? required(formatYears(value), "Number of years") : { text: "___ year(s)" };

  const values: Values = {
    purpose: required(form.purpose, "Purpose"),
    effectiveDate: required(formatDate(form.effectiveDate), "Effective date"),
    mndaTermYears: years(form.mndaTerm === "expires", form.mndaTermYears),
    confidentialityYears: years(
      form.confidentialityTerm === "years",
      form.confidentialityYears,
    ),
    governingLaw: required(form.governingLaw, "State"),
    jurisdiction: required(form.jurisdiction, "City or county and state"),
    modifications: { text: formatModifications(form), kind: "value" },
  };
  for (const n of PARTY_NUMBERS) {
    values[`party${n}Name`] = required(form[`party${n}Name`], "Name");
    values[`party${n}Title`] = { text: cleanText(form[`party${n}Title`]), kind: "value" };
    values[`party${n}Company`] = required(form[`party${n}Company`], "Company");
    values[`party${n}Address`] = required(form[`party${n}Address`], "Notice address");
  }
  return values;
}

const INLINE = new RegExp(
  [
    "\\uE000(?<key>\\w+)\\uE001",
    "\\*\\*(?<bold>.+?)\\*\\*",
    "\\[(?<link>[^\\]]+)\\]\\((?<href>[^)]+)\\)",
    '<span class="coverpage_link">(?<term>[^<]*)</span>',
    "<label>(?<hint>[^<]*)</label>",
  ].join("|"),
  "g",
);

function parseInline(text: string, values: Values): Run[] {
  const runs: Run[] = [];
  let end = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > end) runs.push({ text: text.slice(end, match.index) });
    end = match.index + match[0].length;

    const { key, bold, link, href, term, hint } = match.groups!;
    const value = values[key as FieldKey];
    if (value) runs.push(value);
    else if (bold) runs.push({ text: bold, kind: "bold" });
    else if (link) runs.push({ text: link, href });
    else if (term) runs.push({ text: term, kind: "term" });
    else if (hint) runs.push({ text: hint, kind: "hint" });
  }
  if (end < text.length) runs.push({ text: text.slice(end) });
  return runs;
}

/** Parse the small subset of Markdown the Mutual NDA templates use. */
function parseBlocks(markdown: string, values: Values): Block[] {
  const blocks: Block[] = [];
  const inline = (text: string) => parseInline(text, values);

  for (const line of markdown.split("\n").map((l) => l.trim())) {
    let match;
    if (!line || /^\|[\s:|-]+\|$/.test(line)) {
      continue; // blank line or table divider
    } else if ((match = line.match(/^(#+)\s+(.*)$/))) {
      blocks.push({ type: "heading", level: match[1].length, runs: inline(match[2]) });
    } else if ((match = line.match(/^<label>(.*)<\/label>$/))) {
      blocks.push({ type: "hint", runs: inline(match[1]) });
    } else if ((match = line.match(/^- \[([ x])\]\s+(.*)$/))) {
      blocks.push({ type: "checkbox", checked: match[1] === "x", runs: inline(match[2]) });
    } else if ((match = line.match(/^(\d+)\.\s+(.*)$/))) {
      blocks.push({ type: "clause", number: match[1], runs: inline(match[2]) });
    } else if (line.startsWith("|")) {
      const row = line.slice(1, -1).split("|").map((cell) => inline(cell.trim()));
      const previous = blocks.at(-1);
      if (previous?.type === "table") previous.rows.push(row);
      else blocks.push({ type: "table", rows: [row] });
    } else {
      blocks.push({ type: "paragraph", runs: inline(line) });
    }
  }
  return blocks;
}

/** Tick the options the user chose; they appear in this order on the cover page. */
function selectOptions(blocks: Block[], form: NdaForm): Block[] {
  const expires = form.mndaTerm === "expires";
  const limited = form.confidentialityTerm === "years";
  const checked = [expires, !expires, limited, !limited];
  return blocks.map((block) =>
    block.type === "checkbox" ? { ...block, checked: checked.shift() ?? false } : block,
  );
}

export function buildDocument(templates: NdaTemplates, form: NdaForm): NdaDocument {
  const values = buildValues(form);
  const coverPage = parseBlocks(
    addTokens(templates.coverPage, templates.termsVersion),
    values,
  );
  coverPage.push({
    type: "hint",
    runs: [
      {
        text: `Changes made with Prelegal: the Cover Page was filled in and its reference to the Standard Terms updated to Version ${templates.termsVersion}. The Standard Terms are unmodified.`,
      },
    ],
  });
  return {
    coverPage: selectOptions(coverPage, form),
    standardTerms: parseBlocks(templates.standardTerms, values),
  };
}

export function documentFilename(form: NdaForm): string {
  const names = [form.party1Company, form.party2Company]
    .map((name) => cleanText(name).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, ""))
    .map((name) => name.slice(0, 40))
    .filter(Boolean);
  return `${["Mutual-NDA", ...names].join("_")}.pdf`;
}
