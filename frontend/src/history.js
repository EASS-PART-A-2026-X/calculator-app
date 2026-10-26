const STORAGE_KEY = "calculator.history.v1";
export const HISTORY_LIMIT = 5;

function isEntry(item) {
  return item && typeof item.expression === "string" && Number.isFinite(item.value);
}

export function loadHistory(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed)
      ? parsed.filter(isEntry).slice(0, HISTORY_LIMIT).map(({ expression, value }) => ({ expression, value }))
      : [];
  } catch {
    return [];
  }
}

export function saveHistory(history, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(history.filter(isEntry).slice(0, HISTORY_LIMIT)));
  } catch {
    // History persistence is best effort; calculations keep working without storage.
  }
}
