import assert from "node:assert/strict";
import { test } from "node:test";
import { EVENTS, initAnalytics, track } from "./analytics.js";
import { getSnapshot, resetXray } from "./xray/xrayStore.js";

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

test("PostHog is set up for privacy: masked text, no recording, no cookie", async () => {
  let options;
  const fake = { init: (key, given) => (options = given), capture: () => {} };
  await initAnalytics("phc_test", "", async () => ({ default: fake }));
  assert.equal(options.mask_all_text, true);
  assert.equal(options.mask_all_element_attributes, true);
  assert.equal(options.disable_session_recording, true);
  assert.equal(options.persistence, "localStorage");
  assert.equal(options.autocapture, true);
  assert.equal(options.capture_pageview, true);
});

test("X-ray sees every event, even when PostHog has no key", () => {
  resetXray();
  track(EVENTS.aiParseFailed, { kind: "server" });
  assert.deepEqual(getSnapshot().events[0].name, "ai_parse_failed");
  assert.deepEqual(getSnapshot().events[0].props, { kind: "server" });
});
