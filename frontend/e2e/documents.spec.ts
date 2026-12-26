import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

const NDA = "mutual-nda";
const DETAILS = {
  effectiveDate: "2026-12-24",
  governingLaw: "Delaware",
  jurisdiction: "New Castle, Delaware",
  party1Company: "Northwind",
  party1Name: "Ada Park",
  party1Address: "legal@northwind.example",
  party2Company: "Harbor",
  party2Name: "Harbor Signer",
  party2Address: "legal@harbor.example",
};

interface FakeTurn {
  document?: string;
  updates?: Record<string, string>;
  clear?: string[];
  reply?: string;
}

interface ChatRequest {
  document: string | null;
  fields: Record<string, string>;
  messages: { content: string }[];
}

/** Answer each chat request with the next fake turn, and return the requests made. */
async function fakeAi(page: Page, ...turns: FakeTurn[]) {
  const requests: ChatRequest[] = [];
  await page.route("**/api/chat", (route) => {
    requests.push(route.request().postDataJSON());
    const { document = null, updates = {}, clear = [], reply = "OK" } = turns.shift() ?? {};
    const list = Object.entries(updates).map(([field, value]) => ({ field, value }));
    return route.fulfill({ json: { document, updates: list, clear, reply } });
  });
  return requests;
}

async function say(page: Page, text: string) {
  await page.getByLabel("Your message").fill(text);
  await page.getByLabel("Your message").press("Enter");
}

const preview = (page: Page) => page.getByRole("region", { name: "Document preview" });
const conversation = (page: Page) => page.getByRole("log", { name: "Conversation" });

test("chat to fill in, correct and download a Mutual NDA", async ({ page }) => {
  const requests = await fakeAi(
    page,
    { document: NDA, reply: "Is one year OK?", updates: DETAILS },
    { reply: "Changed to Texas.", updates: { governingLaw: "Texas" } },
  );
  await page.goto("/");
  const downloadButton = page.getByRole("button", { name: "Download PDF" });
  await expect(preview(page).getByText("Your document will appear here")).toBeVisible();
  await expect(page.getByText("No document chosen yet")).toBeVisible();
  await expect(downloadButton).toBeDisabled();

  await say(page, "Northwind and Harbor");
  await expect(conversation(page).getByText("Is one year OK?")).toBeVisible();
  await expect(preview(page).getByText("December 24, 2026")).toBeVisible();
  await expect(preview(page).getByRole("cell", { name: "Harbor Signer" })).toBeVisible();
  await expect(page.getByText("Ready to download and sign")).toBeVisible();

  await say(page, "Use Texas law");
  await expect(preview(page).getByText("Texas")).toBeVisible();
  expect(requests[1].fields.governingLaw).toBe("Delaware");
  expect(requests[1].messages.at(-1)?.content).toBe("Use Texas law");

  const [download] = await Promise.all([page.waitForEvent("download"), downloadButton.click()]);
  expect(download.suggestedFilename()).toBe("Mutual-Non-Disclosure-Agreement_Northwind_Harbor.pdf");
  const pdf = readFileSync(await download.path());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
});

test("switch to a document that needs a cover page, and download it", async ({ page }) => {
  const requests = await fakeAi(
    page,
    { document: "cloud-service-agreement", updates: { customerCompany: "Harbor" } },
    {
      document: "pilot-agreement",
      updates: {
        effectiveDate: "2026-12-24",
        productDescription: "A robot dashboard",
        pilotPeriod: "60 days",
        generalCapAmount: "$10,000",
        governingLaw: "England",
        chosenCourts: "London",
        providerCompany: "Northwind",
        providerName: "Ada Park",
        providerAddress: "legal@northwind.example",
        customerName: "Sam Osei",
        customerAddress: "legal@harbor.example",
      },
    },
  );
  await page.goto("/");
  await say(page, "Harbor will buy our software");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cloud Service Agreement");
  // A clause number stays on one line.
  const lines = await preview(page)
    .getByText("13.33", { exact: true })
    .evaluate((number) => {
      const range = document.createRange();
      range.selectNodeContents(number);
      return range.getClientRects().length;
    });
  expect(lines).toBe(1);
  await say(page, "Actually, start with a trial");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pilot Agreement");
  expect(requests.map((request) => request.document)).toEqual([null, "cloud-service-agreement"]);

  // The customer was given for the first document, and both documents have one.
  await expect(preview(page).getByRole("row", { name: "Customer Harbor" })).toBeVisible();
  await expect(preview(page).getByRole("row", { name: "Fees None" })).toBeVisible();
  await expect(page.getByText("Ready to download and sign")).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Pilot-Agreement_Northwind_Harbor.pdf");
});

test("a question is added if the AI doesn't ask for what is missing", async ({ page }) => {
  await fakeAi(
    page,
    { reply: "I can't create an employment contract." },
    { document: NDA, reply: "Saved." },
    { reply: "Who signs?" },
  );
  await page.goto("/");
  await say(page, "I need an employment contract");
  await expect(conversation(page).getByText("Which document do you need?")).toBeVisible();
  await say(page, "An NDA then");
  await expect(conversation(page).getByText("What should I put for “Effective Date”?")).toBeVisible();
  await say(page, "Not sure");
  await expect(conversation(page).getByText("Who signs?")).toBeVisible();
  await expect(conversation(page).getByText("What should I put")).toHaveCount(1);
});

