import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { displayFontStep, evaluateExpression, formatResult, toggleSign } from "./calculator.js";
import { getStatus } from "./status.js";
import { resetPreferences, savePreferences } from "./preferences.js";
import { loadDraft, saveDraft } from "./pwa.js";
import { localizeError, translate } from "./i18n.js";
import { useXrayState } from "./xray/useXrayState.js";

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

// The calculator card: display, keypad, preferences. History lives in the sidebar, so a finished
// calculation is handed up through onCalculated.
export default function Calculator({ preferences, setPreferences, onCalculated }) {
  const [expression, setExpression] = useState(() => loadDraft());
  const [error, setError] = useState("");
  const [status, setStatus] = useState("loading");
  const justCalculated = useRef(false);
  const outputRef = useRef(null);

  const display = expression || "0";

  const calculate = () => {
    if (!expression) return;
    try {
      const value = evaluateExpression(expression);
      const result = formatResult(value, preferences);
      onCalculated({ expression, value });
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

  // Past the smallest font the text still overflows: keep the newest characters in view
  useLayoutEffect(() => {
    if (outputRef.current) outputRef.current.scrollLeft = outputRef.current.scrollWidth;
  }, [display]);

  useEffect(() => {
    saveDraft(expression);
  }, [expression]);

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

  const xrayTag = useXrayState("Calculator", error ? "error" : status === "ready" && expression ? "typing" : "idle");
  const statusDetails = getStatus(status, error);
  return (
    <section className="calculator-card" id="calculator" tabIndex={-1} aria-label="Calculator" data-component="Calculator" data-xray={xrayTag}>
      <p className={`status-message status-${status}`} role="status" aria-label={`${statusDetails.label} status`}>
        <span aria-hidden="true" className="status-mark" />
        <strong>{translate(statusDetails.label.toLowerCase(), preferences.locale)}</strong>
        <span>{translate(statusDetails.message, preferences.locale)}</span>
      </p>

        <div className={`display ${error ? "display-error" : ""}`} role={error ? "alert" : undefined}>
          <span className="expression-preview">{error || (expression ? translate("readyMessage", preferences.locale) : "")}</span>
          <output aria-label="Calculator display" data-size={displayFontStep(display)} ref={outputRef}>{display}</output>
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
        <details className="settings" id="preferences">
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
  );
}
