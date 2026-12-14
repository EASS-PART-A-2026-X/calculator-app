import test from "node:test";
import assert from "node:assert/strict";
import { displayFontStep, evaluateExpression, formatResult, previewResult, toggleSign } from "./calculator.js";

test("supports postfix percentages", () => {
  assert.equal(evaluateExpression("50%"), 0.5);
  assert.equal(evaluateExpression("200 * 10%"), 20);
  assert.equal(evaluateExpression("(20 + 30)%"), 0.5);
  assert.throws(() => evaluateExpression("%5"), /Invalid expression/);
});

test("toggles the sign of numbers and whole expressions", () => {
  assert.equal(toggleSign("5"), "-5");
  assert.equal(toggleSign("-5"), "5");
  assert.equal(toggleSign("2+3"), "-(2+3)");
  assert.equal(toggleSign("-(2+3)"), "2+3");
  assert.equal(toggleSign("-(1)+(2)"), "-(-(1)+(2))");
  assert.equal(evaluateExpression(toggleSign("2+3")), -5);
  assert.equal(toggleSign(""), "");
});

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

test("formats results with deterministic precision and notation", () => {
  assert.equal(formatResult(1.23456, { precision: 2, notation: "auto" }), "1.23");
  assert.equal(formatResult(1.2, { precision: 3, notation: "fixed" }), "1.200");
  assert.equal(formatResult(123456, { precision: 2, notation: "scientific" }), "1.23e+5");
  assert.equal(formatResult(0.00000000012, { precision: 2, notation: "auto" }), "1.2e-10");
  assert.equal(formatResult(-0, { precision: 2, notation: "fixed" }), "0.00");
  assert.throws(() => formatResult(Number.NaN), /Invalid result/);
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

test("display font steps down as the text gets longer", () => {
  assert.equal(displayFontStep(""), "large");
  assert.equal(displayFontStep("12345678"), "large");
  assert.equal(displayFontStep("123456789"), "medium");
  assert.equal(displayFontStep("1234567890123"), "medium");
  assert.equal(displayFontStep("12345678901234"), "small");
  assert.equal(displayFontStep("3.1633747901E12".repeat(10)), "small");
});

test("previews the result only for a complete, valid expression", () => {
  assert.equal(previewResult("12+3"), "= 15");
  assert.equal(previewResult("12+"), "");
  assert.equal(previewResult("(1+2"), "");
  assert.equal(previewResult("5/0"), "");
  assert.equal(previewResult(""), "");
  assert.equal(previewResult("15"), ""); // a plain number is its own result
  assert.equal(previewResult("1/3", { precision: 4, notation: "auto" }), "= 0.3333");
});
