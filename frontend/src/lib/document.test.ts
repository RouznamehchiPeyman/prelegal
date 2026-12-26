import { describe, expect, it } from "vitest";
import { formatDate } from "./answer";
import { buildDocument, documentFilename } from "./document";
import type { Values } from "./library";
import type { Block, Run } from "./markdown";
import { loadLibrary } from "./templates";
import { fillIn, NDA_VALUES } from "./test-values";

const library = loadLibrary();
const nda = library["mutual-nda"];

const build = (changes: Values = {}) => buildDocument(nda, { ...NDA_VALUES, ...changes });
const blockRuns = (block: Block): Run[] =>
  block.type === "table" ? block.rows.flat(2) : block.runs;
const textOf = (blocks: Block[]) =>
  blocks.map((block) => blockRuns(block).map((run) => run.text).join("")).join("\n");
const checkedOptions = (blocks: Block[]) =>
  blocks.flatMap((b) => (b.type === "checkbox" && b.checked ? [textOf([b])] : []));

describe("the Mutual NDA", () => {
  it("fills in every detail and leaves no template placeholders", () => {
    const text = textOf(build().coverPage);
    for (const expected of [
      "Evaluating whether to enter",
      "December 24, 2026",
      "Expires 1 year from Effective Date.",
      "Governing Law: Delaware",
      "Jurisdiction: New Castle, Delaware",
      "Ada Park",
      "Harbor & Pine LLC",
      "12 Quay Street\nPortland, ME 04101",
    ]) {
      expect(text).toContain(expected);
    }
    expect(text).not.toMatch(/[[\]\uE000\uE001<>]|\*\*/);
  });

  it("puts each party's details in its own column", () => {
    const table = build().coverPage.find((b) => b.type === "table")!;
    const rows = table.rows.map((row) => row.map((cell) => cell[0]?.text));
    expect(rows).toContainEqual(["Company", "Northwind Robotics, Inc.", "Harbor & Pine LLC"]);
    expect(rows).toContainEqual(["Signature", undefined, undefined]);
    expect(rows).toContainEqual(["Date", undefined, undefined]);
  });

  it("marks details that are still missing", () => {
    const empty = buildDocument(nda, {});
    const missing = empty.coverPage.flatMap(blockRuns).filter((run) => run.kind === "missing");
    expect(missing).toHaveLength(9);
  });

  it("ticks the chosen terms", () => {
    expect(checkedOptions(build({ mndaTerm: "3" }).coverPage)).toEqual([
      "Expires 3 years from Effective Date.",
      expect.stringMatching(/^1 year from Effective Date, but/),
    ]);
    expect(
      checkedOptions(
        build({ mndaTerm: "continues", confidentialityTerm: "perpetual" }).coverPage,
      ),
    ).toEqual([
      "Continues until terminated in accordance with the terms of the MNDA.",
      "In perpetuity.",
    ]);
  });

  it("cites the version of the standard terms it includes", () => {
    const { coverPage, standardTerms } = build();
    expect(textOf(coverPage)).toContain("Standard Terms Version 1.1");
    expect(textOf(coverPage)).not.toContain("1.0");
    expect(coverPage.flatMap(blockRuns).map((run) => run.href)).toContain(
      "https://commonpaper.com/standards/mutual-nda/1.1",
    );
    expect(textOf(standardTerms)).toContain("Version 1.1");
  });

  it("corrects “State of” for the District of Columbia on the cover page", () => {
    const dc = { governingLaw: "District of Columbia" };
    expect(textOf(build(dc).coverPage)).toContain("is replaced with “the laws of the”");
    expect(textOf(build({ ...dc, modifications: "No assignment." }).coverPage)).toContain(
      "No assignment.\n\nIn Section 9",
    );
    expect(textOf(build().coverPage)).toContain("None.");
  });

  it("shows typed markup and replacement patterns literally", () => {
    const typed = "**x** | [a](http://b) <label>$& [1 year(s)]";
    const runs = build({ purpose: typed, party1Company: typed }).coverPage.flatMap(blockRuns);
    expect(runs.filter((run) => run.text === typed)).toHaveLength(2);
  });

  it("credits Common Paper and says changes were made", () => {
    const text = textOf(build().coverPage);
    expect(text).toContain("CC BY 4.0");
    expect(text).toContain("Changes made with Prelegal");
  });

  it("fails if the template no longer has an expected blank", () => {
    const changed = { ...nda, coverPage: nda.coverPage!.replace("[Fill in state]", "") };
    expect(() => buildDocument(changed, NDA_VALUES)).toThrow("Fill in state");
  });
});

