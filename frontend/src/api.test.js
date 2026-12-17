import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiError,
  checkHealth,
  createCalculation,
  deleteCalculation,
  getCalculation,
  listCalculations,
  parseText,
  parseFieldErrors,
  updateCalculation,
} from "./api.js";
import { getClientId, isClientId } from "./clientId.js";
import { getSnapshot, resetXray } from "./xray/xrayStore.js";

function fakeFetch(status, body) {
  const calls = [];
  const impl = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (body === undefined) throw new Error("no body");
        return body;
      },
    };
  };
  impl.calls = calls;
  return impl;
}

test("every /api call sends the same valid X-Client-Id (GET, POST, PATCH, DELETE, AI)", async () => {
  const f = fakeFetch(200, {});
  await listCalculations(f);
  await getCalculation(1, f);
  await createCalculation({ operation: "add", a: 1, b: 2 }, f);
  await updateCalculation(1, { a: 5 }, f);
  await deleteCalculation(1, f);
  await parseText("1 plus 2", f);
  assert.equal(f.calls.length, 6);
  const id = f.calls[0].options.headers["X-Client-Id"];
  assert.ok(isClientId(id));
  assert.equal(id, getClientId());
  for (const call of f.calls) assert.equal(call.options.headers["X-Client-Id"], id);
  assert.equal(f.calls[0].options.headers["Content-Type"], undefined); // no body, no content type
  assert.equal(f.calls[2].options.headers["Content-Type"], "application/json");
});

test("checkHealth sends no client id", async () => {
  const f = fakeFetch(200, {});
  await checkHealth(f);
  assert.equal(f.calls[0].options.headers, undefined);
});

test("listCalculations GETs /api/calculations", async () => {
  const f = fakeFetch(200, [{ id: 1 }]);
  assert.deepEqual(await listCalculations(f), [{ id: 1 }]);
  assert.equal(f.calls[0].url, "/api/calculations");
});

test("getCalculation GETs one item", async () => {
  const f = fakeFetch(200, { id: 3 });
  await getCalculation(3, f);
  assert.equal(f.calls[0].url, "/api/calculations/3");
});

test("createCalculation POSTs a JSON body", async () => {
  const f = fakeFetch(201, { id: 1 });
  await createCalculation({ operation: "add", a: 1, b: 2 }, f);
  assert.equal(f.calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { operation: "add", a: 1, b: 2 });
  assert.equal(f.calls[0].options.headers["Content-Type"], "application/json");
});

test("updateCalculation PATCHes only the given fields", async () => {
  const f = fakeFetch(200, { id: 2 });
  await updateCalculation(2, { b: 9 }, f);
  assert.equal(f.calls[0].options.method, "PATCH");
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { b: 9 });
});

test("deleteCalculation returns null on 204", async () => {
  const f = fakeFetch(204);
  assert.equal(await deleteCalculation(2, f), null);
  assert.equal(f.calls[0].options.method, "DELETE");
});

test("network failure -> kind network", async () => {
  const f = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(listCalculations(f), (e) => e instanceof ApiError && e.kind === "network");
});

test("timeout aborts the request -> kind network", async () => {
  const f = (url, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new Error("aborted")));
    });
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn) => realSetTimeout(fn, 0); // make the 8s timeout fire immediately
  try {
    await assert.rejects(listCalculations(f), (e) => e.kind === "network");
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
});

test("404 -> kind not_found", async () => {
  const f = fakeFetch(404, { detail: "Calculation not found" });
  await assert.rejects(getCalculation(9, f), (e) => e.kind === "not_found");
});

test("503 -> kind server, string detail used as the message", async () => {
  const f = fakeFetch(503, { detail: "AI unavailable" });
  await assert.rejects(listCalculations(f), (e) => e.kind === "server" && e.message === "AI unavailable");
});

test("500 with a non-JSON body still gives kind server", async () => {
  const f = fakeFetch(500, undefined);
  await assert.rejects(listCalculations(f), (e) => e.kind === "server");
});

test("422 -> kind validation with per-field messages", async () => {
  const f = fakeFetch(422, {
    detail: [
      { loc: ["body", "b"], msg: "Division by zero is not allowed" },
      { loc: ["body", "operation"], msg: "Input should be 'add'" },
    ],
  });
  await assert.rejects(createCalculation({}, f), (e) => {
    assert.equal(e.kind, "validation");
    assert.equal(e.fieldErrors.b, "Division by zero is not allowed");
    assert.equal(e.fieldErrors.operation, "Input should be 'add'");
    return true;
  });
});

test("parseFieldErrors keeps the first message per field and ignores bad input", () => {
  assert.deepEqual(parseFieldErrors([{ loc: ["body", "a"], msg: "x" }, { loc: ["body", "a"], msg: "y" }]), { a: "x" });
  assert.deepEqual(parseFieldErrors([{ loc: ["body"], msg: "Value error, cannot divide by zero" }]), { form: "cannot divide by zero" });
  assert.deepEqual(parseFieldErrors("nope"), {});
  assert.deepEqual(parseFieldErrors([{ loc: [], msg: "m" }]), { form: "m" });
});

test("parseText POSTs the sentence to /api/ai/parse", async () => {
  const body = { operation: "add", a: 2, b: 3, explanation: "2 + 3 = 5" };
  const f = fakeFetch(200, body);
  assert.deepEqual(await parseText("add 2 and 3", f), body);
  assert.equal(f.calls[0].url, "/api/ai/parse");
  assert.equal(f.calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(f.calls[0].options.body), { text: "add 2 and 3" });
});

test("AI 503 -> kind server with status 503 and the backend's message", async () => {
  const f = fakeFetch(503, { detail: "AI assistant unavailable: down" });
  await assert.rejects(parseText("x", f), (e) => e.kind === "server" && e.status === 503 && /unavailable/.test(e.message));
});

test("AI 422 with a string detail keeps the AI's message", async () => {
  const f = fakeFetch(422, { detail: "I need exactly two numbers." });
  await assert.rejects(parseText("hello", f), (e) => e.kind === "validation" && e.message === "I need exactly two numbers.");
});

test("checkHealth is true on 200, false on an error status or a network failure", async () => {
  assert.equal(await checkHealth(fakeFetch(200, { status: "ok" })), true);
  assert.equal(await checkHealth(fakeFetch(500, {})), false);
  assert.equal(await checkHealth(() => Promise.reject(new TypeError("down"))), false);
});

test("every request is written to the X-ray network log (status, ERR for network failures)", async () => {
  resetXray();
  await createCalculation({ operation: "add", a: 1, b: 2 }, fakeFetch(201, { id: 1 }));
  await assert.rejects(listCalculations(() => Promise.reject(new TypeError("down"))));
  const [failed, created] = getSnapshot().requests;
  assert.equal(created.method, "POST");
  assert.equal(created.path, "/api/calculations");
  assert.equal(created.status, 201);
  assert.equal(failed.status, "ERR");
});
