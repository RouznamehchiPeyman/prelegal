import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { fakeAi, PASSWORD, say, signUp } from "./helpers";

const newEmail = () => `${randomUUID()}@example.com`;
const documents = (page: Page) => page.getByRole("list", { name: "Documents" });

async function fillIn(page: Page, email: string, password: string, button: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: button }).click();
}

async function openSignUp(page: Page) {
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
}

/** Create a document that belongs to Northwind, and return its address. */
async function createDocument(page: Page): Promise<string> {
  await fakeAi(page, {
    document: "mutual-nda",
    updates: { party1Company: "Northwind" },
    reply: "Who is the other party?",
  });
  await page.goto("/document/");
  await say(page, "A secret NDA for Northwind");
  await expect(page.getByText("Saved to My documents")).toBeVisible();
  return page.url();
}

test("sign up, create a document, sign out, come back and continue it", async ({ page }) => {
  const email = newEmail();
  await page.goto("/");
  await openSignUp(page);
  await fillIn(page, email, PASSWORD, "Create account");
  await expect(page.getByText("No documents yet")).toBeVisible();
  await expect(page.getByText("drafts and are subject to legal review")).toBeVisible();

  await createDocument(page);
  await signOut(page);
  await fillIn(page, email, PASSWORD, "Sign in");
  const row = documents(page).getByRole("link");
  await expect(row).toContainText("Northwind");
  await expect(row).toContainText("details left to complete");
  await row.click();
  await expect(page.getByText("A secret NDA for Northwind")).toBeVisible();
  await expect(page.getByText("Who is the other party?")).toBeVisible();

  const requests = await fakeAi(page, { updates: { party2Company: "Harbor" }, reply: "Who signs?" });
  await say(page, "Harbor");
  await expect(page.getByText("Who signs?")).toBeVisible();
  expect(requests[0].fields.party1Company).toBe("Northwind");
  await page.getByRole("link", { name: "My documents" }).click();
  await expect(documents(page).getByRole("link")).toHaveCount(1);
  await expect(documents(page)).toContainText("Northwind and Harbor");
});

test("the next user of the browser can't see the last user's document or chat", async ({
  page,
}) => {
  await signUp(page);
  const address = await createDocument(page);
  await signOut(page);

  await openSignUp(page);
  await fillIn(page, newEmail(), PASSWORD, "Create account");
  await expect(page.getByText("No documents yet")).toBeVisible();
  await expect(page.getByText("Northwind")).toHaveCount(0);

  await page.goto(address);
  await expect(page.getByText("Document not found.")).toBeVisible();
  await expect(page.getByText("Northwind")).toHaveCount(0);

  await page.goto("/document/");
  await expect(page.getByText("What do you need it for?")).toBeVisible();
  await expect(page.getByText("Northwind")).toHaveCount(0);
});

test("the Back button doesn't bring back a document after signing out", async ({ page }) => {
  await signUp(page);
  const address = await createDocument(page);
  await page.getByRole("link", { name: "My documents" }).click();
  await expect(documents(page)).toContainText("Northwind");
  await signOut(page);
  await page.goBack();
  expect(page.url()).not.toBe("about:blank");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto(address);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("Northwind")).toHaveCount(0);
});

test("signing out closes the document in other tabs", async ({ page, context }) => {
  await signUp(page);
  const address = await createDocument(page);
  const other = await context.newPage();
  await other.goto(address);
  await expect(other.getByText("A secret NDA for Northwind")).toBeVisible();
  await signOut(page);
  await expect(other.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(other.getByText("Northwind")).toHaveCount(0);
});

test("reloading keeps the document", async ({ page }) => {
  await signUp(page);
  await createDocument(page);
  await page.reload();
  await expect(page.getByText("A secret NDA for Northwind")).toBeVisible();
});

test("a failed save is shown and can be repeated", async ({ page }) => {
  await signUp(page);
  await page.route("**/api/documents", (route) => route.abort(), { times: 1 });
  await fakeAi(page, { document: "mutual-nda", reply: "Who are the parties?" });
  await page.goto("/document/");
  await say(page, "An NDA");
  await expect(page.getByText("Your latest changes aren't saved.")).toBeVisible();
  await expect(page.getByText("Who are the parties?")).toBeVisible();
  await page.getByRole("button", { name: "Save again" }).click();
  await expect(page.getByText("Saved to My documents")).toBeVisible();
});

test("a wrong password and a used email are explained", async ({ page }) => {
  const email = await signUp(page);
  await page.goto("/signin/");
  await fillIn(page, email, "wrong password", "Sign in");
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();
  await page.goto("/signup/");
  await fillIn(page, email, PASSWORD, "Create account");
  await expect(page.getByText("This email already has an account.")).toBeVisible();
});

for (const address of ["/", "/document/", "/document/?id=1"]) {
  test(`${address} needs a signed-in user`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
}

test("details typed before the page's JavaScript loads are kept", async ({ page }) => {
  const email = await signUp(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\.js(\?|$)/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/signin/", { waitUntil: "commit" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  release();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("No documents yet")).toBeVisible();
});

test("a password never reaches the URL if the page's JavaScript doesn't load", async ({ page }) => {
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto("/signin/");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Password").fill(PASSWORD);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();

  // Even a submit that gets past the disabled button must not carry the details.
  await Promise.all([
    page.waitForEvent("framenavigated"),
    page.locator("form").evaluate((form: HTMLFormElement) => form.submit()),
  ]);
  expect(page.url()).not.toMatch(/ada|horse/);
});
