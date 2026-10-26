import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFERENCES, loadPreferences, resetPreferences, savePreferences } from "./preferences.js";

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("preferences use safe defaults and persist only known values", () => {
  const store = storage();
  assert.deepEqual(loadPreferences(store), DEFAULT_PREFERENCES);
  savePreferences({ autoClearAfterEquals: true, compactKeypad: true, tactileFeedback: "yes", extra: "ignored" }, store);
  assert.deepEqual(loadPreferences(store), {
    autoClearAfterEquals: true,
    compactKeypad: true,
    tactileFeedback: false,
    precision: 10,
    notation: "auto",
    locale: "browser",
  });
});

test("malformed or unavailable storage falls back to defaults", () => {
  const store = { getItem: () => "{", setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
  assert.deepEqual(loadPreferences(store), DEFAULT_PREFERENCES);
  assert.deepEqual(savePreferences({ autoClearAfterEquals: true }, store), {
    autoClearAfterEquals: true,
    compactKeypad: false,
    tactileFeedback: false,
    precision: 10,
    notation: "auto",
    locale: "browser",
  });
  assert.deepEqual(resetPreferences(store), DEFAULT_PREFERENCES);
});
