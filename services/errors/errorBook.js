// What went wrong on Colophon's own server, kept where the control room can read it (control-room/errorsDesk.js,
// Behind the scenes › Errors). Until this, the code a shop owner was shown ("tell us this code: 4f1c9a2b") could only
// be looked up in Google's logs.
//
//   platformErrors/<id>        one record per distinct error, counted, never a row per person:
//     { id, source, route, message, where: [frame], count, firstAt, lastAt, days: { "2026-12-28": 3 }, shops: [shopId],
//       codes: [{ code, at, shopId }], state: "open" | "fixed", fixedAt?, fixedBy?, cameBackAt? }
//   platformErrorCodes/<code>  { code, id, at, shopId }: so a code from last week still finds its error
//
// Nothing personal is kept: addresses, phone numbers, keys, passes, long numbers and what follows a "?" are taken out before
// anything is saved (`scrub`). Both are deleted after 30 days (services/retention).
//
// `record` never throws and never waits long: it runs on the way to telling someone it went wrong. In a flood it saves at
// most SAVES_PER_MINUTE a minute from each server; the rest are added to the next one's count.
import { createHash } from "node:crypto";

export const KEEP_DAYS = 30;
export const CODES_KEPT = 12;
export const SHOPS_KEPT = 12;
export const SAVES_PER_MINUTE = 30;
export const WAIT_MS = 1_500;
const MESSAGE_MAX = 400;
const FRAMES = 6;
export const CODE = /^[0-9a-f]{8}$/;

/** Takes out anything that says who somebody is or lets anyone in. */
export function scrub(value) {
  return String(value ?? "")
    .replace(/[^\s@"'<>()]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b(?![:/])/gi, "[email]")
    .replace(/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, "$1 [key]")
    .replace(/\b(?:sk|pk|rk|whsec|ghp|gho|ghs|github_pat|xox[abpr]|AIza|ya29|re)[_.-]?[A-Za-z0-9_.-]{12,}/g, "[key]")
    .replace(/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]+)?/g, "[key]")
    .replace(/\?[^\s)'"]*/g, "")
    .replace(/\+?\d[\d\s().-]{8,}\d/g, "[number]")
    .replace(/\b\d{6,}\b/g, "[number]")
    .replace(/\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{24,}\b/g, "[id]");
}

/** The address without what makes each one different: "/api/control/shop/[id]". */
export function routeWords(method, path) {
  const clean = scrub(String(path ?? "/").split("?")[0]).replace(/\/+$/, "") || "/";
  return `${/^[A-Z]{3,7}$/.test(method ?? "") ? method : "GET"} ${clean.slice(0, 160)}`;
}

/** The first of our own lines in a stack, newest first: "services/billing/billing.js:210 (cancel)". */
export function framesOf(stack) {
  const out = [];
  for (const line of String(stack ?? "").split("\n")) {
    const [, name, file, at] = /^\s*at (?:(.+?) \()?(?:file:\/\/)?(\/?[^\s():]+?\.m?js):(\d+)(?::\d+)?\)?$/.exec(line) ?? [];
    if (!file || /node:internal|node_modules/.test(file)) continue;
    const short = file.replace(/^.*?\/(?=(?:accounts|clients|control-room|features|google|help|join|profile|see-your-shop|server|services|setup|shared|signup|site|status|terms|trust|waitlist)\/)/, "");
    out.push(`${short}:${at}${name ? ` (${name.replace(/^(?:async |Object\.|Function\.)+/, "").slice(0, 60)})` : ""}`);
    if (out.length === FRAMES) break;
  }
  return out;
}

const shopIdOf = (value) => (typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,62}$/.test(value) ? value : null);
/** The shop a call was about, when it said. */
export const shopOfRequest = (request) => shopIdOf(request?.body?.shopId) ?? shopIdOf(request?.query?.shopId);

/** Two are the same error when they broke on the same address, at the same line, saying the same thing but for numbers and names. */
export function signatureOf({ source, route, message, where }) {
  const said = message.replace(/\[[a-z]+\]/g, "#").replace(/"[^"]{0,80}"|'[^']{0,80}'/g, "#").replace(/\d+/g, "#").slice(0, 160);
  // The line number moves with every change, so only the file and the function count.
  const at = (where[0] ?? "").replace(/:\d+/, "");
  return createHash("sha256").update([source, route, at, said].join("|")).digest("hex").slice(0, 24);
}

const dayOf = (iso) => iso.slice(0, 10);

/** The record after one more (or `count` more) of it. Pure. */
export function counted(was, { entry, count = 1, code = null, shopId = null, at }) {
  const days = Object.fromEntries(Object.entries({ ...(was?.days ?? {}), [dayOf(at)]: (was?.days?.[dayOf(at)] ?? 0) + count }).sort(([a], [b]) => a.localeCompare(b)).slice(-KEEP_DAYS));
  const cameBack = was?.state === "fixed";
  const { fixedAt, fixedBy, ...rest } = was ?? {};
  return {
    ...rest, ...entry, count: Math.min(1e9, (was?.count ?? 0) + count), firstAt: was?.firstAt && was.firstAt < at ? was.firstAt : at, lastAt: was?.lastAt > at ? was.lastAt : at, days,
    shops: shopId ? [shopId, ...(was?.shops ?? []).filter((one) => one !== shopId)].slice(0, SHOPS_KEPT) : was?.shops ?? [],
    codes: code ? [{ code, at, shopId }, ...(was?.codes ?? [])].slice(0, CODES_KEPT) : was?.codes ?? [],
    state: "open",
    ...(cameBack ? { cameBackAt: at } : {}),
  };
}

/**
 * `store`: update(id, fn), saveCode(code, row) (clients/platformStores.js firestoreErrors).
 * record({ source, method, path, error, code, shopId }) -> the error's id, or null when it wasn't saved.
 */
export function createErrorBook({ store, now = () => new Date(), log = () => {}, waitMs = WAIT_MS }) {
  const missed = new Map(); // id -> how many weren't saved on their own
  let minute = null;
  let saves = 0;
  return {
    async record({ source = "server", method = "GET", path = "/", error, code = null, shopId = null }) {
      try {
        const at = now().toISOString();
        const entry = {
          source, route: routeWords(method, path),
          message: scrub(error?.message ?? error).replace(/\s+/g, " ").trim().slice(0, MESSAGE_MAX) || "No words came with it",
          where: framesOf(error?.stack).map(scrub), ...(error?.fromProvider ? { provider: scrub(error.fromProvider).slice(0, 60) } : {}),
        };
        const id = signatureOf(entry);
        if (at.slice(0, 16) !== minute) { minute = at.slice(0, 16); saves = 0; }
        if (saves >= SAVES_PER_MINUTE) { missed.set(id, (missed.get(id) ?? 0) + 1); return null; }
        saves += 1;
        const count = 1 + (missed.get(id) ?? 0);
        missed.delete(id);
        const shop = shopIdOf(shopId);
        const good = CODE.test(code ?? "") ? code : null;
        let timer;
        const saved = await Promise.race([
          Promise.all([
            store.update(id, (was) => counted(was, { entry: { id, ...entry }, count, code: good, shopId: shop, at })),
            good ? store.saveCode(good, { code: good, id, at, shopId: shop }) : null,
          ]).then(() => id),
          new Promise((done) => { timer = setTimeout(done, waitMs, null); }),
        ]).finally(() => clearTimeout(timer));
        return saved;
      } catch (failure) {
        try { log(`an error couldn't be written down: ${failure?.message ?? failure}`); } catch { /* nothing more to do */ }
        return null;
      }
    },
  };
}
