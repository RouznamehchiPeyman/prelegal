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
  /** Goes up with every save. The server refuses a save based on an old one. */
  version: number;
}

/** Sent to the window when a document is saved after the user left it. */
export const SAVED_LATE = "prelegal-saved-late";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const UNAVAILABLE = "Prelegal isn't available right now. Please try again.";
const INVALID = "Something entered isn't valid. Please check it and try again.";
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
    const fallback = response.status === 422 ? INVALID : UNAVAILABLE;
    throw new ApiError(typeof data.detail === "string" ? data.detail : fallback, response.status);
  }
  return data;
}
