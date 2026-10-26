const MESSAGES = {
  en: {
    ready: "Ready",
    readyMessage: "Ready to calculate",
    saved: "Saved",
    savedMessage: "Calculation saved in this session",
    offline: "Offline",
    offlineMessage: "Calculations still work offline",
    error: "Error",
    invalidNumber: "Invalid number",
    invalidCharacter: "Invalid character",
    invalidExpression: "Invalid expression",
    incompleteExpression: "Incomplete expression",
    mismatchedParentheses: "Mismatched parentheses",
    cannotDivideByZero: "Cannot divide by zero",
    invalidResult: "Invalid result",
    "Restoring your calculator…": "Restoring your calculator…",
    "Ready to calculate.": "Ready to calculate.",
    "Calculation saved to this session.": "Calculation saved to this session.",
    "Offline mode. Calculations still work on this device.": "Offline mode. Calculations still work on this device.",
    "Some services are unavailable. You can keep calculating locally.": "Some services are unavailable. You can keep calculating locally.",
    "Something went wrong. Check the expression and try again.": "Something went wrong. Check the expression and try again.",
  },
  de: {
    ready: "Bereit",
    readyMessage: "Bereit für eine Berechnung",
    saved: "Gespeichert",
    savedMessage: "Berechnung in dieser Sitzung gespeichert",
    offline: "Offline",
    offlineMessage: "Berechnungen funktionieren weiterhin offline",
    error: "Fehler",
    invalidNumber: "Ungültige Zahl",
    invalidCharacter: "Ungültiges Zeichen",
    invalidExpression: "Ungültiger Ausdruck",
    incompleteExpression: "Unvollständiger Ausdruck",
    mismatchedParentheses: "Nicht passende Klammern",
    cannotDivideByZero: "Division durch null nicht möglich",
    invalidResult: "Ungültiges Ergebnis",
    "Restoring your calculator…": "Taschenrechner wird wiederhergestellt …",
    "Ready to calculate.": "Bereit für eine Berechnung.",
    "Calculation saved to this session.": "Berechnung in dieser Sitzung gespeichert.",
    "Offline mode. Calculations still work on this device.": "Offline-Modus. Berechnungen funktionieren weiterhin auf diesem Gerät.",
    "Some services are unavailable. You can keep calculating locally.": "Einige Dienste sind nicht verfügbar. Sie können lokal weiterrechnen.",
    "Something went wrong. Check the expression and try again.": "Etwas ist schiefgelaufen. Prüfen Sie den Ausdruck und versuchen Sie es erneut.",
  },
};

export const SUPPORTED_LOCALES = Object.freeze(["browser", "en", "de"]);

export function resolveLocale(locale = "browser", browserLocale = globalThis.navigator?.language) {
  if (locale !== "browser" && SUPPORTED_LOCALES.includes(locale)) return locale;
  return String(browserLocale || "en").toLowerCase().startsWith("de") ? "de" : "en";
}

export function translate(key, locale = "browser") {
  const messages = MESSAGES[resolveLocale(locale)];
  return messages[key] || MESSAGES.en[key] || key;
}

export function localizeError(error, locale = "browser") {
  const keys = {
    "Invalid number": "invalidNumber",
    "Invalid character": "invalidCharacter",
    "Invalid expression": "invalidExpression",
    "Incomplete expression": "incompleteExpression",
    "Mismatched parentheses": "mismatchedParentheses",
    "Cannot divide by zero": "cannotDivideByZero",
    "Invalid result": "invalidResult",
  };
  return translate(keys[error?.message] || error?.message, locale);
}

export function normalizeLocalizedInput(input, locale = "browser") {
  const resolved = resolveLocale(locale);
  let value = String(input).replace(/\s/g, "");
  if (resolved === "de") value = value.replace(/\./g, "").replace(",", ".");
  if (resolved === "en") value = value.replace(/,/g, "");
  return value;
}

export function formatLocalizedNumber(value, locale = "browser", options = {}) {
  const resolved = resolveLocale(locale);
  return new Intl.NumberFormat(resolved, {
    useGrouping: false,
    maximumFractionDigits: options.maximumFractionDigits ?? 20,
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    ...(options.notation ? { notation: options.notation } : {}),
  }).format(value);
}

export function exportCanonicalHistory(history, locale = "browser") {
  return JSON.stringify({
    schema: "calculator-history.v1",
    locale: resolveLocale(locale),
    entries: history.map(({ expression, value }) => ({ expression, value })),
  });
}
