import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("fill in, preview and download a Mutual NDA", async ({ page }) => {
  await page.goto("/");
  const preview = page.getByRole("region", { name: "NDA preview" });
  const downloadButton = page.getByRole("button", { name: "Download PDF" });

  // An incomplete form explains what's missing instead of downloading.
  await expect(preview.getByText("[Effective date]")).toBeVisible();
  await downloadButton.click();
  await expect(page.getByText("Choose the date the NDA takes effect.")).toBeVisible();
  await expect(page.getByLabel("Effective date", { exact: true })).toBeFocused();

  await page.getByLabel("Effective date", { exact: true }).fill("2026-12-24");
  await page.getByLabel("Governing law").selectOption("Delaware");
  await page.getByLabel("Courts located in").fill("New Castle, Delaware");
  for (const [party, company] of [["Party 1", "Northwind"], ["Party 2", "Harbor"]]) {
    const section = page.getByRole("region", { name: party });
    await section.getByLabel("Company").fill(company);
    await section.getByLabel("Name of person signing").fill(`${company} Signer`);
    await section.getByLabel("Email or postal").fill(`legal@${company.toLowerCase()}.example`);
  }

  await expect(preview.getByText("December 24, 2026")).toBeVisible();
  await expect(preview.getByRole("cell", { name: "Harbor Signer" })).toBeVisible();
  await expect(page.getByText("Ready to download and sign")).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), downloadButton.click()]);
  expect(download.suggestedFilename()).toBe("Mutual-NDA_Northwind_Harbor.pdf");
  const pdf = readFileSync(await download.path());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
});

test("a number of years that is too large is reported, not shortened", async ({ page }) => {
  await page.goto("/");
  const years = page.getByLabel("How long information stays protected: number of years");
  await years.fill("");
  await years.pressSequentially("100");
  await expect(years).toHaveValue("100");
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByText("Enter a whole number of years from 1 to 99.")).toBeVisible();
});

test("details never reach the URL if the page's JavaScript doesn't load", async ({ page }) => {
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto("/");
  const company = page.getByRole("region", { name: "Party 1" }).getByLabel("Company");
  await company.fill("Northwind");
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  await company.press("Enter");

  // Even a submit that gets past the disabled button must not carry any details.
  await Promise.all([
    page.waitForEvent("framenavigated"),
    page.locator("form").evaluate((form: HTMLFormElement) => form.submit()),
  ]);
  expect(page.url()).not.toContain("Northwind");
  expect(page.url()).not.toContain("party1");
});
