import { describe, expect, it } from "vitest";
import { type Block, buildDocument, documentFilename, formatDate, type Run } from "./document";
import { EMPTY_FORM, type NdaForm } from "./form";
import { loadNdaTemplates } from "./templates";
import { COMPLETE_FORM } from "./test-form";

const templates = loadNdaTemplates();

const build = (changes: Partial<NdaForm> = {}) =>
  buildDocument(templates, { ...COMPLETE_FORM, ...changes });
const blockRuns = (block: Block): Run[] =>
  block.type === "table" ? block.rows.flat(2) : block.runs;
const textOf = (blocks: Block[]) =>
  blocks.map((block) => blockRuns(block).map((run) => run.text).join("")).join("\n");
const checkedOptions = (blocks: Block[]) =>
  blocks.flatMap((b) => (b.type === "checkbox" && b.checked ? [textOf([b])] : []));

describe("buildDocument", () => {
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
    const nda = buildDocument(templates, EMPTY_FORM);
    const missing = nda.coverPage.flatMap(blockRuns).filter((run) => run.kind === "missing");
    expect(missing).toHaveLength(9);
  });

  it("ticks the chosen terms", () => {
    expect(checkedOptions(build({ mndaTermYears: "3" }).coverPage)).toEqual([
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

  it("keeps the wording of the standard terms", () => {
    const { standardTerms } = build();
    expect(standardTerms.filter((b) => b.type === "clause")).toHaveLength(11);
    const plain = (s: string) => s.replace(/\s+/g, " ").trim();
    const source = templates.standardTerms
      .replace(/<[^>]+>|\*\*|^# |^\d+\. /gm, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    expect(plain(textOf(standardTerms))).toBe(plain(source));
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
    const changed = { ...templates, coverPage: templates.coverPage.replace("[Fill in state]", "") };
    expect(() => buildDocument(changed, COMPLETE_FORM)).toThrow("Fill in state");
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
    expect(documentFilename(COMPLETE_FORM)).toBe(
      "Mutual-NDA_Northwind-Robotics-Inc_Harbor-Pine-LLC.pdf",
    );
    expect(documentFilename({ ...COMPLETE_FORM, party1Company: "../a/b" })).toContain("_a-b_");
  });
});
