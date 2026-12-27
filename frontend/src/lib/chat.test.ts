import { describe, expect, it } from "vitest";
import { type Message, messagesToSave } from "./chat";

const reply = (content: string): Message => ({ role: "assistant", content });

describe("messagesToSave", () => {
  it("doesn't cut a character in half", () => {
    const [saved] = messagesToSave([reply("x".repeat(9_999) + "😀 and more")]);
    expect(saved.content.endsWith("x😀")).toBe(true);
    expect(saved.content.isWellFormed()).toBe(true);
  });

  it("keeps the latest 100 messages", () => {
    const messages = Array.from({ length: 101 }, (_, i) => reply(`${i}`));
    expect(messagesToSave(messages)).toEqual(messages.slice(1));
  });
});