test("a value that isn't allowed is reported and kept out of the document", async ({ page }) => {
  await fakeAi(page, { document: NDA, reply: "Saved.", updates: { governingLaw: "England" } });
  await page.goto("/");
  await say(page, "Use English law");
  await expect(conversation(page).getByText("Not applied. Governing law")).toBeVisible();
  await expect(conversation(page).getByText("What should I use instead?")).toBeVisible();
  await expect(preview(page).getByText("England")).toBeHidden();
});

test("a detail can be removed", async ({ page }) => {
  await fakeAi(page, { document: NDA, updates: DETAILS }, { clear: ["party1Name"] });
  await page.goto("/");
  await say(page, "Here are the details");
  await expect(preview(page).getByText("Ada Park")).toBeVisible();
  await say(page, "Remove the first signer");
  await expect(preview(page).getByText("Ada Park")).toBeHidden();
  await expect(page.getByText("1 detail left to complete")).toBeVisible();
});

test("a time limit that was removed doesn't come back", async ({ page }) => {
  const requests = await fakeAi(
    page,
    { document: NDA, updates: { confidentialityTerm: "3" } },
    { updates: { confidentialityTerm: "perpetual" } },
    { updates: { party2Company: "Harbor" } },
  );
  await page.goto("/");
  await say(page, "Protect it for 3 years");
  await expect(preview(page).getByText("3 years")).toBeVisible();
  await say(page, "Make that forever");
  await expect(preview(page).getByText("3 years")).toBeHidden();
  await say(page, "Party 2 is Harbor");
  await expect(preview(page).getByRole("cell", { name: "Harbor" })).toBeVisible();
  await expect(preview(page).getByText("3 years")).toBeHidden();
  expect(requests[2].fields.confidentialityTerm).toBe("perpetual");
  expect(Object.values(requests[2].fields)).not.toContain("3");
});

test("if the AI fails, the message is kept so it can be sent again", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({ status: 502, json: { detail: "The AI couldn't answer." } }),
  );
  await page.goto("/");
  await say(page, "Northwind and Harbor");
  await expect(page.getByText("The AI couldn't answer.")).toBeVisible();
  await expect(page.getByLabel("Your message")).toHaveValue("Northwind and Harbor");
  await expect(conversation(page).getByText("Northwind and Harbor")).toBeHidden();
});

for (const [result, status] of [["answers", 200], ["fails", 502]] as const) {
  test(`the cursor returns to the message box when the AI ${result}`, async ({ page }) => {
    await page.route("**/api/chat", (route) =>
      route.fulfill({
        status,
        json: { document: null, updates: [], clear: [], reply: "Finished?", detail: "Finished?" },
      }),
    );
    await page.goto("/");
    const box = page.getByLabel("Your message");
    await box.fill("Hello");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Finished?")).toBeVisible();
    await expect(box).toBeFocused();
  });
}

test("a message that is too long is reported, not shortened", async ({ page }) => {
  const requests = await fakeAi(page);
  await page.goto("/");
  const box = page.getByLabel("Your message");
  await box.focus();
  await page.keyboard.insertText("x".repeat(4005));
  expect(await box.inputValue()).toHaveLength(4005);
  await expect(page.getByText("5 characters too long")).toBeVisible();
  await box.press("Enter");
  expect(requests).toHaveLength(0);

  await box.press("Backspace");
  await expect(page.getByText("4 characters too long")).toBeVisible();
});

test("Enter that accepts a word in Safari's input method doesn't send", async ({ page }) => {
  const requests = await fakeAi(page);
  await page.goto("/");
  const box = page.getByLabel("Your message");
  await box.fill("にほん");
  // Safari reports this Enter after composition has ended, with key code 229.
  await box.dispatchEvent("keydown", { key: "Enter", keyCode: 229 });
  await expect(box).toHaveValue("にほん");

  await box.press("Enter");
  await expect(conversation(page).getByText("OK")).toBeVisible();
  expect(requests).toHaveLength(1);
});

test("a long conversation scrolls inside the chat, not the page", async ({ page }) => {
  await fakeAi(page, ...Array(5).fill({ reply: "word ".repeat(150) }));
  await page.goto("/");
  for (let i = 1; i <= 5; i++) {
    await say(page, `Message ${i}`);
    await expect(conversation(page).getByText("word word")).toHaveCount(i);
  }
  const { page: pageHeight, window: windowHeight } = await page.evaluate(() => ({
    page: document.documentElement.scrollHeight,
    window: window.innerHeight,
  }));
  expect(pageHeight).toBe(windowHeight);
});

test("a missing key is explained", async ({ page }) => {
  test.skip(!!process.env.E2E_BASE_URL, "A running app may have a real key.");
  await page.goto("/");
  await say(page, "Hello");
  await expect(page.getByText("Add OPENAI_API_KEY to the .env file")).toBeVisible();
});

test("messages never reach the URL if the page's JavaScript doesn't load", async ({ page }) => {
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto("/");
  await page.getByLabel("Your message").fill("Northwind");
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();

  // Even a submit that gets past the disabled button must not carry the message.
  await Promise.all([
    page.waitForEvent("framenavigated"),
    page.locator("form").evaluate((form: HTMLFormElement) => form.submit()),
  ]);
  expect(page.url()).not.toContain("Northwind");
});
