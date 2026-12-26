/**
 * Parses the small subset of Markdown and HTML that the templates use.
 *
 * Values are inserted as marker tokens and resolved after the text is parsed,
 * so nothing a user types is ever treated as markup.
 */

export interface Run {
  text: string;
  /** `value` is a detail the user entered; `missing` is one still needed. */
  kind?: "bold" | "hint" | "value" | "missing";
  href?: string;
  /** A word that takes its meaning from the cover page. The terms say these are highlighted. */
  term?: boolean;
}

export type Block =
  | { type: "heading"; level: number; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "hint"; runs: Run[] }
  | { type: "checkbox"; checked: boolean; runs: Run[] }
  /** `depth` is 0 for a section, 1 for 1.1, 2 for a. and 3 for i. */
  | { type: "clause"; number: string; depth: number; runs: Run[] }
  /** `answers` is a list of labels and values; other tables have a column per party. */
  | { type: "table"; answers?: boolean; rows: Run[][][] };

export type Runs = Record<string, Run>;

export const token = (id: string) => `\uE000${id}\uE001`;

const INLINE = new RegExp(
  [
    "\\uE000(?<id>\\w+)\\uE001",
    "\\*\\*(?<bold>.+?)\\*\\*",
    "\\[(?<link>[^\\]]+)\\]\\((?<href>[^)]+)\\)",
    "<(?<url>https://[^>]+)>",
    "<label>(?<hint>[^<]*)</label>",
  ].join("|"),
  "g",
);

/** Make section titles bold, put markers around terms, and drop the tags for anchors. */
function simplifySpans(text: string): string {
  return text
    .replace(/<span class="[a-z]+_link"[^>]*>([^<]*)<\/span>/g, "\uE002$1\uE003")
    .replace(/<span class="header_\d"[^>]*>([^<]*)<\/span>/g, "**$1**")
    .replace(/<\/?span[^>]*>/g, "");
}

/** Split text into terms and the words between them. */
function parseTerms(text: string, kind?: Run["kind"]): Run[] {
  return text
    .split(/\uE002(.*?)\uE003/)
    .map((part, i): Run => ({ text: part, kind, term: i % 2 === 1 }))
    .filter((run) => run.text);
}

function parseInline(text: string, values: Runs): Run[] {
  const runs: Run[] = [];
  let end = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > end) runs.push(...parseTerms(text.slice(end, match.index)));
    end = match.index + match[0].length;

    const { id, bold, link, href, url, hint } = match.groups!;
    if (id) runs.push(values[id]);
    else if (bold) runs.push(...parseTerms(bold, "bold"));
    else if (link) runs.push({ text: link, href });
    else if (url) runs.push({ text: url, href: url });
    else runs.push({ text: hint, kind: "hint" });
  }
  if (end < text.length) runs.push(...parseTerms(text.slice(end)));
  return runs;
}

export function parseBlocks(markdown: string, values: Runs = {}): Block[] {
  const blocks: Block[] = [];
  const inline = (text: string) => parseInline(text, values);
  let section = "";

  for (const line of simplifySpans(markdown).split("\n").map((l) => l.trimEnd())) {
    let match;
    if (!line || /^\|[\s:|-]+\|$/.test(line)) {
      continue; // blank line or table divider
    } else if ((match = line.match(/^(#+)\s+(.*)$/))) {
      blocks.push({ type: "heading", level: match[1].length, runs: inline(match[2]) });
    } else if ((match = line.match(/^<label>(.*)<\/label>$/))) {
      blocks.push({ type: "hint", runs: inline(match[1]) });
    } else if ((match = line.match(/^- \[([ x])\]\s+(.*)$/))) {
      blocks.push({ type: "checkbox", checked: match[1] === "x", runs: inline(match[2]) });
    } else if ((match = line.match(/^( *)(\d+|[a-z]{1,4})\.\s+(.*)$/))) {
      const depth = match[1].length / 4;
      if (depth === 0) section = match[2];
      // The terms refer to their own clauses in full, such as "Section 5.2(a)".
      const number = depth === 1 ? `${section}.${match[2]}` : `${match[2]}.`;
      blocks.push({ type: "clause", number, depth, runs: inline(match[3]) });
    } else if (line.startsWith("|")) {
      const row = line.slice(1, -1).split("|").map((cell) => inline(cell.trim()));
      const previous = blocks.at(-1);
      if (previous?.type === "table") previous.rows.push(row);
      else blocks.push({ type: "table", rows: [row] });
    } else {
      blocks.push({ type: "paragraph", runs: inline(line.trim()) });
    }
  }
  return blocks;
}
