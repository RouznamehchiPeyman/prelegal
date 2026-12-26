import { describe, expect, it } from "vitest";
import { applyTurn, describeTurn, type NdaTurn } from "./nda-chat";
import { COMPLETE_FORM } from "./test-form";

const turn = (updates: NdaTurn["updates"], clear: NdaTurn["clear"] = []): NdaTurn => ({
  reply: "OK",
  updates,
  clear,
});

describe("applyTurn", () => {
  it("changes only the fields with a value", () => {
    const { form, rejected } = applyTurn(
      COMPLETE_FORM,
      turn({ governingLaw: "Texas", mndaTermYears: 3, purpose: null, party1Name: "" }),
    );
    expect(form).toEqual({ ...COMPLETE_FORM, governingLaw: "Texas", mndaTermYears: "3" });
    expect(rejected).toEqual([]);
  });

  it("clears only the named fields", () => {
    const { form } = applyTurn(COMPLETE_FORM, turn({}, ["party1Name", "purpose"]));
    expect(form).toEqual({ ...COMPLETE_FORM, party1Name: "", purpose: "" });
  });

  it("switches a term", () => {
    const { form } = applyTurn(
      COMPLETE_FORM,
      turn({ mndaTerm: "continues", confidentialityTerm: "perpetual" }),
    );
    expect(form.mndaTerm).toBe("continues");
    expect(form.confidentialityTerm).toBe("perpetual");
  });

  it.each([
    { governingLaw: "DE" },
    { effectiveDate: "2026-02-30" },
    { mndaTermYears: 100 },
    { confidentialityYears: 0 },
    { party1Company: "株式会社" },
    { party2Name: "x".repeat(121) },
  ])("rejects %j but keeps the valid changes", (bad) => {
    const { form, rejected } = applyTurn(COMPLETE_FORM, turn({ ...bad, party1Title: "CEO" }));
    expect(form).toEqual({ ...COMPLETE_FORM, party1Title: "CEO" });
    expect(rejected).toHaveLength(1);
  });

  it("rejects bad years even when the term is open-ended", () => {
    const { form, rejected } = applyTurn(
      COMPLETE_FORM,
      turn({ mndaTerm: "continues", mndaTermYears: 100 }),
    );
    expect(form.mndaTermYears).toBe("1");
    expect(rejected).toHaveLength(1);
  });

  it("keeps line breaks only in fields that can have them", () => {
    const { form } = applyTurn(
      COMPLETE_FORM,
      turn({ party1Name: "Ada\nPark", party1Address: "1 Main St\nDover" }),
    );
    expect(form.party1Name).toBe("Ada Park");
    expect(form.party1Address).toBe("1 Main St\nDover");
  });
});

it("describeTurn adds rejected values to the reply", () => {
  expect(describeTurn("Saved.", ["Governing law: Choose a US state."])).toBe(
    "Saved.\n\nNot applied. Governing law: Choose a US state.",
  );
});
