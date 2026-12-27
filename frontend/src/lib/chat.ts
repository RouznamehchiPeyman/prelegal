/** What a conversation is made of. */

export interface Message {
  role: "user" | "assistant";
  content: string;
}

/** Today's date where the user is, as YYYY-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** What the server lets a document keep of its conversation. */
const MAX_SAVED_MESSAGES = 100;
const MAX_SAVED_LENGTH = 10_000;

/** The latest messages, shortened by whole characters so that none is cut in half. */
export function messagesToSave(messages: Message[]): Message[] {
  return messages.slice(-MAX_SAVED_MESSAGES).map(({ role, content }) => ({
    role,
    content: Array.from(content).slice(0, MAX_SAVED_LENGTH).join(""),
  }));
}
