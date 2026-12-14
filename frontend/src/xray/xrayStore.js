// X-ray mode's data: a tiny store with no library. Components, api.js and analytics.js write into it;
// only the inspector panel reads it. Recording is cheap (small bounded lists) and happens even
// while X-ray is off, so switching it on shows what just happened. Rendering and subscribing
// happen only while it is on.

const KEY = "calculator-xray";
const MAX = 30; // keep the last 30 requests and events

function readOn() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false; // no localStorage (tests, private mode)
  }
}

let on = readOn();
let data = { requests: [], states: {}, events: [] }; // replaced, never mutated: React compares by identity
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getSnapshot = () => data;
export const isOn = () => on;

export function setOn(value) {
  on = Boolean(value);
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // not persisted; still works for this page view
  }
  emit();
}

// status is a number, or "ERR" (network error) / "TIMEOUT".
export function logRequest({ method, path, status, ms, at = Date.now() }) {
  data = { ...data, requests: [{ method, path, status, ms, at }, ...data.requests].slice(0, MAX) };
  emit();
}

export function reportState(component, state, detail) {
  const current = data.states[component];
  if (current && current.state === state && current.detail === detail) return; // nothing changed
  data = { ...data, states: { ...data.states, [component]: { state, detail } } };
  emit();
}

export function logEvent(name, props, at = Date.now()) {
  data = { ...data, events: [{ name, props, at }, ...data.events].slice(0, MAX) };
  emit();
}

// For tests only.
export function resetXray() {
  data = { requests: [], states: {}, events: [] };
  on = false;
  listeners.clear();
}