describe.each(Object.values(library))("the standard terms of the $name", (document) => {
  const { standardTerms } = buildDocument(document, {});

  it("keep their wording and leave no markup", () => {
    const words = (text: string) => text.replace(/\s+/g, " ").trim();
    const source = document.standardTerms
      .replace(/<(https:[^>]+)>/g, "$1")
      .replace(/<[^>]+>|\*\*|^# /gm, "")
      .replace(/^ *(\d+|[a-z]+)\. /gm, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    expect(words(textOf(standardTerms))).toBe(words(source));
    expect(textOf(standardTerms)).not.toMatch(/<|>|\*\*/);
  });

  it("highlight the terms that the cover page explains", () => {
    const terms = standardTerms.flatMap(blockRuns).filter((run) => run.term);
    const spans = document.standardTerms.match(/class="[a-z]+_link"/g) ?? [];
    expect(terms).toHaveLength(spans.length);
  });

  it("contain every clause they refer to", () => {
    const numbers = new Set<string>();
    let parent = "";
    for (const block of standardTerms) {
      if (block.type !== "clause") continue;
      if (block.depth < 2) parent = block.number.replace(/\.$/, "");
      numbers.add(block.depth === 2 ? `${parent}(${block.number[0]})` : parent);
      // Some clauses list their items inside a sentence instead: "(a) ...; (b) ...".
      for (const [item] of textOf([block]).matchAll(/\([a-z]\)/g)) numbers.add(parent + item);
    }
    const external = /SCCs|UK Addendum|Data Protection Act/;
    const cited = standardTerms
      .map((block) => textOf([block]))
      .filter((text) => !external.test(text))
      .flatMap((text) => [...text.matchAll(/Section (\d+(?:\.\d+)?(?:\([a-z]\))?)/g)])
      .map((match) => match[1]);
    expect(cited.filter((number) => !numbers.has(number))).toEqual([]);
  });
});

const generated = Object.values(library).filter((document) => !document.coverPage);

describe.each(generated)("the cover page of the $name", (document) => {
  it("shows every answer, and None for blank optional fields", () => {
    const all = fillIn(document, { optional: true });
    const text = textOf(buildDocument(document, all).coverPage);
    for (const value of Object.values(all)) {
      expect(text).toContain(value === "2026-12-24" ? "December 24, 2026" : value);
    }
    expect(text).not.toContain("None");
    expect(textOf(buildDocument(document, fillIn(document)).coverPage)).toContain("None");
  });

  it("marks what is still missing", () => {
    const kinds = (values: Values) =>
      buildDocument(document, values).coverPage.flatMap(blockRuns).map((run) => run.kind);
    expect(kinds({})).toContain("missing");
    expect(kinds(fillIn(document))).not.toContain("missing");
  });

  it("links to the standard terms and credits Common Paper", () => {
    const { coverPage } = buildDocument(document, {});
    const text = textOf(coverPage);
    expect(text).toContain("that the Standard Terms below refer to");
    expect(text).toContain(`Common Paper ${document.name}`);
    expect(text).toContain("CC BY 4.0. Changes made with Prelegal");
    expect(text).not.toContain("null");
  });
});

describe("formatDate", () => {
  it("does not shift the day with the time zone", () => {
    expect(formatDate("2027-01-01")).toBe("January 1, 2027");
    expect(formatDate("")).toBe("");
  });
});

describe("documentFilename", () => {
  it("uses safe versions of the company names", () => {
    expect(documentFilename(nda, NDA_VALUES)).toBe(
      "Mutual-Non-Disclosure-Agreement_Northwind-Robotics-Inc_Harbor-Pine-LLC.pdf",
    );
    expect(documentFilename(nda, { ...NDA_VALUES, party1Company: "../a/b" })).toContain("_a-b_");
  });
});
