/** Builds a cover page for the documents whose template doesn't have one. */
import { answer, formatDate } from "./answer";
import type { DocumentType, Field, Values } from "./library";
import type { Block, Run } from "./markdown";
import { cleanText, isRequired } from "./validate";

const PARTY_DETAILS = ["Company", "Name", "Title", "Address"];

function showAnswer(field: Field, value: string, required: boolean): Run {
  const text = field.kind === "date" ? formatDate(value) : value;
  return text || required ? answer(text, field.label) : { text: "None" };
}

const capitalize = (role: string) => role[0].toUpperCase() + role.slice(1);

function answersTable({ parties, fields }: DocumentType, values: Values): Block {
  const row = (label: string, id: string) => [
    [{ text: label }],
    [showAnswer(fields[id], values[id], isRequired(fields[id], values))],
  ];
  const partyFields = parties.flatMap((role) => PARTY_DETAILS.map((detail) => role + detail));
  const terms = Object.keys(fields).filter((id) => !partyFields.includes(id));
  return {
    type: "table",
    answers: true,
    rows: [
      [[{ text: "Term" }], [{ text: "Details" }]],
      ...parties.map((role) => row(capitalize(role), `${role}Company`)),
      ...terms.map((id) => row(fields[id].label, id)),
    ],
  };
}

function signatureTable({ parties, fields }: DocumentType, values: Values): Block {
  const row = (label: string, show: (role: string) => Run[]) => [
    [{ text: label }],
    ...parties.map(show),
  ];
  const detail = (name: string) => (role: string) => [
    answer(values[role + name], fields[role + name].label),
  ];
  return {
    type: "table",
    rows: [
      [[], ...parties.map((role) => [{ text: role.toUpperCase() }])],
      row("Signature", () => []),
      row("Print Name", detail("Name")),
      row("Title", (role) => [{ text: cleanText(values[`${role}Title`]), kind: "value" }]),
      row("Company", detail("Company")),
      row("Notice Address", detail("Address")),
      row("Date", () => []),
    ],
  };
}

export function buildCoverPage(document: DocumentType, values: Values): Block[] {
  const { name, version, sourceUrl } = document;
  return [
    { type: "heading", level: 1, runs: [{ text: `${name} Cover Page` }] },
    {
      type: "paragraph",
      runs: [
        {
          text: "This Cover Page includes the Key Terms, Order Form and other details that the Standard Terms below refer to. Together they form the agreement between the parties.",
        },
      ],
    },
    answersTable(document, values),
    signatureTable(document, values),
    {
      type: "hint",
      runs: [
        { text: "The Standard Terms are the " },
        { text: `Common Paper ${name}${version ? ` (Version ${version})` : ""}`, href: sourceUrl },
        { text: ", free to use under " },
        { text: "CC BY 4.0", href: "https://creativecommons.org/licenses/by/4.0/" },
        { text: ". Changes made with Prelegal: this Cover Page was added. The Standard Terms are unmodified." },
      ],
    },
  ];
}
