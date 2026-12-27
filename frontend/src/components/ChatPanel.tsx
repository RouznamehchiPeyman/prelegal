import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { useChat } from "@/hooks/useChat";

const MAX_LENGTH = 4000;

const subscribeToNothing = () => () => {};

/** False in the server-rendered page, true once React has taken over in the browser. */
function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}

/** Enter sends the message, unless it's finishing a character in an input method. */
function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  // Safari ends the composition before this event, and marks it only with key code 229.
  const composing = event.nativeEvent.isComposing || event.keyCode === 229;
  if (event.key !== "Enter" || event.shiftKey || composing) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
}

export function ChatPanel({ messages, busy, error, send }: ReturnType<typeof useChat>) {
  const hydrated = useHydrated();
  const [draft, setDraft] = useState("");
  const excess = draft.trim().length - MAX_LENGTH;
  const problem = excess > 0 ? `Your message is ${excess} characters too long.` : error;
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, busy]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || excess > 0) return;
    setDraft("");
    if (!(await send(text))) setDraft(text);
    // Clicking Send moves the cursor out of the box, so put it back.
    box.current?.focus();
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
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <form className="composer" onSubmit={handleSubmit}>
        <label htmlFor="message">Your message</label>
        {/* There is no `name`, so the browser can never put what was typed in a URL. */}
        <textarea
          id="message"
          ref={box}
          rows={3}
          autoComplete="off"
          readOnly={busy}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={sendOnEnter}
        />
        <button type="submit" className="primary" disabled={!hydrated || busy || excess > 0}>
          Send
        </button>
      </form>
    </>
  );
}
