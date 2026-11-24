import assert from "node:assert/strict";
import { test } from "node:test";
import { EVENTS, initAnalytics, track } from "./analytics.js";

test("no key: init does nothing and track is a safe no-op", async () => {
  let loaded = false;
  const started = await initAnalytics("", "", async () => {
    loaded = true;
    return { default: {} };
  });
  assert.equal(started, false);
  assert.equal(loaded, false); // the library is not even loaded
  assert.doesNotThrow(() => track(EVENTS.calculationCreated));
});

test("event names stay stable", () => {
  assert.deepEqual(Object.values(EVENTS), [
    "calculation_created",
    "calculation_updated",
    "calculation_deleted",
    "ai_parse_succeeded",
    "ai_parse_failed",
    "api_unreachable",
  ]);
});

test("with a key: init uses the default EU host and track forwards the event", async () => {
  const calls = [];
  const fake = {
    init: (key, options) => calls.push(["init", key, options.api_host]),
    capture: (name, props) => calls.push(["capture", name, props]),
  };
  assert.equal(await initAnalytics("phc_test", "", async () => ({ default: fake })), true);
  track(EVENTS.aiParseFailed, { kind: "server" });
  assert.deepEqual(calls, [
    ["init", "phc_test", "https://eu.i.posthog.com"],
    ["capture", "ai_parse_failed", { kind: "server" }],
  ]);
});
