export const DEFAULT_PREFERENCES = Object.freeze({
  autoClearAfterEquals: false,
  compactKeypad: false,
  tactileFeedback: false,
  precision: 10,
  notation: "auto",
  locale: "browser",
});

const STORAGE_KEY = "calculator.preferences.v1";

function normalizePrecision(value) {
  return Number.isInteger(value) && value >= 0 && value <= 20 ? value : DEFAULT_PREFERENCES.precision;
}

function normalizeNotation(value) {
  return ["auto", "fixed", "scientific"].includes(value) ? value : DEFAULT_PREFERENCES.notation;
}

function normalizeLocale(value) {
  return ["browser", "en", "de"].includes(value) ? value : DEFAULT_PREFERENCES.locale;
}

export function loadPreferences(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || "{}");
    return {
      ...DEFAULT_PREFERENCES,
      autoClearAfterEquals: parsed.autoClearAfterEquals === true,
      compactKeypad: parsed.compactKeypad === true,
      tactileFeedback: parsed.tactileFeedback === true,
      precision: normalizePrecision(parsed.precision),
      notation: normalizeNotation(parsed.notation),
      locale: normalizeLocale(parsed.locale),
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
    precision: normalizePrecision(preferences.precision),
    notation: normalizeNotation(preferences.notation),
    locale: normalizeLocale(preferences.locale),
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
