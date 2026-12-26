import { describe, expect, it } from "vitest";
import { applyTurn, describeTurn, type NdaTurn } from "./nda-chat";
import type { NdaForm } from "./form";
import { COMPLETE_FORM } from "./test-form";

const OPEN_ENDED: NdaForm = {
  ...COMPLETE_FORM,
  mndaTerm: "continues",
  confidentialityTerm: "perpetual",
};

const turn = (updates: NdaTurn["updates"], clear: NdaTurn["clear"] = []): NdaTurn => ({
  reply: "OK",
  updates,
  clear,
});

describe("applyTurn", () => {
  it("changes only the fields with a value", () => {
    const { form, rejected } = applyTurn(
      COMPLETE_FORM,
      turn({ governingLaw: "Texas", mndaTerm: 3, purpose: null, party1Name: "" }),
    );
    expect(form).toEqual({ ...COMPLETE_FORM, governingLaw: "Texas", mndaTerm: "3" });
    expect(rejected).toEqual([]);
  });

  it("clears only the named fields", () => {
    const { form } = applyTurn(COMPLETE_FORM, turn({}, ["party1Name", "purpose"]));
    expect(form).toEqual({ ...COMPLETE_FORM, party1Name: "", purpose: "" });
  });

  it.each([
    { governingLaw: "DE" },
    { effectiveDate: "2026-02-30" },
    { mndaTerm: 100 },
    { confidentialityTerm: 0 },
    { party1Company: "株式会社" },
    { party2Name: "x".repeat(121) },
  ])("rejects %j but keeps the valid changes", (bad) => {
    const { form, rejected } = applyTurn(COMPLETE_FORM, turn({ ...bad, party1Title: "CEO" }));
    expect(form).toEqual({ ...COMPLETE_FORM, party1Title: "CEO" });
    expect(rejected).toHaveLength(1);
  });

  it("keeps an open-ended term when a later answer is about something else", () => {
    const say = (form: NdaForm, updates: NdaTurn["updates"]) => applyTurn(form, turn(updates)).form;
    let form = say(COMPLETE_FORM, { mndaTerm: 3, confidentialityTerm: 3 });
    expect(form).toEqual({ ...COMPLETE_FORM, mndaTerm: "3", confidentialityTerm: "3" });
    form = say(form, { mndaTerm: "continues", confidentialityTerm: "perpetual" });
    form = say(form, { party2Company: "Harbor" });
    // Nothing is left of the 3 years, so it can't come back.
    expect(form).toEqual({ ...OPEN_ENDED, party2Company: "Harbor" });
  });

  it("switches from an open-ended term to a number of years", () => {
    const { form, rejected } = applyTurn(OPEN_ENDED, turn({ mndaTerm: 2, confidentialityTerm: 5 }));
    expect(form).toEqual({ ...COMPLETE_FORM, mndaTerm: "2", confidentialityTerm: "5" });
    expect(rejected).toEqual([]);
  });

  it.each([0, 100])("keeps open-ended terms when a limit of %j years is rejected", (years) => {
    const { form, rejected } = applyTurn(
      OPEN_ENDED,
      turn({ mndaTerm: years, confidentialityTerm: years }),
    );
    expect(form).toEqual(OPEN_ENDED);
    expect(rejected).toHaveLength(2);
  });

  it("keeps the old value when its replacement is rejected", () => {
    const { form } = applyTurn(
      COMPLETE_FORM,
      turn({ governingLaw: "England" }, ["governingLaw"]),
    );
    expect(form.governingLaw).toBe("Delaware");
  });

  it("replaces special hyphens and spaces the AI may write", () => {
    const { form, rejected } = applyTurn(
      COMPLETE_FORM,
      turn({ purpose: "A long\u2011term, co\u2010owned\u202Fproject" }),
    );
    expect(rejected).toEqual([]);
    expect(form.purpose).toBe("A long-term, co-owned project");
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
