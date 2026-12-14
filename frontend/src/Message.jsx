import { OPERATION_SYMBOLS } from "./savedDraft.js";

const AI_DOWN_MESSAGE = "AI assistant unavailable, you can still save calculations manually.";

// Which text to show for each kind of failure.
export function askMessage(error) {
  if (error.status === 503) return AI_DOWN_MESSAGE;
  if (error.kind === "network") return "Server unreachable. Check that the backend is running, then retry.";
  if (error.kind === "validation") return error.message; // e.g. "I need exactly two numbers"
  return error.message || "Something went wrong. Please retry.";
}

export function UserMessage({ text }) {
  return (
    <div className="msg msg-user">
      <p className="bubble bubble-user">{text}</p>
    </div>
  );
}

// One bot reply: an answer (with Save / Edit numbers) or an error (with Retry unless the AI simply
// could not read the sentence).
export function BotMessage({ message, busy, onSave, onEdit, onRetry }) {
  const { answer, error, saved, saveError } = message;
  return (
    <div className="msg msg-bot">
      <span className="avatar" aria-hidden="true">C</span>
      <div className="msg-body">
        <div className="msg-meta">
          <strong>Calc bot</strong>
          <span className="pill bot-pill">BOT</span>
        </div>
        {error ? (
          <div className={`bubble bubble-bot ${error.kind === "validation" ? "bubble-warn" : "bubble-error"}`} role="alert">
            <p>{askMessage(error)}</p>
            {error.kind !== "validation" && (
              <button type="button" className="danger-btn" onClick={onRetry} disabled={busy}>
                Retry
              </button>
            )}
          </div>
        ) : (
          <div className="bubble bubble-bot">
            <p>
              <strong className="mono">
                {answer.a} {OPERATION_SYMBOLS[answer.operation]} {answer.b}
              </strong>
            </p>
            <p>{answer.explanation}</p>
            {saved ? (
              <p className="ask-ai-saved">Saved to your calculations.</p>
            ) : (
              <div className="bubble-actions">
                <button type="button" className="primary" onClick={onSave} disabled={busy}>
                  {busy ? "Saving…" : "Save"}
                </button>
                <button type="button" onClick={onEdit} disabled={busy}>
                  Edit numbers
                </button>
              </div>
            )}
            {saveError && (
              <p className="saved-field-error" role="alert">
                {saveError.kind === "validation" ? saveError.message : "Could not save. Please retry."}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
