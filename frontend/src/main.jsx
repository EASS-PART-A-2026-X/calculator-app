import { Component, StrictMode, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { evaluateExpression, formatResult, toggleSign } from "./calculator.js";
import { HISTORY_LIMIT, loadHistory, saveHistory } from "./history.js";
import { getStatus } from "./status.js";
import { loadPreferences, resetPreferences, savePreferences } from "./preferences.js";
import { activateServiceWorker, loadDraft, registerServiceWorker, saveDraft } from "./pwa.js";
import { localizeError, translate } from "./i18n.js";
import SavedCalculations from "./SavedCalculations.jsx";
import { initAnalytics } from "./analytics.js";

const buttons = [
  { label: "AC", action: "clear", className: "control span-two" },
  { label: "DEL", action: "delete", className: "control" },
  { label: "÷", value: "/", className: "operator" },
  { label: "7", value: "7" },
  { label: "8", value: "8" },
  { label: "9", value: "9" },
  { label: "×", value: "*", className: "operator" },
  { label: "4", value: "4" },
  { label: "5", value: "5" },
  { label: "6", value: "6" },
  { label: "−", value: "-", className: "operator" },
  { label: "1", value: "1" },
  { label: "2", value: "2" },
  { label: "3", value: "3" },
  { label: "+", value: "+", className: "operator" },
  { label: "(", value: "(", className: "utility" },
  { label: "0", value: "0" },
  { label: ")", value: ")", className: "utility" },
  { label: ".", value: "." },
  { label: "±", action: "sign", className: "utility" },
  { label: "%", value: "%", className: "utility" },
  { label: "=", action: "equals", className: "equals span-two" },
];

class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-shell">
        <section className="calculator-card" role="alert">
          <p className="eyebrow">Something went wrong</p>
          <h1>Calculator</h1>
          <p>The calculator hit an unexpected error. Reloading usually fixes it.</p>
          <button className="reset-preferences" onClick={() => window.location.reload()} type="button">
            Reload
          </button>
        </section>
      </main>
    );
  }
}

