import test from "node:test";
import assert from "node:assert/strict";
import { exportCanonicalHistory, localizeError, normalizeLocalizedInput, translate } from "./i18n.js";

test("supports contrasting decimal separators without changing canonical input", () => {
  assert.equal(normalizeLocalizedInput("1.234,5", "de"), "1234.5");
  assert.equal(normalizeLocalizedInput("1,234.5", "en"), "1234.5");
});

test("translates parser errors", () => {
  assert.equal(localizeError(new Error("Cannot divide by zero"), "de"), "Division durch null nicht möglich");
  assert.equal(translate("ready", "de"), "Bereit");
});

test("exports a deterministic canonical history schema", () => {
  assert.equal(
    exportCanonicalHistory([{ expression: "1.5+2", value: 3.5 }], "de"),
    '{"schema":"calculator-history.v1","locale":"de","entries":[{"expression":"1.5+2","value":3.5}]}',
  );
});
