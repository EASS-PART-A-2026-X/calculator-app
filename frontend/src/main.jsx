import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { evaluateExpression, formatResult } from "./calculator.js";
import { getStatus } from "./status.js";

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
  { label: "=", action: "equals", className: "equals span-two" },
];

function App() {
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("loading");

  const display = expression || "0";
  const historyLabel = useMemo(
    () => (history.length ? `${history.length} calculation${history.length === 1 ? "" : "s"}` : "No calculations yet"),
    [history.length],
  );

  const calculate = () => {
    if (!expression) return;
    try {
      const result = formatResult(evaluateExpression(expression));
      setHistory((items) => [{ expression, result }, ...items].slice(0, 5));
      setExpression(result);
      setError("");
      setStatus(navigator.onLine ? "saved" : "offline");
    } catch (calculationError) {
      setError(calculationError.message);
      setStatus("error");
    }
  };

  const handleInput = (value) => {
    setError("");
    setStatus((current) => (current === "offline" ? current : "ready"));
    setExpression((current) => `${current}${value}`);
  };

  const handleAction = (action) => {
    if (action === "clear") {
      setExpression("");
      setError("");
      setStatus(navigator.onLine ? "ready" : "offline");
    } else if (action === "delete") {
      setExpression((current) => current.slice(0, -1));
      setError("");
      setStatus((current) => (current === "offline" ? current : "ready"));
    } else if (action === "equals") {
      calculate();
    }
  };

  useEffect(() => {
    const finishLoading = () => setStatus(navigator.onLine ? "ready" : "offline");
    const handleOnline = () => setStatus("ready");
    const handleOffline = () => setStatus("offline");
    const loadingTimer = window.setTimeout(finishLoading, 0);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    const onKeyDown = (event) => {
      if (/^[0-9.+\-*/()]$/.test(event.key)) {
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
          <strong>{statusDetails.label}</strong>
          <span>{statusDetails.message}</span>
        </p>

        <div className={`display ${error ? "display-error" : ""}`}>
          <span className="expression-preview">{error || "Ready to calculate"}</span>
          <output aria-label="Calculator display">{display}</output>
        </div>

        <div className="keypad">
          {buttons.map((button) => (
            <button
              className={`key ${button.className || ""}`}
              key={button.label}
              onClick={() => (button.action ? handleAction(button.action) : handleInput(button.value))}
              type="button"
            >
              {button.label}
            </button>
          ))}
        </div>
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
                <strong>= {item.result}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-history">
            <span className="empty-icon">⌁</span>
            <p>Results from this session will appear here.</p>
          </div>
        )}
      </aside>
    </main>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
