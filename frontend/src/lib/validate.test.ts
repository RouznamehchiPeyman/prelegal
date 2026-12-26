import { readFileSync } from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";
import { describe, expect, it } from "vitest";
import type { DocumentType, Values } from "./library";
import { loadLibrary } from "./templates";
import { fillIn, NDA_VALUES } from "./test-values";
import { GOVERNING_LAWS, documentValues, missingFields, validateValue } from "./validate";

const library = loadLibrary();
const nda = library["mutual-nda"];

/** The fields that are missing or have a value that isn't allowed. */
function problems(document: DocumentType, values: Values): string[] {
  const { fields } = document;
  const invalid = Object.keys(values).filter((id) => validateValue(fields[id], values[id]));
  return [...new Set([...invalid, ...missingFields(document, values)])].sort();
}
const incomplete = (values: Values) => problems(nda, values);

describe("a document's values", () => {
  it("accepts a complete values without the optional fields", () => {
    expect(incomplete(NDA_VALUES)).toEqual([]);
  });

  it("reports every missing required field", () => {
    expect(incomplete({})).toEqual([
      "effectiveDate", "governingLaw", "jurisdiction",
      "party1Address", "party1Company", "party1Name",
      "party2Address", "party2Company", "party2Name",
    ]);
  });

  it("treats blank space as missing", () => {
    expect(incomplete({ ...NDA_VALUES, party1Name: "  \n" })).toEqual(["party1Name"]);
  });

  it.each(["", "0", "1.5", "-1", "100", "two", "３"])("rejects a term of %j years", (years) => {
    const values = { ...NDA_VALUES, mndaTerm: years, confidentialityTerm: years };
    expect(incomplete(values)).toEqual(["confidentialityTerm", "mndaTerm"]);
  });

  it("accepts open-ended terms, each with its own word", () => {
    const terms = { mndaTerm: "continues", confidentialityTerm: "perpetual" };
    expect(incomplete({ ...NDA_VALUES, ...terms })).toEqual([]);
    const swapped = { mndaTerm: "perpetual", confidentialityTerm: "continues" };
    expect(incomplete({ ...NDA_VALUES, ...swapped })).toHaveLength(2);
  });

  it.each(["202026-01-01", "0026-01-01", "1999-12-31", "2100-01-01", "2026-02-30", "2026-13-01"])(
    "rejects %j as the effective date",
    (effectiveDate) => {
      expect(incomplete({ ...NDA_VALUES, effectiveDate })).toEqual(["effectiveDate"]);
    },
  );

  it.each(["2000-01-01", "2028-02-29", "2099-12-31"])(
    "accepts %j as the effective date",
    (effectiveDate) => {
      expect(incomplete({ ...NDA_VALUES, effectiveDate })).toEqual([]);
    },
  );

  it("limits party details so each signature table row fits on a page", () => {
    const values = {
      ...NDA_VALUES,
      party1Title: "x".repeat(121),
      party1Address: "x".repeat(301),
      party2Address: "x\n".repeat(9),
    };
    expect(incomplete(values)).toEqual([
      "party1Address", "party1Title", "party2Address",
    ]);
  });

  it.each(["DE", "delaware", "Washington, D.C.", "England"])(
    "rejects %j as the governing law",
    (governingLaw) => {
      expect(incomplete({ ...NDA_VALUES, governingLaw })).toEqual(["governingLaw"]);
    },
  );

  it("limits the length of free text", () => {
    const long = "x".repeat(2001);
    const values = { ...NDA_VALUES, purpose: long, jurisdiction: long, modifications: long };
    expect(incomplete(values)).toEqual([
      "jurisdiction", "modifications", "purpose",
    ]);
  });

  it.each(Object.values(library))("needs only the required fields of the $name", (document) => {
    expect(problems(document, fillIn(document))).toEqual([]);
    expect(problems(document, {}).length).toBeGreaterThan(5);
  });

  it("accepts any place as the governing law outside the Mutual NDA", () => {
    const pilot = library["pilot-agreement"];
    const values = { ...fillIn(pilot), governingLaw: "England and Wales" };
    expect(problems(pilot, values)).toEqual([]);
  });

  it("limits answers so each row of a cover page fits on a page", () => {
    const pilot = library["pilot-agreement"];
    const values = {
      ...fillIn(pilot),
      pilotPeriod: "x".repeat(201),
      productDescription: "x\n".repeat(21),
      fees: "x".repeat(1001),
    };
    expect(problems(pilot, values)).toEqual([
      "fees", "pilotPeriod", "productDescription",
    ]);
  });

  it("needs a field once the one it goes with is filled", () => {
    const partnership = library["partnership-agreement"];
    const values = { ...fillIn(partnership), increasedClaims: "Data breaches" };
    expect(missingFields(partnership, values)).toEqual(["increasedCapAmount"]);
  });

  it("leaves out a value from another document that isn't allowed", () => {
    const values = { ...NDA_VALUES, governingLaw: "England" };
    expect(documentValues(nda, values).governingLaw).toBe("");
    expect(missingFields(nda, values)).toEqual(["governingLaw"]);
  });

  it("offers the 50 states and DC", () => {
    expect(new Set(GOVERNING_LAWS).size).toBe(51);
  });

  it("rejects characters the PDF font can't draw, and accepts only ones it can", () => {
    expect(incomplete({ ...NDA_VALUES, party1Company: "株式会社" })).toEqual(["party1Company"]);
    expect(incomplete({ ...NDA_VALUES, party1Company: "Żółć & Ødegård “Δοκιμή” Компания" })).toEqual([]);

    const undrawable: string[] = [];
    for (const file of ["Tinos-Regular.ttf", "Tinos-Bold.ttf"]) {
      const font = fontkit.create(readFileSync(path.resolve("public/fonts", file))) as fontkit.Font;
      for (let code = 0x20; code < 0x2fff; code++) {
        const char = String.fromCodePoint(code);
        if (!/\p{Assigned}/u.test(char) || /\s/.test(char)) continue;
        const accepted = !incomplete({ ...NDA_VALUES, party1Company: char }).length;
        if (accepted && !font.hasGlyphForCodePoint(code)) undrawable.push(code.toString(16));
      }
    }
    expect(undrawable).toEqual([]);
  });
});
