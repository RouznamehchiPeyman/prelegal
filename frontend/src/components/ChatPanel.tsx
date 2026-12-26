import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { useChat } from "@/hooks/useChat";

const subscribeToNothing = () => () => {};

/** False in the server-rendered page, true once React has taken over in the browser. */
function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}

/** Enter sends the message, unless it's finishing a character in an input method. */
function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
}

export function ChatPanel({ messages, busy, error, send }: ReturnType<typeof useChat>) {
  const hydrated = useHydrated();
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, busy]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    if (!(await send(text))) setDraft(text);
  }

  return (
    <>
      <div className="messages" role="log" aria-label="Conversation" tabIndex={0} ref={log}>
        {messages.map((message, i) => (
          <p key={i} className={`message ${message.role}`}>
            <span className="visually-hidden">
              {message.role === "user" ? "You: " : "Prelegal: "}
            </span>
            {message.content}
          </p>
        ))}
        {busy && <p className="message assistant thinking">Thinking…</p>}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <form className="composer" onSubmit={handleSubmit}>
        <label htmlFor="message">Your message</label>
        {/* There is no `name`, so the browser can never put what was typed in a URL. */}
        <textarea
          id="message"
          rows={3}
          maxLength={4000}
          autoComplete="off"
          readOnly={busy}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={sendOnEnter}
        />
        <button type="submit" className="primary" disabled={!hydrated || busy}>
          Send
        </button>
      </form>
    </>
  );
}
