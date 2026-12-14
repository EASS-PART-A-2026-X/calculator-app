import { useState } from "react";
import { EVENTS, track } from "./analytics.js";
import { createCalculation, parseText } from "./api.js";
import { OPERATION_SYMBOLS } from "./savedDraft.js";

const AI_DOWN_MESSAGE = "AI assistant unavailable, you can still save calculations manually.";

// Which message to show for each kind of failure.
function askMessage(error) {
  if (error.status === 503) return AI_DOWN_MESSAGE;
  if (error.kind === "network") return "Server unreachable. Check that the backend is running, then retry.";
  if (error.kind === "validation") return error.message; // e.g. "I need exactly two numbers"
  return error.message || "Something went wrong. Please retry.";
}

export default function AskAi({ onSaved, onAiResult }) {
  const [text, setText] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState(null); // { operation, a, b, explanation }
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saved, setSaved] = useState(false);

  const ask = async (event) => {
    event?.preventDefault();
    if (!text.trim()) {
      setError({ kind: "validation", message: "Type a question first, for example: what is 15% of 80" });
      return;
    }
    setAsking(true);
    setError(null);
    setAnswer(null);
    setSaved(false);
    setSaveError(null);
    try {
      setAnswer(await parseText(text.trim()));
      track(EVENTS.aiParseSucceeded);
      onAiResult?.(true);
    } catch (caught) {
      track(EVENTS.aiParseFailed, { kind: caught.kind });
      // A 422 means the AI answered ("I need two numbers"), so the service itself is up.
      onAiResult?.(caught.kind === "validation");
      setError(caught); // the typed text stays in the input
    } finally {
      setAsking(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await createCalculation({ operation: answer.operation, a: answer.a, b: answer.b });
      track(EVENTS.calculationCreated);
      setSaved(true);
      setAnswer(null);
      setText("");
      onSaved?.();
    } catch (caught) {
      setSaveError(caught);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ask-ai chat-panel" id="ask" tabIndex={-1} aria-labelledby="ask-ai-title" data-component="AskAi">
      <h3 id="ask-ai-title">Ask in words</h3>
      <form className="ask-ai-form" onSubmit={ask}>
        <div className="saved-field">
          <label htmlFor="ask-text">Your question</label>
          <input
            id="ask-text"
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="what is 15% of 80"
            disabled={asking}
          />
        </div>
        <button type="submit" disabled={asking || saving}>
          {asking ? "Asking…" : "Ask"}
        </button>
      </form>

      {error && (
        <div className="saved-error" role="alert">
          <p>{askMessage(error)}</p>
          {error.kind !== "validation" && (
            <button type="button" onClick={ask} disabled={asking}>
              Retry
            </button>
          )}
        </div>
      )}

      {answer && (
        <div className="ask-ai-answer" aria-live="polite">
          <p>
            <strong>
              {answer.a} {OPERATION_SYMBOLS[answer.operation]} {answer.b}
            </strong>
          </p>
          <p>{answer.explanation}</p>
          <button type="button" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
          {saveError && (
            <p className="saved-field-error" role="alert">
              {saveError.kind === "validation" ? saveError.message : "Could not save. Please retry."}
            </p>
          )}
        </div>
      )}

      {saved && <p className="ask-ai-saved">Saved to your calculations.</p>}
    </section>
  );
}
