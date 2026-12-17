import test from "node:test";
import assert from "node:assert/strict";
import { createClientId, getClientId, isClientId } from "./clientId.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
    data,
  };
}

const brokenStorage = {
  getItem() {
    throw new Error("storage blocked");
  },
  setItem() {
    throw new Error("storage blocked");
  },
};

test("creates a valid v4 id, stores it, and returns the same one next time", () => {
  const storage = memoryStorage();
  const first = getClientId(storage);
  assert.ok(isClientId(first));
  assert.equal(storage.data["calculato.clientId"], first);
  assert.equal(getClientId(storage), first);
});

test("a stored valid id is kept (and returned in lower case)", () => {
  const id = "3F2504E0-4F89-41D3-9A0C-0305E82C3301";
  assert.equal(getClientId(memoryStorage({ "calculato.clientId": id })), id.toLowerCase());
});

test("a junk stored value is replaced", () => {
  for (const junk of ["", "abc", "x".repeat(36), "3f2504e0-4f89-11d3-9a0c-0305e82c3301"]) {
    const storage = memoryStorage({ "calculato.clientId": junk });
    const id = getClientId(storage);
    assert.ok(isClientId(id), `replaced ${junk}`);
    assert.equal(storage.data["calculato.clientId"], id);
  }
});

test("works when storage throws: one id for the life of the page", () => {
  const first = getClientId(brokenStorage);
  assert.ok(isClientId(first));
  assert.equal(getClientId(brokenStorage), first);
  assert.equal(getClientId(null), first); // no storage at all
});

test("without crypto.randomUUID (plain http) a v4 id is built from getRandomValues", () => {
  const fakeCrypto = { getRandomValues: (bytes) => bytes.fill(0xff) };
  const id = createClientId(fakeCrypto);
  assert.equal(id, "ffffffff-ffff-4fff-bfff-ffffffffffff");
  assert.ok(isClientId(id));
  const zeros = createClientId({ getRandomValues: (bytes) => bytes.fill(0) });
  assert.equal(zeros, "00000000-0000-4000-8000-000000000000");
});

test("randomUUID is used when it exists", () => {
  assert.equal(createClientId({ randomUUID: () => "from-randomUUID" }), "from-randomUUID");
});

test("the real crypto gives different valid ids", () => {
  const a = createClientId();
  const b = createClientId();
  assert.ok(isClientId(a) && isClientId(b));
  assert.notEqual(a, b);
});
