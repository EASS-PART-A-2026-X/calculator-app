import { logEvent } from "./xray/xrayStore.js";

// PostHog analytics. Sending is a no-op unless VITE_POSTHOG_KEY is set at build time,
// so tests, e2e and Docker Compose need no key. Events we send never carry typed text or personal data.

export const EVENTS = {
  calculationCreated: "calculation_created",
  calculationUpdated: "calculation_updated",
  calculationDeleted: "calculation_deleted",
  aiParseSucceeded: "ai_parse_succeeded",
  aiParseFailed: "ai_parse_failed",
  apiUnreachable: "api_unreachable",
};

let client = null; // the posthog object once initialised

// `loader` is replaceable so the test can use a fake instead of the real library.
export async function initAnalytics(key, host, loader = () => import("posthog-js")) {
  if (!key) return false;
  const { default: posthog } = await loader();
  posthog.init(key, {
    api_host: host || "https://eu.i.posthog.com",
    autocapture: true,
    capture_pageview: true,
    // Privacy: autocapture would send the text of clicked elements (e.g. "Delete 12 × 3 ..."), so mask it.
    // No session recording, and no cookie: the anonymous id lives in localStorage.
    mask_all_text: true,
    mask_all_element_attributes: true,
    disable_session_recording: true,
    persistence: "localStorage",
  });
  client = posthog;
  return true;
}

// Only event names plus (at most) {kind} are ever sent.
export function track(name, props) {
  logEvent(name, props); // X-ray shows every event, even when PostHog has no key
  if (client) client.capture(name, props);
}
