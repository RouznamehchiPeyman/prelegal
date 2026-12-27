/** Fills in the cover page that comes with the Mutual NDA. */
import { answer, formatDate } from "./answer";
import type { DocumentType, Values } from "./library";
import { type Block, parseBlocks, type Run, type Runs, token } from "./markdown";
import { cleanText, DISTRICT_OF_COLUMBIA } from "./validate";

const PARTIES = ["party1", "party2"];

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
  replace("Expires [1 year(s)]", `Expires ${token("mndaTerm")}`);
  replace("[1 year(s)]", token("confidentialityTerm"));
  replace("[Fill in state]", token("governingLaw"));
  replace(
    "[Fill in city or county and state, i.e. “courts located in New Castle, DE”]",
    token("jurisdiction"),
  );
  replace("List any modifications to the MNDA", token("modifications"));

  const partyRow = (field: "Name" | "Title" | "Company" | "Address") =>
    `| ${PARTIES.map((party) => token(party + field)).join(" | ")} |`;
  replace("| Print Name | | |", `| Print Name ${partyRow("Name")}`);
  replace("| Title | | |", `| Title ${partyRow("Title")}`);
  replace("| Company | | |", `| Company ${partyRow("Company")}`);
  replace("postal address</label> | | |", `postal address</label> ${partyRow("Address")}`);
  return text;
}

function formatModifications(values: Values): string {
  const modifications = [cleanText(values.modifications)];
  if (values.governingLaw === DISTRICT_OF_COLUMBIA) {
    // The standard terms say "the laws of the State of <Governing Law>".
    modifications.push(
      "In Section 9 of the Standard Terms, “the laws of the State of” is replaced with “the laws of the”.",
    );
  }
  return modifications.filter(Boolean).join("\n\n") || "None.";
}

function buildRuns(values: Values): Runs {
  const years = (term: string, openEnded: string): Run =>
    term === openEnded
      ? { text: "___ year(s)" }
      : { text: `${term} ${term === "1" ? "year" : "years"}`, kind: "value" };

  const runs: Runs = {
    purpose: answer(values.purpose, "Purpose"),
    effectiveDate: answer(formatDate(values.effectiveDate), "Effective date"),
    mndaTerm: years(values.mndaTerm, "continues"),
    confidentialityTerm: years(values.confidentialityTerm, "perpetual"),
    governingLaw: answer(values.governingLaw, "State"),
    jurisdiction: answer(values.jurisdiction, "City or county and state"),
    modifications: { text: formatModifications(values), kind: "value" },
  };
  for (const party of PARTIES) {
    runs[`${party}Name`] = answer(values[`${party}Name`], "Name");
    runs[`${party}Title`] = { text: cleanText(values[`${party}Title`]), kind: "value" };
    runs[`${party}Company`] = answer(values[`${party}Company`], "Company");
    runs[`${party}Address`] = answer(values[`${party}Address`], "Notice address");
  }
  return runs;
}

/** Tick the options the user chose; they appear in this order on the cover page. */
function selectOptions(blocks: Block[], values: Values): Block[] {
  const expires = values.mndaTerm !== "continues";
  const limited = values.confidentialityTerm !== "perpetual";
  const checked = [expires, !expires, limited, !limited];
  return blocks.map((block) =>
    block.type === "checkbox" ? { ...block, checked: checked.shift() ?? false } : block,
  );
}

export function buildNdaCoverPage(document: DocumentType, values: Values): Block[] {
  const version = document.version!;
  const blocks = parseBlocks(addTokens(document.coverPage!, version), buildRuns(values));
  const credit = `Changes made with Prelegal: the Cover Page was filled in and its reference to the Standard Terms updated to Version ${version}. The Standard Terms are unmodified.`;
  return [...selectOptions(blocks, values), { type: "hint", runs: [{ text: credit }] }];
}
