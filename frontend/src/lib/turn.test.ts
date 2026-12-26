import { describe, expect, it } from "vitest";
import type { Values } from "./library";
import { loadLibrary } from "./templates";
import { fillIn, NDA_VALUES } from "./test-values";
import { applyTurn, describeTurn, type Draft, EMPTY_DRAFT, type Turn } from "./turn";

const library = loadLibrary();
type Updates = Record<string, string>;

const OPEN_ENDED: Values = {
  ...NDA_VALUES,
  mndaTerm: "continues",
  confidentialityTerm: "perpetual",
};

const turn = (updates: Updates, clear: string[] = [], document: string | null = null): Turn => ({
  document,
  updates: Object.entries(updates).map(([field, value]) => ({ field, value })),
  clear,
  reply: "OK",
});

/** Apply a turn to an NDA with these values. */
function apply(values: Values, answer: Turn) {
  const { draft, rejected } = applyTurn(library, { documentId: "mutual-nda", values }, answer);
  return { form: draft.values, rejected };
}

describe("applyTurn", () => {
  it("changes only the fields with a value", () => {
    const { form, rejected } = apply(
      NDA_VALUES,
      turn({ governingLaw: "Texas", mndaTerm: "3", party1Name: "" }),
    );
    expect(form).toEqual({ ...NDA_VALUES, governingLaw: "Texas", mndaTerm: "3" });
    expect(rejected).toEqual([]);
  });

  it("clears only the named fields", () => {
    const { form } = apply(NDA_VALUES, turn({}, ["party1Name", "purpose"]));
    expect(form).toEqual({ ...NDA_VALUES, party1Name: "", purpose: "" });
  });

  it.each<Updates>([
    { governingLaw: "DE" },
    { effectiveDate: "2026-02-30" },
    { mndaTerm: "100" },
    { confidentialityTerm: "0" },
    { party1Company: "株式会社" },
    { party2Name: "x".repeat(121) },
  ])("rejects %j but keeps the valid changes", (bad) => {
    const { form, rejected } = apply(NDA_VALUES, turn({ ...bad, party1Title: "CEO" }));
    expect(form).toEqual({ ...NDA_VALUES, party1Title: "CEO" });
    expect(rejected).toHaveLength(1);
  });

  it("keeps an open-ended term when a later answer is about something else", () => {
    const say = (form: Values, updates: Updates) => apply(form, turn(updates)).form;
    let form = say(NDA_VALUES, { mndaTerm: "3", confidentialityTerm: "3" });
    expect(form).toEqual({ ...NDA_VALUES, mndaTerm: "3", confidentialityTerm: "3" });
    form = say(form, { mndaTerm: "continues", confidentialityTerm: "perpetual" });
    form = say(form, { party2Company: "Harbor" });
    // Nothing is left of the 3 years, so it can't come back.
    expect(form).toEqual({ ...OPEN_ENDED, party2Company: "Harbor" });
  });

  it("switches from an open-ended term to a number of years", () => {
    const { form, rejected } = apply(OPEN_ENDED, turn({ mndaTerm: "2", confidentialityTerm: "5" }));
    expect(form).toEqual({ ...NDA_VALUES, mndaTerm: "2", confidentialityTerm: "5" });
    expect(rejected).toEqual([]);
  });

  it.each([0, 100])("keeps open-ended terms when a limit of %j years is rejected", (years) => {
    const { form, rejected } = apply(
      OPEN_ENDED,
      turn({ mndaTerm: String(years), confidentialityTerm: String(years) }),
    );
    expect(form).toEqual(OPEN_ENDED);
    expect(rejected).toHaveLength(2);
  });

  it("keeps the old value when its replacement is rejected", () => {
    const { form } = apply(
      NDA_VALUES,
      turn({ governingLaw: "England" }, ["governingLaw"]),
    );
    expect(form.governingLaw).toBe("Delaware");
  });

  it("replaces special hyphens and spaces the AI may write", () => {
    const { form, rejected } = apply(
      NDA_VALUES,
      turn({ purpose: "A long\u2011term, co\u2010owned\u202Fproject" }),
    );
    expect(rejected).toEqual([]);
    expect(form.purpose).toBe("A long-term, co-owned project");
  });

  it("keeps line breaks only in fields that can have them", () => {
    const { form } = apply(
      NDA_VALUES,
      turn({ party1Name: "Ada\nPark", party1Address: "1 Main St\nDover" }),
    );
    expect(form.party1Name).toBe("Ada Park");
    expect(form.party1Address).toBe("1 Main St\nDover");
  });
});

