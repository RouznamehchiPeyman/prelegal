import { useState } from "react";
import type { Message } from "@/lib/chat";

/** Keeps a conversation. `exchange` gets the history and returns the reply to show. */
export function useChat(greeting: string, exchange: (history: Message[]) => Promise<string>) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: greeting },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  /** Send a message. If that fails, take it back out and return false. */
  async function send(content: string): Promise<boolean> {
    const history: Message[] = [...messages, { role: "user", content }];
    setMessages(history);
    setBusy(true);
    setError("");
    try {
      const reply = await exchange(history);
      setMessages([...history, { role: "assistant", content: reply }]);
      return true;
    } catch (error) {
      setMessages(messages);
      setError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { messages, busy, error, send };
}
