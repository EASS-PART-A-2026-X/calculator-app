import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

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

function tokenize(expression) {
  const tokens = [];
  let index = 0;

  while (index < expression.length) {
    const character = expression[index];
    if (character === " ") {
      index += 1;
      continue;
    }

    if (/[0-9.]/.test(character)) {
      const match = expression.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
      if (!match) throw new Error("Invalid number");
      tokens.push(Number(match[0]));
      index += match[0].length;
      continue;
    }

    if ("+-*/()".includes(character)) {
      tokens.push(character);
      index += 1;
      continue;
    }

    throw new Error("Invalid character");
  }

  return tokens;
}

function evaluateExpression(expression) {
  const tokens = tokenize(expression);
  const values = [];
  const operators = [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2 };
  let expectsValue = true;

  const applyOperator = () => {
    const operator = operators.pop();
    const right = values.pop();
    const left = values.pop();
    if (operator === undefined || left === undefined || right === undefined) {
      throw new Error("Invalid expression");
    }
    if (operator === "+") values.push(left + right);
    if (operator === "-") values.push(left - right);
    if (operator === "*") values.push(left * right);
    if (operator === "/") {
      if (right === 0) throw new Error("Cannot divide by zero");
      values.push(left / right);
    }
  };

  tokens.forEach((token) => {
    if (typeof token === "number") {
      values.push(token);
      expectsValue = false;
      return;
    }

    if (token === "(") {
      operators.push(token);
      expectsValue = true;
      return;
    }

    if (token === ")") {
      while (operators.at(-1) !== "(") {
        if (!operators.length) throw new Error("Mismatched parentheses");
        applyOperator();
      }
      operators.pop();
      expectsValue = false;
      return;
    }

    if (expectsValue && token === "-") {
      values.push(0);
    } else if (expectsValue) {
      throw new Error("Invalid expression");
    }

    while (
      operators.length &&
      operators.at(-1) !== "(" &&
      precedence[operators.at(-1)] >= precedence[token]
    ) {
      applyOperator();
    }
    operators.push(token);
    expectsValue = true;
  });

  if (!tokens.length || expectsValue) throw new Error("Incomplete expression");
  while (operators.length) {
    if (operators.at(-1) === "(") throw new Error("Mismatched parentheses");
    applyOperator();
  }
  if (values.length !== 1 || !Number.isFinite(values[0])) {
    throw new Error("Invalid result");
  }
  return values[0];
}

function formatResult(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(10)));
}

function App() {
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");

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
    } catch (calculationError) {
      setError(calculationError.message);
    }
  };

  const handleInput = (value) => {
    setError("");
    setExpression((current) => `${current}${value}`);
  };

  const handleAction = (action) => {
    if (action === "clear") {
      setExpression("");
      setError("");
    } else if (action === "delete") {
      setExpression((current) => current.slice(0, -1));
      setError("");
    } else if (action === "equals") {
      calculate();
    }
  };

  useEffect(() => {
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
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <main className="app-shell">
      <section className="calculator-card" aria-label="Calculator">
        <header className="app-header">
          <div>
            <p className="eyebrow">Everyday tools</p>
            <h1>Calculator</h1>
          </div>
          <span className="status-dot" aria-label="Ready" />
        </header>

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
          <span className="history-count">{history.length}</span>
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