function App() {
  const [expression, setExpression] = useState(() => loadDraft());
  const [history, setHistory] = useState(() => loadHistory());
  const [error, setError] = useState("");
  const [status, setStatus] = useState("loading");
  const [preferences, setPreferences] = useState(() => loadPreferences());
  const [updateRegistration, setUpdateRegistration] = useState(null);
  const justCalculated = useRef(false);

  const display = expression || "0";
  const historyLabel = useMemo(
    () => (history.length ? `${history.length} calculation${history.length === 1 ? "" : "s"}` : "No calculations yet"),
    [history.length],
  );

  const calculate = () => {
    if (!expression) return;
    try {
      const value = evaluateExpression(expression);
      const result = formatResult(value, preferences);
      setHistory((items) => [{ expression, value }, ...items].slice(0, HISTORY_LIMIT));
      setExpression(result);
      justCalculated.current = true;
      setError("");
      setStatus(navigator.onLine ? "saved" : "offline");
    } catch (calculationError) {
      setError(localizeError(calculationError, preferences.locale));
      setStatus("error");
    }
  };

  const handleInput = (value) => {
    if (preferences.autoClearAfterEquals && justCalculated.current) {
      setExpression(value);
    } else {
      setExpression((current) => `${current}${value}`);
    }
    justCalculated.current = false;
    setError("");
    setStatus((current) => (current === "offline" ? current : "ready"));
  };

  const handleAction = (action) => {
    if (action === "clear") {
      setExpression("");
      justCalculated.current = false;
      setError("");
      setStatus(navigator.onLine ? "ready" : "offline");
    } else if (action === "delete") {
      setExpression((current) => current.slice(0, -1));
      justCalculated.current = false;
      setError("");
      setStatus((current) => (current === "offline" ? current : "ready"));
    } else if (action === "sign") {
      setExpression((current) => toggleSign(current));
      justCalculated.current = false;
      setError("");
      setStatus((current) => (current === "offline" ? current : "ready"));
    } else if (action === "equals") {
      calculate();
    }
  };

  const updatePreference = (name, value) => {
    setPreferences((current) => savePreferences({ ...current, [name]: value }));
  };

  const resetPreferenceValues = () => setPreferences(resetPreferences());

  const provideFeedback = () => {
    if (!preferences.tactileFeedback || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ("vibrate" in navigator) navigator.vibrate(8);
  };

  useEffect(() => {
    saveDraft(expression);
  }, [expression]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    registerServiceWorker({ onUpdateAvailable: setUpdateRegistration }).catch(() => {
      // Local calculations remain available when service-worker registration is unavailable.
    });
  }, []);

  useEffect(() => {
    const finishLoading = () => setStatus(navigator.onLine ? "ready" : "offline");
    const handleOnline = () => setStatus("ready");
    const handleOffline = () => setStatus("offline");
    const loadingTimer = window.setTimeout(finishLoading, 0);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    const onKeyDown = (event) => {
      // Let the user type in form fields without the calculator stealing keys
      if (event.target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable=false])")) {
        return;
      }
      if (/^[0-9.+\-*/()%]$/.test(event.key)) {
        handleInput(event.key);
      } else if (event.key === "Enter" || event.key === "=") {
        calculate();
      } else if (event.key === "Backspace") {
        handleAction("delete");
      } else if (event.key === "Escape") {
        handleAction("clear");
      } else {
        return;
      }
      event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(loadingTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("keydown", onKeyDown);
    };
  });

  const statusDetails = getStatus(status, error);
  return (
    <main className="app-shell">
      {updateRegistration && (
        <aside className="update-banner" role="status">
          <span><strong>Update ready.</strong> Refresh when you are ready; your current expression will be kept.</span>
          <div>
            <button onClick={() => setUpdateRegistration(null)} type="button">Later</button>
            <button onClick={() => activateServiceWorker(updateRegistration)} type="button">Refresh</button>
          </div>
        </aside>
      )}
      <section className="calculator-card" aria-label="Calculator">
        <header className="app-header">
          <div>
            <p className="eyebrow">Everyday tools</p>
            <h1>Calculator</h1>
          </div>
          <span className="status-dot" aria-label={`${statusDetails.label} status`} />
        </header>

        <p className={`status-message status-${status}`} role="status" aria-label={`${statusDetails.label} status`}>
          <span aria-hidden="true" className="status-mark" />
          <strong>{translate(statusDetails.label.toLowerCase(), preferences.locale)}</strong>
          <span>{translate(statusDetails.message, preferences.locale)}</span>
        </p>

        <div className={`display ${error ? "display-error" : ""}`} role={error ? "alert" : undefined}>
          <span className="expression-preview">{error || translate("readyMessage", preferences.locale)}</span>
          <output aria-label="Calculator display">{display}</output>
        </div>

        <div className={`keypad ${preferences.compactKeypad ? "keypad-compact" : ""}`}>
          {buttons.map((button) => (
            <button
              className={`key ${button.className || ""}`}
              key={button.label}
              onClick={() => (button.action ? handleAction(button.action) : handleInput(button.value))}
              onPointerDown={provideFeedback}
              type="button"
            >
              {button.label}
            </button>
          ))}
        </div>
        <details className="settings">
          <summary>Preferences</summary>
          <div className="settings-panel">
            <label>
              <input
                checked={preferences.autoClearAfterEquals}
                onChange={(event) => updatePreference("autoClearAfterEquals", event.target.checked)}
                type="checkbox"
              />
              <span><strong>Start fresh after equals</strong><small>Typing a new number replaces the previous result.</small></span>
            </label>
            <label className="settings-select">
              <span><strong>Display precision</strong><small>Choose decimal places for rounded results.</small></span>
              <select
                aria-label="Display precision"
                value={preferences.precision}
                onChange={(event) => updatePreference("precision", Number(event.target.value))}
              >
                <option value="4">4 places</option>
                <option value="6">6 places</option>
                <option value="10">10 places</option>
                <option value="14">14 places</option>
                <option value="20">20 places</option>
              </select>
            </label>
            <label className="settings-select">
              <span><strong>Language</strong><small>Choose the language used by labels and messages.</small></span>
              <select
                aria-label="Language"
                value={preferences.locale}
                onChange={(event) => updatePreference("locale", event.target.value)}
              >
                <option value="browser">Browser language</option>
                <option value="en">English</option>
                <option value="de">Deutsch</option>
              </select>
            </label>
            <label className="settings-select">
              <span><strong>Number notation</strong><small>Automatic notation keeps very large values readable.</small></span>
              <select
                aria-label="Number notation"
                value={preferences.notation}
                onChange={(event) => updatePreference("notation", event.target.value)}
              >
                <option value="auto">Automatic</option>
                <option value="fixed">Fixed</option>
                <option value="scientific">Scientific</option>
              </select>
            </label>
            <label>
              <input
                checked={preferences.compactKeypad}
                onChange={(event) => updatePreference("compactKeypad", event.target.checked)}
                type="checkbox"
              />
              <span><strong>Compact keypad</strong><small>Use shorter keys when you want more room on screen.</small></span>
            </label>
            <label>
              <input
                checked={preferences.tactileFeedback}
                onChange={(event) => updatePreference("tactileFeedback", event.target.checked)}
                type="checkbox"
              />
              <span><strong>Touch feedback</strong><small>Use a brief vibration when supported by your device.</small></span>
            </label>
            <button className="reset-preferences" onClick={resetPreferenceValues} type="button">
              Reset preferences
            </button>
          </div>
        </details>
        <p className="keyboard-hint">Use your keyboard · Enter to calculate · Esc to clear</p>
      </section>

      <aside className="history-card" aria-label="Calculation history">
        <div className="history-heading">
          <div>
            <p className="eyebrow">Your activity</p>
            <h2>History</h2>
          </div>
          <div className="history-actions">
            <span className="history-count">{history.length}</span>
            {history.length > 0 && (
              <button className="clear-history" onClick={() => setHistory([])} type="button">
                Clear
              </button>
            )}
          </div>
        </div>
        <p className="history-label">{historyLabel}</p>
        {history.length ? (
          <ul className="history-list">
            {history.map((item, index) => (
              <li key={`${item.expression}-${index}`}>
                <span>{item.expression.replaceAll("*", "×").replaceAll("/", "÷")}</span>
                <strong>= {formatResult(item.value, preferences)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-history">
            <span className="empty-icon">⌁</span>
            <p>Your recent results will appear here.</p>
          </div>
        )}
      </aside>
    </main>
  );
}

initAnalytics(import.meta.env.VITE_POSTHOG_KEY, import.meta.env.VITE_POSTHOG_HOST);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      <SavedCalculations />
    </ErrorBoundary>
  </StrictMode>,
);
