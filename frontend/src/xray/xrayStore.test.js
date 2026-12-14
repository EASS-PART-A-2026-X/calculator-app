import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { getSnapshot, isOn, logEvent, logRequest, reportState, resetXray, setOn, subscribe } from "./xrayStore.js";

beforeEach(() => resetXray());

test("logRequest keeps only the last 30, newest first", () => {
  for (let i = 1; i <= 35; i++) logRequest({ method: "GET", path: `/api/${i}`, status: 200, ms: 1 });
  const { requests } = getSnapshot();
  assert.equal(requests.length, 30);
  assert.equal(requests[0].path, "/api/35");
  assert.equal(requests[29].path, "/api/6");
});

test("reportState stores the latest state per component and ignores repeats", () => {
  let calls = 0;
  subscribe(() => calls++);
  reportState("AskAi", "ready");
  reportState("AskAi", "ready"); // same: no notification
  reportState("AskAi", "asking");
  reportState("History", "ready", "3 items");
  assert.equal(calls, 3);
  assert.deepEqual(getSnapshot().states.AskAi, { state: "asking", detail: undefined });
  assert.equal(getSnapshot().states.History.detail, "3 items");
});

test("logEvent records name and props, keeping the last 30", () => {
  logEvent("ai_parse_failed", { kind: "server" });
  for (let i = 0; i < 40; i++) logEvent(`e${i}`);
  const { events } = getSnapshot();
  assert.equal(events.length, 30);
  assert.equal(events[0].name, "e39");
});

test("setOn flips the flag and notifies subscribers; unsubscribe stops them", () => {
  let calls = 0;
  const off = subscribe(() => calls++);
  assert.equal(isOn(), false);
  setOn(true);
  assert.equal(isOn(), true);
  off();
  setOn(false);
  assert.equal(calls, 1);
});

test("the snapshot object changes on every write (React compares by identity)", () => {
  const before = getSnapshot();
  logEvent("x");
  assert.notEqual(getSnapshot(), before);
});
