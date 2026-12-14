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

    if ("+-*/()%".includes(character)) {
      tokens.push(character);
      index += 1;
      continue;
    }

    throw new Error("Invalid character");
  }

  return tokens;
}

export function evaluateExpression(expression) {
  const tokens = tokenize(expression);
  const values = [];
  const operators = [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2, "u-": 3 };
  let expectsValue = true;

  const applyOperator = () => {
    const operator = operators.pop();
    if (operator === "u-") {
      const value = values.pop();
      if (value === undefined) throw new Error("Invalid expression");
      values.push(-value);
      return;
    }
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

    if (token === "%") {
      if (expectsValue) throw new Error("Invalid expression");
      values.push(values.pop() / 100);
      return;
    }

    if (expectsValue && token === "-") {
      operators.push("u-");
      return;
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

function isWrappedInParentheses(expression) {
  let depth = 0;
  for (let index = 0; index < expression.length; index += 1) {
    if (expression[index] === "(") depth += 1;
    if (expression[index] === ")") depth -= 1;
    if (depth === 0 && index < expression.length - 1) return false;
  }
  return depth === 0;
}

// Live preview under the typing line: "= 15" for "12+3", empty while the expression is incomplete or invalid.
// Uses the same evaluator as "=", but never records anything.
export function previewResult(expression, options) {
  try {
    const result = formatResult(evaluateExpression(expression), options);
    return result === expression.trim() ? "" : `= ${result}`; // a plain number is its own result
  } catch {
    return "";
  }
}

// Display font step by text length: the card is a fixed width, so longer text gets a smaller font
// (the thresholds fit a 300px card in the mono font; the CSS sizes are in styles.css, .display output[data-size]).
export function displayFontStep(text) {
  if (text.length <= 8) return "large";
  if (text.length <= 13) return "medium";
  return "small";
}

export function toggleSign(expression) {
  if (!expression) return expression;
  if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(expression)) {
    return expression.startsWith("-") ? expression.slice(1) : `-${expression}`;
  }
  if (expression.startsWith("-(") && isWrappedInParentheses(expression.slice(1))) {
    return expression.slice(2, -1);
  }
  return `-(${expression})`;
}

const DEFAULT_FORMAT_OPTIONS = Object.freeze({
  precision: 10,
  notation: "auto",
});

function normalizeFormatOptions(options = {}) {
  const precision = Number.isInteger(options.precision) && options.precision >= 0 && options.precision <= 20
    ? options.precision
    : DEFAULT_FORMAT_OPTIONS.precision;
  const notation = ["auto", "fixed", "scientific"].includes(options.notation)
    ? options.notation
    : DEFAULT_FORMAT_OPTIONS.notation;
  return { precision, notation, locale: options.locale };
}

export function formatResult(value, options = DEFAULT_FORMAT_OPTIONS) {
  if (!Number.isFinite(value)) throw new Error("Invalid result");
  const { precision, notation, locale } = normalizeFormatOptions(options);
  if (Object.is(value, -0)) value = 0;
  const absoluteValue = Math.abs(value);
  const useScientific = notation === "scientific"
    || (notation === "auto" && (absoluteValue >= 1e12 || (absoluteValue > 0 && absoluteValue < 1e-9)));

  if (useScientific) {
    const result = value.toExponential(precision).replace(/(\.\d*?[1-9])0+e/, "$1e").replace(/\.0+e/, "e");
    return locale ? new Intl.NumberFormat(locale === "browser" ? undefined : locale, { useGrouping: false, maximumFractionDigits: precision, notation: "scientific" }).format(value) : result;
  }
  if (notation === "fixed") {
    return locale ? new Intl.NumberFormat(locale === "browser" ? undefined : locale, { useGrouping: false, minimumFractionDigits: precision, maximumFractionDigits: precision }).format(value) : value.toFixed(precision);
  }
  if (Number.isInteger(value)) return locale ? new Intl.NumberFormat(locale === "browser" ? undefined : locale, { useGrouping: false }).format(value) : String(value);
  const rounded = String(Number(value.toFixed(precision)));
  return locale ? new Intl.NumberFormat(locale === "browser" ? undefined : locale, { useGrouping: false, maximumFractionDigits: precision }).format(Number(rounded)) : rounded;
}
