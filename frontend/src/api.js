// Small client for the backend API. All calls go to same-origin /api (proxied to the backend).

import { EVENTS, track } from "./analytics.js";
import { getClientId } from "./clientId.js";
import { logRequest } from "./xray/xrayStore.js";

const BASE = "/api";
const TIMEOUT_MS = 8000;

// kind: "network" | "validation" | "not_found" | "server"
export class ApiError extends Error {
  constructor(kind, message, fieldErrors = {}, status = 0) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status; // HTTP status, 0 when there was no response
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
    // The AI endpoint sends a plain string detail ("I need exactly two numbers"); forms send detail[].
    const message = typeof body?.detail === "string" ? body.detail : "Some values are invalid.";
    return new ApiError("validation", message, parseFieldErrors(body?.detail), 422);
  }
  if (response.status === 404) return new ApiError("not_found", "Not found.", {}, 404);
  const detail = typeof body?.detail === "string" ? body.detail : `Server error (${response.status}).`;
  return new ApiError("server", detail, {}, response.status);
}

export async function request(path, options = {}, fetchImpl = globalThis.fetch) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const method = options.method || "GET";
  const started = Date.now();
  // Every call is also written to X-ray's network log (status "ERR" / "TIMEOUT" when no response).
  const log = (status) => logRequest({ method, path: `${BASE}${path}`, status, ms: Date.now() - started, at: started });
  let response;
  try {
    response = await fetchImpl(`${BASE}${path}`, {
      ...options,
      // X-Client-Id tells the backend whose saved calculations these are (see clientId.js).
      headers: { "X-Client-Id": getClientId(), ...(options.body ? { "Content-Type": "application/json" } : {}) },
      signal: controller.signal,
    });
  } catch {
    log(timedOut ? "TIMEOUT" : "ERR");
    track(EVENTS.apiUnreachable);
    throw new ApiError("network", "Server unreachable.");
  } finally {
    clearTimeout(timer);
  }
  log(response.status);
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

// Ask the AI to read a sentence. Returns { operation, a, b, explanation }.
export function parseText(text, fetchImpl) {
  return request("/ai/parse", { method: "POST", body: JSON.stringify({ text }) }, fetchImpl);
}

// Is the backend answering? Used by the status pill and footer. It is deliberately NOT built on
// request(): a failed poll must not fire the `api_unreachable` analytics event.
export async function checkHealth(fetchImpl = globalThis.fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(`${BASE}/health`, { signal: controller.signal });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
