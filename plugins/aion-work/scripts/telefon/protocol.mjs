// AION w kieszeni, protocol v1: the phone and this computer talk through a
// public Supabase Realtime channel that only relays ciphertext. The app's
// twin lives in apps/mobile/src/lib/work-phone/protocol.ts; keep them in step.
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from "node:crypto";

export const PROTOCOL_VERSION = 1;
export const PHONE_TO_HOST = "p2h";
export const HOST_TO_PHONE = "h2p";
export const MAX_CLOCK_SKEW_MS = 10 * 60 * 1000;
export const MAX_PROMPT_CHARS = 8000;
const KEY_CHARS = 43;
const NONCE_BYTES = 12;
const MAX_ENVELOPE_CHARS = 200_000;

export const ENVIRONMENTS = {
  prod: {
    ref: "vzdryaqwlddxrghjdgkb",
    key: "sb_publishable_HuygYdLNnao5rQbq4ODLKg_d4Qu2Uv3",
  },
  dev: {
    ref: "truwtonrkkmhzuzcpman",
    key: "sb_publishable_nAmaF3gpSzTqofMPJKR9Rg_vJOZaLnJ",
  },
};

export const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
export const unb64 = (text) => Buffer.from(text, "base64url");

export const topicFor = (channel) => `aion-work-phone:${channel}`;

export function generateKeys() {
  const { privateKey } = generateKeyPairSync("x25519");
  const { d, x } = privateKey.export({ format: "jwk" });
  return { d, x };
}

export function isPublicKey(value) {
  return (
    typeof value === "string" &&
    value.length === KEY_CHARS &&
    /^[A-Za-z0-9_-]+$/.test(value)
  );
}

/**
 * Both directions get their own key, bound to the channel, so a message
 * cannot be reflected back to its sender or replayed on another pairing.
 */
export function deriveKeys(ownKeys, peerPublic, channel) {
  const privateKey = createPrivateKey({
    key: { kty: "OKP", crv: "X25519", d: ownKeys.d, x: ownKeys.x },
    format: "jwk",
  });
  const publicKey = createPublicKey({
    key: { kty: "OKP", crv: "X25519", x: peerPublic },
    format: "jwk",
  });
  const shared = diffieHellman({ privateKey, publicKey });
  if (shared.every((byte) => byte === 0)) throw new Error("weak_key");
  const salt = unb64(channel);
  const derive = (info) =>
    Buffer.from(
      hkdfSync("sha256", shared, salt, `aion-work-phone/v1 ${info}`, 32),
    );
  return {
    [PHONE_TO_HOST]: derive(PHONE_TO_HOST),
    [HOST_TO_PHONE]: derive(HOST_TO_PHONE),
  };
}

const aadFor = (channel, event, phoneKey) =>
  Buffer.from(`${topicFor(channel)}|${event}|${phoneKey}`, "utf8");

export function seal({ keys, channel, event, phoneKey, message }) {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keys[event], nonce);
  cipher.setAAD(aadFor(channel, event, phoneKey));
  const body = Buffer.concat([
    cipher.update(JSON.stringify(message), "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return { v: PROTOCOL_VERSION, p: phoneKey, i: b64(nonce), d: b64(body) };
}

/** Returns the message, or null for anything that is not ours to read. */
export function open({ keys, channel, event, envelope }) {
  if (!isEnvelope(envelope)) return null;
  const body = unb64(envelope.d);
  const nonce = unb64(envelope.i);
  if (nonce.length !== NONCE_BYTES || body.length < 17) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", keys[event], nonce);
    decipher.setAAD(aadFor(channel, event, envelope.p));
    decipher.setAuthTag(body.subarray(body.length - 16));
    const plain = Buffer.concat([
      decipher.update(body.subarray(0, body.length - 16)),
      decipher.final(),
    ]);
    const message = JSON.parse(plain.toString("utf8"));
    return isMessage(message) ? message : null;
  } catch {
    return null;
  }
}

export function isEnvelope(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    value.v === PROTOCOL_VERSION &&
    isPublicKey(value.p) &&
    typeof value.i === "string" &&
    typeof value.d === "string" &&
    value.d.length <= MAX_ENVELOPE_CHARS
  );
}

function isMessage(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof value.type === "string" &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    value.id.length <= 64 &&
    Number.isFinite(value.ts)
  );
}

/** Drops replays and stale messages: each id is accepted once. */
// The host passes in the ids it saved, so a restart does not reopen them.
// An id is kept by its own timestamp, so only a clock moved back by more than
// the window can reopen it.
export function createReplayGuard(now = () => Date.now(), seen = new Map()) {
  return (message) => {
    const time = now();
    for (const [id, at] of seen)
      if (time - at > 2 * MAX_CLOCK_SKEW_MS) seen.delete(id);
    if (Math.abs(time - message.ts) > MAX_CLOCK_SKEW_MS) return false;
    if (seen.has(message.id)) return false;
    seen.set(message.id, message.ts);
    return true;
  };
}

export const newId = () => b64(randomBytes(12));

export function pairingLink({ ref, channel, hostKey, secret, hostName, agent }) {
  const params = new URLSearchParams({
    v: String(PROTOCOL_VERSION),
    r: ref,
    c: channel,
    k: hostKey,
    s: secret,
    h: hostName,
    a: agent,
  });
  return `aionmind://work-pair?${params}`;
}
