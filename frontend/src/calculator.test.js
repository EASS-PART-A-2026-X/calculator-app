import test from "node:test";
import assert from "node:assert/strict";
import { evaluateExpression, formatResult } from "./calculator.js";

test("respects arithmetic precedence and parentheses", () => {
  assert.equal(evaluateExpression("2 + 3 * 4"), 14);
  assert.equal(evaluateExpression("(2 + 3) * 4"), 20);
});

test("supports decimals and unary negatives", () => {
  assert.equal(evaluateExpression("-2.5 * 4"), -10);
  assert.equal(evaluateExpression("2 * -3"), -6);
  assert.equal(evaluateExpression("12 / -3"), -4);
  assert.equal(formatResult(evaluateExpression("2 / 3")), "0.6666666667");
});

test("rejects division by zero and malformed expressions", () => {
  assert.throws(() => evaluateExpression("4 / 0"), /Cannot divide by zero/);
  assert.throws(() => evaluateExpression("2 +"), /Incomplete expression/);
  assert.throws(() => evaluateExpression("(2 + 3"), /Mismatched parentheses/);
});

test("rejects unsupported characters", () => {
  assert.throws(() => evaluateExpression("2 ** 3"), /Invalid expression/);
  assert.throws(() => evaluateExpression("2 + alert(1)"), /Invalid character/);
});
