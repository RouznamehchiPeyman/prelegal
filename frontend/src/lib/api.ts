/** Calls the backend. */
import type { Message } from "./chat";
import type { Values } from "./library";

export interface User {
  id: number;
  email: string;
}

export interface DocumentSummary {
  id: number;
  document: string;
  fields: Values;
  updated_at: string;
}

export interface SavedDocument {
  document: string;
  fields: Values;
  messages: Message[];
}

const UNAVAILABLE = "Prelegal isn't available right now. Please try again.";
export const SIGN_IN = "/api/auth/signin";

/** Send a request, and throw an error the user can read if it fails. */
export async function callApi<T>(method: string, path: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new Error(UNAVAILABLE);
  });
  const data = await response.json().catch(() => ({}));
  // The session has ended. On the sign-in page itself, it means a wrong password.
  if (response.status === 401 && path !== SIGN_IN) window.location.replace("/signin/");
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : UNAVAILABLE);
  }
  return data;
}
