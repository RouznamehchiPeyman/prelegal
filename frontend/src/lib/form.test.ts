import { readFileSync } from "node:fs";
import path from "node:path";
import * as fontkit from "fontkit";
import { describe, expect, it } from "vitest";
import { EMPTY_FORM, GOVERNING_LAWS, validateForm } from "./form";
import { COMPLETE_FORM } from "./test-form";

describe("validateForm", () => {
  it("accepts a complete form without the optional fields", () => {
    expect(validateForm(COMPLETE_FORM)).toEqual({});
  });

  it("reports every missing required field", () => {
    expect(Object.keys(validateForm(EMPTY_FORM)).sort()).toEqual([
      "effectiveDate", "governingLaw", "jurisdiction",
      "party1Address", "party1Company", "party1Name",
      "party2Address", "party2Company", "party2Name",
    ]);
  });

  it("treats blank space as missing", () => {
    expect(validateForm({ ...COMPLETE_FORM, party1Name: "  \n" })).toHaveProperty("party1Name");
  });

  it.each(["", "0", "1.5", "-1", "100", "two"])("rejects %j years", (years) => {
    expect(validateForm({ ...COMPLETE_FORM, mndaTermYears: years })).toHaveProperty(
      "mndaTermYears",
    );
  });

  it.each(["202026-01-01", "0026-01-01", "1999-12-31", "2100-01-01", "2026-02-30", "2026-13-01"])(
    "rejects %j as the effective date",
    (effectiveDate) => {
      expect(validateForm({ ...COMPLETE_FORM, effectiveDate })).toHaveProperty("effectiveDate");
    },
  );

  it.each(["2000-01-01", "2028-02-29", "2099-12-31"])(
    "accepts %j as the effective date",
    (effectiveDate) => {
      expect(validateForm({ ...COMPLETE_FORM, effectiveDate })).toEqual({});
    },
  );

  it("ignores unsupported characters in a number of years that isn't used", () => {
    const years = { mndaTermYears: "３", confidentialityYears: "３" };
    expect(Object.keys(validateForm({ ...COMPLETE_FORM, ...years })).sort()).toEqual([
      "confidentialityYears", "mndaTermYears",
    ]);
    expect(
      validateForm({
        ...COMPLETE_FORM,
        ...years,
        mndaTerm: "continues",
        confidentialityTerm: "perpetual",
      }),
    ).toEqual({});
  });

  it("ignores the number of years when the term is open-ended", () => {
    const form = {
      ...COMPLETE_FORM,
      mndaTerm: "continues" as const,
      mndaTermYears: "",
      confidentialityTerm: "perpetual" as const,
      confidentialityYears: "",
    };
    expect(validateForm(form)).toEqual({});
  });

  it("limits party details so each signature table row fits on a page", () => {
    const form = {
      ...COMPLETE_FORM,
      party1Title: "x".repeat(121),
      party1Address: "x".repeat(301),
      party2Address: "x\n".repeat(9),
    };
    expect(Object.keys(validateForm(form)).sort()).toEqual([
      "party1Address", "party1Title", "party2Address",
    ]);
  });

  it.each(["DE", "delaware", "Washington, D.C.", "England"])(
    "rejects %j as the governing law",
    (governingLaw) => {
      expect(validateForm({ ...COMPLETE_FORM, governingLaw })).toHaveProperty("governingLaw");
    },
  );

  it("limits the length of free text", () => {
    const long = "x".repeat(2001);
    const form = { ...COMPLETE_FORM, purpose: long, jurisdiction: long, modifications: long };
    expect(Object.keys(validateForm(form)).sort()).toEqual([
      "jurisdiction", "modifications", "purpose",
    ]);
  });

  it("offers the 50 states and DC", () => {
    expect(new Set(GOVERNING_LAWS).size).toBe(51);
  });

  it("rejects characters the PDF font can't draw, and accepts only ones it can", () => {
    expect(validateForm({ ...COMPLETE_FORM, party1Company: "株式会社" })).toHaveProperty(
      "party1Company",
    );
    expect(validateForm({ ...COMPLETE_FORM, party1Company: "Żółć & Ødegård “Δοκιμή” Компания" })).toEqual({});

    const undrawable: string[] = [];
    for (const file of ["Tinos-Regular.ttf", "Tinos-Bold.ttf"]) {
      const font = fontkit.create(readFileSync(path.resolve("public/fonts", file))) as fontkit.Font;
      for (let code = 0x20; code < 0x2fff; code++) {
        const char = String.fromCodePoint(code);
        if (!/\p{Assigned}/u.test(char) || /\s/.test(char)) continue;
        const accepted = !validateForm({ ...COMPLETE_FORM, party1Company: char }).party1Company;
        if (accepted && !font.hasGlyphForCodePoint(code)) undrawable.push(code.toString(16));
      }
    }
    expect(undrawable).toEqual([]);
  });
});
