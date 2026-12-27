/** Turns a document and the user's details into blocks for the preview and the PDF. */
import { buildCoverPage } from "./cover-page";
import type { DocumentType, Values } from "./library";
import { type Block, parseBlocks } from "./markdown";
import { buildNdaCoverPage } from "./nda-cover";
import { cleanText, documentValues } from "./validate";

export const DISCLAIMER =
  "Prelegal documents are drafts and are subject to legal review. Have a lawyer check them before you use or sign them.";

export interface LegalDocument {
  title: string;
  coverPage: Block[];
  standardTerms: Block[];
}

export function buildDocument(document: DocumentType, values: Values): LegalDocument {
  const build = document.coverPage ? buildNdaCoverPage : buildCoverPage;
  return {
    title: document.name,
    coverPage: build(document, documentValues(document, values)),
    standardTerms: parseBlocks(document.standardTerms),
  };
}

export function documentFilename({ name, parties }: DocumentType, values: Values): string {
  const slugs = [name, ...parties.map((role) => values[`${role}Company`] ?? "")]
    .map((text) => cleanText(text).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, ""))
    .map((slug) => slug.slice(0, 40))
    .filter(Boolean);
  return `${slugs.join("_")}.pdf`;
}
