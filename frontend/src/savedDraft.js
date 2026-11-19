// Helpers for the "Saved calculations" form: draft storage and form -> API payload conversion.

const DRAFT_KEY = "saved-calculation-draft";

export const EMPTY_FORM = { a: "", operation: "add", b: "" };

function defaultStorage() {
  try {
    return globalThis.sessionStorage;
  } catch {
    return null;
  }
}

export function loadSavedDraft(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(DRAFT_KEY);
    if (!raw) return { ...EMPTY_FORM };
    const data = JSON.parse(raw);
    return {
      a: typeof data.a === "string" ? data.a : "",
      operation: typeof data.operation === "string" ? data.operation : "add",
      b: typeof data.b === "string" ? data.b : "",
    };
  } catch {
    return { ...EMPTY_FORM };
  }
}

export function saveSavedDraft(form, storage = defaultStorage()) {
  try {
    storage?.setItem(DRAFT_KEY, JSON.stringify(form));
  } catch {
    // storage may be full or blocked; the draft is a convenience only
  }
}

export function clearSavedDraft(storage = defaultStorage()) {
  try {
    storage?.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

// Turns the text form into the API body. Returns { values } or { errors } (per field).
export function formToPayload(form) {
  const errors = {};
  const numbers = {};
  for (const field of ["a", "b"]) {
    const text = String(form[field]).trim();
    const value = Number(text);
    if (text === "" || !Number.isFinite(value)) errors[field] = "Enter a number";
    else numbers[field] = value;
  }
  if (Object.keys(errors).length) return { errors };
  return { values: { operation: form.operation, ...numbers } };
}

// PATCH body with only the fields that differ from the saved item.
export function changedFields(original, values) {
  const changes = {};
  for (const key of ["operation", "a", "b"]) {
    if (original[key] !== values[key]) changes[key] = values[key];
  }
  return changes;
}

export const OPERATION_SYMBOLS = { add: "+", subtract: "−", multiply: "×", divide: "÷" };
