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
