import { useEffect, useRef, useState } from "react";
import { EVENTS, track } from "./analytics.js";
import { createCalculation, parseText } from "./api.js";
import { BotMessage, UserMessage } from "./Message.jsx";
import { useXrayState } from "./xray/useXrayState.js";

let nextId = 1; // message keys; the list lives only in memory for this session

// Chat-style "Ask the bot". The typed text stays in the composer until the AI answers.
export default function AskAi({ onSaved, onAiResult, onEditNumbers }) {
  const [text, setText] = useState("");
  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const listRef = useRef(null);

  // Newest message at the bottom: keep it in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  const patch = (id, changes) =>
    setMessages((items) => items.map((m) => (m.id === id ? { ...m, ...changes } : m)));

  // `retry` re-sends the same text without adding a second user bubble.
  const ask = async (event, retry = false) => {
    event?.preventDefault();
    const question = text.trim();
    // Old error bubbles go away when a new attempt starts, so only the latest one is shown.
    const dropErrors = (items) => items.filter((m) => !m.error);
    if (!question) {
      const error = { kind: "validation", message: "Type a question first, for example: what is 15% of 80" };
      setMessages((items) => [...dropErrors(items), { id: nextId++, role: "bot", error }]);
      return;
    }
    setMessages((items) => (retry ? dropErrors(items) : [...dropErrors(items), { id: nextId++, role: "user", text: question }]));
    setAsking(true);
    try {
      const answer = await parseText(question);
      track(EVENTS.aiParseSucceeded);
      onAiResult?.(true);
      setMessages((items) => [...items, { id: nextId++, role: "bot", answer }]);
      setText("");
    } catch (caught) {
      track(EVENTS.aiParseFailed, { kind: caught.kind });
      // A 422 means the AI answered ("I need two numbers"), so the service itself is up.
      onAiResult?.(caught.kind === "validation");
      setMessages((items) => [...items, { id: nextId++, role: "bot", error: caught }]);
    } finally {
      setAsking(false);
    }
  };

  const save = async (message) => {
    setSavingId(message.id);
    patch(message.id, { saveError: null });
    try {
      const { operation, a, b } = message.answer;
      await createCalculation({ operation, a, b });
      track(EVENTS.calculationCreated);
      patch(message.id, { saved: true });
      onSaved?.();
    } catch (caught) {
      patch(message.id, { saveError: caught });
    } finally {
      setSavingId(null);
    }
  };

  const last = messages[messages.length - 1];
  const xrayTag = useXrayState("AskAi", asking ? "asking" : last?.error ? "error" : "ready");

  return (
    <section className="ask-ai chat-panel" id="ask" tabIndex={-1} aria-labelledby="ask-ai-title" data-component="AskAi" data-xray={xrayTag}>
      <h3 id="ask-ai-title">Ask the bot</h3>
      <p className="chat-hint">Describe a calculation in words and the bot reads the numbers for you.</p>

      <div className="chat-list" ref={listRef} role="log" aria-label="Conversation">
        {messages.length === 0 && <p className="chat-empty">Try: what is 15% of 80</p>}
        {messages.map((message) =>
          message.role === "user" ? (
            <UserMessage key={message.id} text={message.text} />
          ) : (
            <BotMessage
              key={message.id}
              message={message}
              busy={asking || savingId === message.id}
              onSave={() => save(message)}
              onEdit={() => onEditNumbers?.(message.answer)}
              onRetry={() => ask(null, true)}
            />
          ),
        )}
      </div>

      <form className="composer" onSubmit={ask}>
        <label htmlFor="ask-text" className="sr-only">
          Your question
        </label>
        <input
          id="ask-text"
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Ask in words, e.g. divide 144 by 12"
          disabled={asking}
        />
        <button type="submit" className="primary send" disabled={asking}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12l16-8-6 16-3-7z" />
          </svg>
          {asking ? "Asking…" : "Ask"}
        </button>
      </form>
    </section>
  );
}
