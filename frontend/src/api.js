// Small client for the backend API. All calls go to same-origin /api (proxied to the backend).

const BASE = "/api";
const TIMEOUT_MS = 8000;

// kind: "network" | "validation" | "not_found" | "server"
export class ApiError extends Error {
  constructor(kind, message, fieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.fieldErrors = fieldErrors; // { fieldName: "message" } for validation errors
  }
}

// FastAPI 422 body: { detail: [{ loc: ["body", "b"], msg: "..." }, ...] }
export function parseFieldErrors(detail) {
  const fields = {};
  if (!Array.isArray(detail)) return fields;
  for (const item of detail) {
    const last = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : undefined;
    const name = typeof last === "string" && last !== "body" ? last : "form";
    if (!(name in fields)) fields[name] = String(item.msg ?? "Invalid value").replace(/^Value error, /, "");
  }
  return fields;
}

async function errorFromResponse(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    // body is not JSON; keep null
  }
  if (response.status === 422) {
    return new ApiError("validation", "Some values are invalid.", parseFieldErrors(body?.detail));
  }
  if (response.status === 404) return new ApiError("not_found", "Not found.");
  const detail = typeof body?.detail === "string" ? body.detail : `Server error (${response.status}).`;
  return new ApiError("server", detail);
}

export async function request(path, options = {}, fetchImpl = globalThis.fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetchImpl(`${BASE}${path}`, {
      ...options,
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError("network", "Server unreachable.");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw await errorFromResponse(response);
  if (response.status === 204) return null;
  return response.json();
}

export function listCalculations(fetchImpl) {
  return request("/calculations", {}, fetchImpl);
}

export function getCalculation(id, fetchImpl) {
  return request(`/calculations/${id}`, {}, fetchImpl);
}

export function createCalculation(data, fetchImpl) {
  return request("/calculations", { method: "POST", body: JSON.stringify(data) }, fetchImpl);
}

export function updateCalculation(id, changes, fetchImpl) {
  return request(`/calculations/${id}`, { method: "PATCH", body: JSON.stringify(changes) }, fetchImpl);
}

export function deleteCalculation(id, fetchImpl) {
  return request(`/calculations/${id}`, { method: "DELETE" }, fetchImpl);
}
