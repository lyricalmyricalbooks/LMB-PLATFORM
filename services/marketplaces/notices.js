// eBay tells every app when one of its members closes their account, and wants that member's details gone (its marketplace
// account deletion notices; an app that keeps orders can't opt out). eBay checks the address is ours with a challenge, then
// sends a notice for every member who leaves, almost none of whom ever bought from one of our shops: those cost one read.
//
//   GET  ?challenge_code=…   -> { challengeResponse }: sha256 of the code, our token and our address
//   POST a notice            -> checked against eBay's own signature; the shops that sold to that member are told to
//                               remove their details the next time they ask for orders (marketplaces.js `erase`)
import { createHash, createVerify } from "node:crypto";

const sha = (text) => createHash("sha256").update(text).digest("hex");
const buyerOf = (name) => sha(`ebay:${String(name).toLowerCase()}`);
const KEY_FOR_MS = 60 * 60 * 1000;

/** `publicKey(id)` asks eBay for the key it signed with: { key, digest }. */
export function createNotices({ config, store, publicKey, now = () => Date.now(), log = console.error }) {
  const keys = new Map();
  async function keyFor(id) {
    const kept = keys.get(id);
    if (kept && kept.at > now() - KEY_FOR_MS) return kept.key;
    const { key, digest } = await publicKey(id);
    const body = String(key).replace(/-----(BEGIN|END) PUBLIC KEY-----/g, "").replace(/\s+/g, "");
    const whole = { pem: `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----`, digest: String(digest || "SHA1").toLowerCase().replace("-", "") };
    keys.clear(); // one key at a time is plenty, and a made-up id can't fill this up
    keys.set(id, { at: now(), key: whole });
    return whole;
  }
  async function signed(request) {
    const header = Object.entries(request.headers ?? {}).find(([k]) => k.toLowerCase() === "x-ebay-signature")?.[1];
    let mark;
    try { mark = JSON.parse(Buffer.from(String(header ?? ""), "base64").toString("utf8")); } catch { return false; }
    if (!/^[A-Za-z0-9-]{8,80}$/.test(String(mark?.kid ?? "")) || typeof mark.signature !== "string") return false;
    const { pem, digest } = await keyFor(mark.kid);
    if (!["sha1", "sha256"].includes(digest)) return false;
    const check = createVerify(digest);
    check.update(typeof request.rawBody === "string" && request.rawBody ? request.rawBody : JSON.stringify(request.body));
    try { return check.verify(pem, mark.signature, "base64"); } catch { return false; }
  }

  return async function handle(request) {
    if (request.method === "GET") {
      const code = String(request.query?.challenge_code ?? "");
      if (!config.noticeToken || !config.noticeUrl || !/^[A-Za-z0-9_-]{1,200}$/.test(code)) return { status: 404, body: { error: "No such door." } };
      return { status: 200, body: { challengeResponse: createHash("sha256").update(code).update(config.noticeToken).update(config.noticeUrl).digest("hex") } };
    }
    if (request.method !== "POST" || !publicKey) return { status: 404, body: { error: "No such door." } };
    let good;
    try { good = await signed(request); } catch (err) {
      log(`eBay's notice couldn't be checked: ${err?.message || err}`);
      return { status: 503, body: { error: "Try again." } }; // eBay sends it again
    }
    if (!good) return { status: 412, body: { error: "Not signed by eBay." } };
    const data = request.body?.notification?.data ?? {};
    for (const name of new Set([data.username, data.userId].filter((v) => typeof v === "string" && v))) await store.eraseBuyer("ebay", buyerOf(name));
    return { status: 200, body: { ok: true } };
  };
}
