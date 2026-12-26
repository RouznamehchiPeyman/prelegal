/** Talks to the chat API. */

export interface Message {
  role: "user" | "assistant";
  content: string;
}

const UNAVAILABLE = "The chat isn't available right now. Please try again.";

/** Send one turn of a conversation, and throw an error the user can read if it fails. */
export async function postChat<Turn>(body: object): Promise<Turn> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error(UNAVAILABLE);
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : UNAVAILABLE);
  }
  return data;
}

/** Today's date where the user is, as YYYY-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
