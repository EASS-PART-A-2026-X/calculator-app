// A random id that tells the backend which browser saved which calculations (header X-Client-Id).
// It is not a login: it is a secret this browser keeps. Whoever knows it can use those rows.
// It is sent only to our own /api, never to PostHog.

const KEY = "calculato.clientId";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let fallbackId = null; // used for the life of the page when storage is blocked (e.g. private mode)

function defaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function isClientId(value) {
  return typeof value === "string" && UUID_V4.test(value);
}

// crypto.randomUUID only exists in secure contexts (https, localhost); a plain-http LAN address
// has only getRandomValues, so build a version 4 id from 16 random bytes ourselves.
export function createClientId(cryptoImpl = globalThis.crypto) {
  if (typeof cryptoImpl.randomUUID === "function") return cryptoImpl.randomUUID();
  const bytes = cryptoImpl.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getClientId(storage = defaultStorage(), cryptoImpl = globalThis.crypto) {
  try {
    const stored = storage.getItem(KEY);
    if (isClientId(stored)) return stored.toLowerCase();
    const id = createClientId(cryptoImpl);
    storage.setItem(KEY, id);
    return id;
  } catch {
    fallbackId ??= createClientId(cryptoImpl);
    return fallbackId;
  }
}
