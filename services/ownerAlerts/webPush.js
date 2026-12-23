// Standard web push with nothing but node:crypto (the platform server has no npm packages): the message is sealed for
// one browser (RFC 8291, aes128gcm) and signed with the platform's own key pair (RFC 8292, VAPID). Free, and no app store.
import { createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from "node:crypto";

const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
const bytes = (text) => Buffer.from(String(text), "base64url");
const hkdf = (salt, key, info, length) => Buffer.from(hkdfSync("sha256", key, salt, info, length));

/** A signing key pair: { publicKey, privateKey }, each as browsers and the push services write them. */
export function makeKeys() {
  const jwk = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey.export({ format: "jwk" });
  return { publicKey: b64(Buffer.concat([Buffer.from([4]), bytes(jwk.x), bytes(jwk.y)])), privateKey: jwk.d };
}

/** The sealed body for one browser. `salt` and `sender` (an ECDH pair) are only passed by the test with RFC 8291's own figures. */
export function sealed(text, { p256dh, auth }, { salt = randomBytes(16), sender = null } = {}) {
  const from = sender ?? createECDH("prime256v1");
  const fromKey = sender ? from.getPublicKey() : from.generateKeys();
  const toKey = bytes(p256dh);
  const secret = hkdf(bytes(auth), from.computeSecret(toKey), Buffer.concat([Buffer.from("WebPush: info\0"), toKey, fromKey]), 32);
  const cipher = createCipheriv("aes-128-gcm", hkdf(salt, secret, "Content-Encoding: aes128gcm\0", 16), hkdf(salt, secret, "Content-Encoding: nonce\0", 12));
  const size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  // One record, closed with the byte 2: alerts are far shorter than a record.
  return Buffer.concat([salt, size, Buffer.from([fromKey.length]), fromKey, cipher.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
}

/** The signed line that tells a push service who is sending. */
export function signedLine(endpoint, { publicKey, privateKey }, { subject, now = Date.now() }) {
  const pub = bytes(publicKey);
  const key = createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33, 65)), d: privateKey } });
  const part = (value) => b64(JSON.stringify(value));
  const body = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  return `vapid t=${body}.${b64(sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }))}, k=${publicKey}`;
}

/** Sends one alert. Returns "sent", or "gone" when the browser dropped the subscription; throws on anything else. */
export async function sendPush({ endpoint, keys: to }, payload, { keys, subject, fetch, now = Date.now() }) {
  const response = await fetch(endpoint, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(5000), body: sealed(JSON.stringify(payload), to),
    headers: { Authorization: signedLine(endpoint, keys, { subject, now }), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
  });
  if (response.status === 404 || response.status === 410) return "gone";
  if (!response.ok) throw new Error(`the push service answered ${response.status}`);
  return "sent";
}
