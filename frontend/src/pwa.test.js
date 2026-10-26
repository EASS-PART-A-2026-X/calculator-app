import test from "node:test";
import assert from "node:assert/strict";
import { loadDraft, saveDraft } from "./pwa.js";

test("draft storage preserves and clears an in-progress expression", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };

  saveDraft("12+3", storage);
  assert.equal(loadDraft(storage), "12+3");
  saveDraft("", storage);
  assert.equal(loadDraft(storage), "");
});

test("draft storage tolerates unavailable browser storage", () => {
  const storage = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: () => { throw new Error("blocked"); },
  };
  assert.equal(loadDraft(storage), "");
  assert.doesNotThrow(() => saveDraft("5", storage));
});
