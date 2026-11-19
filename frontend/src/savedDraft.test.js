import test from "node:test";
import assert from "node:assert/strict";
import {
  changedFields,
  clearSavedDraft,
  EMPTY_FORM,
  formToPayload,
  loadSavedDraft,
  saveSavedDraft,
} from "./savedDraft.js";

function memoryStorage() {
  const values = {};
  return {
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => {
      values[key] = String(value);
    },
    removeItem: (key) => {
      delete values[key];
    },
  };
}

test("draft round-trips and clears", () => {
  const storage = memoryStorage();
  saveSavedDraft({ a: "1", operation: "divide", b: "0" }, storage);
  assert.deepEqual(loadSavedDraft(storage), { a: "1", operation: "divide", b: "0" });
  clearSavedDraft(storage);
  assert.deepEqual(loadSavedDraft(storage), EMPTY_FORM);
});

test("corrupt or missing draft falls back to an empty form", () => {
  const storage = memoryStorage();
  storage.setItem("saved-calculation-draft", "{not json");
  assert.deepEqual(loadSavedDraft(storage), EMPTY_FORM);
  assert.deepEqual(loadSavedDraft(null), EMPTY_FORM);
});

test("unavailable storage never throws", () => {
  const broken = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(loadSavedDraft(broken), EMPTY_FORM);
  saveSavedDraft(EMPTY_FORM, broken);
  clearSavedDraft(broken);
});

test("formToPayload converts text to numbers", () => {
  assert.deepEqual(formToPayload({ a: "2.5", operation: "multiply", b: " 4 " }), {
    values: { operation: "multiply", a: 2.5, b: 4 },
  });
});

test("formToPayload reports empty and non-numeric fields", () => {
  assert.deepEqual(formToPayload({ a: "", operation: "add", b: "abc" }).errors, {
    a: "Enter a number",
    b: "Enter a number",
  });
});

test("changedFields keeps only what differs", () => {
  const saved = { operation: "add", a: 1, b: 2, result: 3 };
  assert.deepEqual(changedFields(saved, { operation: "add", a: 1, b: 5 }), { b: 5 });
  assert.deepEqual(changedFields(saved, { operation: "add", a: 1, b: 2 }), {});
});
