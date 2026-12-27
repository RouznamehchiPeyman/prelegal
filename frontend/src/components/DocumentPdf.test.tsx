import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildDocument, DISCLAIMER } from "@/lib/document";
import type { DocumentType, Values } from "@/lib/library";
import { loadLibrary } from "@/lib/templates";
import { fillIn, NDA_VALUES } from "@/lib/test-values";
import { missingFields } from "@/lib/validate";
import { DocumentPdf, registerFonts } from "./DocumentPdf";

const library = loadLibrary();
const nda = library["mutual-nda"];

interface PdfPage {
  text: string;
  /** Height above the page's bottom edge of its lowest text, ignoring the page number. */
  lowest: number;
}

async function renderPages(values: Values, type = nda): Promise<string[]> {
  return (await renderPdf(values, type)).map((page) => page.text);
}

async function renderPdf(values: Values, type: DocumentType = nda): Promise<PdfPage[]> {
  const document = buildDocument(type, values);
  const data = new Uint8Array(await renderToBuffer(<DocumentPdf document={document} />));
  const pdf = await getDocument({ data, verbosity: 0 }).promise;
  const pages: PdfPage[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const texts = items.flatMap((item) => ("str" in item && item.str.trim() ? [item] : []));
    const body = texts.slice(0, texts.findLastIndex((item) => item.str.startsWith("Page")));
    pages.push({
      text: items.map((item) => ("str" in item ? item.str : "")).join(""),
      lowest: Math.min(...body.map((item) => item.transform[5])),
    });
  }
  return pages;
}

describe("DocumentPdf", () => {
  beforeAll(() => registerFonts(path.resolve("public/fonts")));

  it("fits a typical cover page on one page and numbers every page", async () => {
    const pages = await renderPages(NDA_VALUES);
    expect(pages).toHaveLength(3);
    expect(pages[0]).toContain("Northwind Robotics, Inc.");
    expect(pages[0]).toContain("Changes made with Prelegal");
    expect(pages[1]).toMatch(/^Standard Terms/);
    pages.forEach((text, i) => expect(text).toContain(`Page ${i + 1} of 3${DISCLAIMER}`));
  });

  it("keeps the longest allowed signature table whole", async () => {
    const values: Values = { ...NDA_VALUES };
    for (const n of [1, 2] as const) {
      values[`party${n}Name`] = "W".repeat(120);
      values[`party${n}Title`] = "W".repeat(120);
      values[`party${n}Company`] = "W".repeat(120);
      values[`party${n}Address`] = "W".repeat(300);
    }
    expect(missingFields(nda, values)).toEqual([]);

    const pages = await renderPages(values);
    const tablePage = pages.find((text) => text.includes("PARTY 1"))!;
    expect(tablePage).toContain("Notice Address");
    expect(tablePage.match(/W/g)).toHaveLength(2 * (3 * 120 + 300));
  });

  it("splits a signature table taller than a page without losing any of it", async () => {
    const wide = (length: number) => "WWWWWWWWW ".repeat(length / 10).trim();
    const values: Values = {
      ...NDA_VALUES,
      party1Name: wide(120),
      party1Title: wide(120),
      party1Company: wide(120),
      party1Address: wide(300),
    };
    expect(missingFields(nda, values)).toEqual([]);

    const pages = await renderPdf(values);
    const text = pages.map((page) => page.text).join("");
    expect(text.match(/W{9}/g)).toHaveLength(3 * 12 + 30);
    pages.forEach((page, i) => {
      expect(page.text).toContain(`Page ${i + 1} of ${pages.length}`);
      expect(page.lowest).toBeGreaterThan(50);
    });
  });

  it("moves a signature table that fits on a page to the next one whole", async () => {
    const pages = await renderPages({
      ...NDA_VALUES,
      modifications: "No assignment.\n".repeat(12),
    });
    const tablePage = pages.find((text) => text.includes("PARTY 1"))!;
    expect(pages.indexOf(tablePage)).toBe(1);
    for (const label of ["Signature", "Print Name", "Company", "Notice Address", "Date"]) {
      expect(tablePage).toContain(label);
    }
  });

  it.each(Object.values(library))("puts all of the $name on numbered pages", async (type) => {
    const values = fillIn(type, { optional: true });
    const pages = await renderPdf(values, type);
    const plain = (text: string) => text.replace(/\s/g, "");
    const text = plain(pages.map((page) => page.text).join(""));
    const { coverPage, standardTerms } = buildDocument(type, values);
    for (const block of [...coverPage, ...standardTerms]) {
      const runs = block.type === "table" ? block.rows.flat(2) : block.runs;
      for (const run of runs) expect(text).toContain(plain(run.text));
    }
    const titles = standardTerms.flatMap((block) =>
      block.type === "clause" &&
      block.depth < 2 &&
      block.runs.length === 1 &&
      block.runs[0].kind === "bold"
        ? [block.runs[0].text]
        : [],
    );
    pages.forEach((page, i) => {
      expect(page.text).toContain(`Page ${i + 1} of ${pages.length}`);
      expect(page.lowest).toBeGreaterThan(50);
      for (const title of titles) expect(page.text).not.toContain(`${title}Page ${i + 1} of`);
    });
  });

  it("fits the longest allowed answers", async () => {
    const pilot = library["pilot-agreement"];
    // A wide letter that the templates never use.
    const long = "Щ\n".repeat(19) + "Щ".repeat(1000 - 38);
    const values = { ...fillIn(pilot), productDescription: long, fees: long };
    expect(missingFields(pilot, values)).toEqual([]);
    const pages = await renderPdf(values, pilot);
    const letters = pages.map((page) => page.text).join("").match(/Щ/g)!;
    expect(letters).toHaveLength(2 * long.replaceAll("\n", "").length);
    pages.forEach((page) => expect(page.lowest).toBeGreaterThan(50));
  });
});
