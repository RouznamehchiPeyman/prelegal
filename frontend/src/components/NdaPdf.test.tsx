import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildDocument } from "@/lib/document";
import { type NdaForm, validateForm } from "@/lib/form";
import { loadNdaTemplates } from "@/lib/templates";
import { COMPLETE_FORM } from "@/lib/test-form";
import { NdaPdf, registerFonts } from "./NdaPdf";

interface PdfPage {
  text: string;
  /** Height above the page's bottom edge of its lowest text, ignoring the page number. */
  lowest: number;
}

async function renderPages(form: NdaForm): Promise<string[]> {
  return (await renderPdf(form)).map((page) => page.text);
}

async function renderPdf(form: NdaForm): Promise<PdfPage[]> {
  const nda = buildDocument(loadNdaTemplates(), form);
  const data = new Uint8Array(await renderToBuffer(<NdaPdf nda={nda} />));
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

describe("NdaPdf", () => {
  beforeAll(() => registerFonts(path.resolve("public/fonts")));

  it("fits a typical cover page on one page and numbers every page", async () => {
    const pages = await renderPages(COMPLETE_FORM);
    expect(pages).toHaveLength(3);
    expect(pages[0]).toContain("Northwind Robotics, Inc.");
    expect(pages[0]).toContain("Changes made with Prelegal");
    expect(pages[1]).toMatch(/^Standard Terms/);
    pages.forEach((text, i) => expect(text).toContain(`Page ${i + 1} of 3`));
  });

  it("keeps the longest allowed signature table whole", async () => {
    const form: NdaForm = { ...COMPLETE_FORM };
    for (const n of [1, 2] as const) {
      form[`party${n}Name`] = "W".repeat(120);
      form[`party${n}Title`] = "W".repeat(120);
      form[`party${n}Company`] = "W".repeat(120);
      form[`party${n}Address`] = "W".repeat(300);
    }
    expect(validateForm(form)).toEqual({});

    const pages = await renderPages(form);
    const tablePage = pages.find((text) => text.includes("PARTY 1"))!;
    expect(tablePage).toContain("Notice Address");
    expect(tablePage.match(/W/g)).toHaveLength(2 * (3 * 120 + 300));
  });

  it("splits a signature table taller than a page without losing any of it", async () => {
    const wide = (length: number) => "WWWWWWWWW ".repeat(length / 10).trim();
    const form: NdaForm = {
      ...COMPLETE_FORM,
      party1Name: wide(120),
      party1Title: wide(120),
      party1Company: wide(120),
      party1Address: wide(300),
    };
    expect(validateForm(form)).toEqual({});

    const pages = await renderPdf(form);
    const text = pages.map((page) => page.text).join("");
    expect(text.match(/W{9}/g)).toHaveLength(3 * 12 + 30);
    pages.forEach((page, i) => {
      expect(page.text).toContain(`Page ${i + 1} of ${pages.length}`);
      expect(page.lowest).toBeGreaterThan(50);
    });
  });

  it("moves a signature table that fits on a page to the next one whole", async () => {
    const pages = await renderPages({
      ...COMPLETE_FORM,
      modifications: "No assignment.\n".repeat(12),
    });
    const tablePage = pages.find((text) => text.includes("PARTY 1"))!;
    expect(pages.indexOf(tablePage)).toBe(1);
    for (const label of ["Signature", "Print Name", "Company", "Notice Address", "Date"]) {
      expect(tablePage).toContain(label);
    }
  });
});
