import test from "node:test";
import assert from "node:assert/strict";
import { HISTORY_LIMIT, loadHistory, saveHistory } from "./history.js";

function memoryStorage(initial = {}) {
  const values = { ...initial };
  return {
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => {
      values[key] = String(value);
    },
  };
}

test("round-trips history entries", () => {
  const storage = memoryStorage();
  saveHistory([{ expression: "2+2", value: 4 }], storage);
  assert.deepEqual(loadHistory(storage), [{ expression: "2+2", value: 4 }]);
});

test("caps stored history and drops invalid entries", () => {
  const storage = memoryStorage();
  const entries = Array.from({ length: HISTORY_LIMIT + 3 }, (_, index) => ({ expression: `${index}`, value: index }));
  saveHistory([{ expression: 1, value: "x" }, ...entries], storage);
  assert.equal(loadHistory(storage).length, HISTORY_LIMIT);
});

test("recovers from corrupt or unavailable storage", () => {
  assert.deepEqual(loadHistory(memoryStorage({ "calculator.history.v1": "{oops" })), []);
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.deepEqual(loadHistory(broken), []);
  assert.doesNotThrow(() => saveHistory([{ expression: "1", value: 1 }], broken));
});