describe("choosing a document", () => {
  const nda: Draft = { documentId: "mutual-nda", values: NDA_VALUES };
  const pilotValues = fillIn(library["pilot-agreement"]);

  it("fills in the document chosen in the same answer", () => {
    const answer = turn({ customerCompany: "Harbor" }, [], "pilot-agreement");
    expect(applyTurn(library, EMPTY_DRAFT, answer).draft).toEqual({
      documentId: "pilot-agreement",
      values: { customerCompany: "Harbor" },
    });
  });

  it("changes nothing until a document is chosen", () => {
    const result = applyTurn(library, EMPTY_DRAFT, turn({ customerCompany: "Harbor" }));
    expect(result).toEqual({ draft: EMPTY_DRAFT, rejected: [], misplaced: [] });
  });

  it("keeps details that both documents have", () => {
    const pilot: Draft = { documentId: "pilot-agreement", values: pilotValues };
    const { draft } = applyTurn(library, pilot, turn({}, [], "cloud-service-agreement"));
    expect(draft.documentId).toBe("cloud-service-agreement");
    expect(draft.values.customerCompany).toBe(pilotValues.customerCompany);
  });

  it("drops a carried-over value that the new document doesn't allow", () => {
    const pilot: Draft = {
      documentId: "pilot-agreement",
      values: { governingLaw: "England", effectiveDate: "2026-12-24" },
    };
    const { draft } = applyTurn(library, pilot, turn({}, [], "mutual-nda"));
    expect(draft.values).toEqual({ effectiveDate: "2026-12-24" });
  });

  it("reports a value for a field the document doesn't have", () => {
    const { draft, misplaced } = applyTurn(library, nda, turn({ pilotPeriod: "60 days" }));
    expect(draft).toEqual(nda);
    expect(misplaced).toEqual(["Pilot Period isn't part of this document."]);
  });
});

describe("describeTurn", () => {
  const describeAnswer = (draft: Draft, reply: string, updates: Updates = {}) =>
    describeTurn(library, reply, applyTurn(library, draft, turn(updates)));
  const complete: Draft = { documentId: "mutual-nda", values: NDA_VALUES };
  const incomplete: Draft = {
    documentId: "mutual-nda",
    values: { ...NDA_VALUES, party2Name: "" },
  };

  it("adds a question if the AI didn't ask for what is missing", () => {
    expect(describeAnswer(incomplete, "Saved.")).toBe(
      "Saved.\n\nWhat should I put for “Party 2 Signer”?",
    );
    expect(describeAnswer(EMPTY_DRAFT, "Hello.")).toBe("Hello.\n\nWhich document do you need?");
  });

  it.each(["Who signs?", "誰が署名しますか？", "چه کسی امضا می‌کند؟"])(
    "adds nothing if the AI asked %j",
    (reply) => expect(describeAnswer(incomplete, reply)).toBe(reply),
  );

  it("adds nothing once the document is complete", () => {
    expect(describeAnswer(complete, "Ready to download.")).toBe("Ready to download.");
    expect(describeAnswer(incomplete, "All done.", { party2Name: "Sam" })).toBe("All done.");
  });

  it("reports a rejected value and asks for another, even in a complete document", () => {
    expect(describeAnswer(complete, "Saved. Anything else?", { governingLaw: "England" })).toBe(
      "Saved. Anything else?\n\n" +
        "Not applied. Governing Law: Choose a US state or the District of Columbia.\n\n" +
        "What should I use instead?",
    );
  });
});
