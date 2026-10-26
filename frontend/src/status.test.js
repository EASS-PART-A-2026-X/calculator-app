import test from "node:test";
import assert from "node:assert/strict";
import { getStatus, STATUS_CONFIG, STATUS_TRANSITIONS } from "./status.js";

test("defines accessible copy for every supported status", () => {
  for (const status of ["loading", "ready", "saved", "offline", "degraded", "error"]) {
    const result = getStatus(status);
    assert.equal(result.label, STATUS_CONFIG[status].label);
    assert.ok(result.message);
  }
});

test("allows a loading state to resolve instead of spinning forever", () => {
  assert.deepEqual(STATUS_TRANSITIONS.loading, ["ready", "offline", "error"]);
});

test("supports actionable error details without losing the status label", () => {
  assert.deepEqual(getStatus("error", "Cannot divide by zero."), {
    label: "Error",
    message: "Cannot divide by zero.",
  });
});
