import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it } from "vitest";
import { buildDocument } from "@/lib/document";
import { type NdaForm, validateForm } from "@/lib/form";
import { loadNdaTemplates } from "@/lib/templates";
import { COMPLETE_FORM } from "@/lib/test-form";
import { NdaPdf, registerFonts } from "./NdaPdf";

/** Render the NDA and return the text of each page. */
async function renderPages(form: NdaForm): Promise<string[]> {
  const nda = buildDocument(loadNdaTemplates(), form);
  const data = new Uint8Array(await renderToBuffer(<NdaPdf nda={nda} />));
  const pdf = await getDocument({ data, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    pages.push(items.map((item) => ("str" in item ? item.str : "")).join(""));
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
});
