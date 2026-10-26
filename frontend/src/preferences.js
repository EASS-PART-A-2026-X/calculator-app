export const DEFAULT_PREFERENCES = Object.freeze({
  autoClearAfterEquals: false,
  compactKeypad: false,
  tactileFeedback: false,
});

const STORAGE_KEY = "calculator.preferences.v1";

export function loadPreferences(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || "{}");
    return {
      ...DEFAULT_PREFERENCES,
      autoClearAfterEquals: parsed.autoClearAfterEquals === true,
      compactKeypad: parsed.compactKeypad === true,
      tactileFeedback: parsed.tactileFeedback === true,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(preferences, storage = globalThis.localStorage) {
  const safe = {
    autoClearAfterEquals: preferences.autoClearAfterEquals === true,
    compactKeypad: preferences.compactKeypad === true,
    tactileFeedback: preferences.tactileFeedback === true,
  };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Private browsing and disabled storage must not break the calculator.
  }
  return safe;
}

export function resetPreferences(storage = globalThis.localStorage) {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Treat unavailable storage as an empty preference store.
  }
  return { ...DEFAULT_PREFERENCES };
}
