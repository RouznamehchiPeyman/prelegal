import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export const PASSWORD = "correct horse";

/** Create an account and sign the browser in to it, without using the screens. */
export async function signUp(page: Page): Promise<string> {
  const email = `${randomUUID()}@example.com`;
  const response = await page.request.post("/api/auth/signup", {
    data: { email, password: PASSWORD },
  });
  expect(response.status()).toBe(201);
  return email;
}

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
export async function fakeAi(page: Page, ...turns: FakeTurn[]) {
  const requests: ChatRequest[] = [];
  await page.route("**/api/chat", (route) => {
    requests.push(route.request().postDataJSON());
    const { document = null, updates = {}, clear = [], reply = "OK" } = turns.shift() ?? {};
    const list = Object.entries(updates).map(([field, value]) => ({ field, value }));
    return route.fulfill({ json: { document, updates: list, clear, reply } });
  });
  return requests;
}

export async function say(page: Page, text: string) {
  await page.getByLabel("Your message").fill(text);
  await page.getByLabel("Your message").press("Enter");
}
