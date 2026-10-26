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

export function formatResult(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(10)));
}
