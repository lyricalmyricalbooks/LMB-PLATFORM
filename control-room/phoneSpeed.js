// What shops get › Websites › Speed on phones: how long each shop's home page takes to open on an ordinary phone, and the
// photos that slow it down. Google's PageSpeed Insights does the measuring (free; the same test starterScores.js asks
// for): a mid-range phone on a slow connection, and the moment its largest picture or words show.
//
// Every shop is tested once a week, a few each night; a slow one every night until it isn't. Nothing is written to the
// shop. Its products are read only when it is slow and a photo is to blame, to say which product the photo is on.
//
// The result is one platform record (`phoneSpeed`): { at, shops: { [shopId]: { at, site, seconds, weight, photos: [{ url, bytes,
// title }], error } } }. A test Google couldn't do keeps the last good figure.
//
//   GET  /api/control/phone-speed         the page
//   POST /api/control/phone-speed/check   { shopId }: tests that one now (about half a minute)
//
// Clients passed in: registry (listShops, getProfile), shopData (find), state (get, set), fetch, env (PAGESPEED_API_KEY,
// optional: it raises the free daily allowance).
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { notLive } from "../services/release-runner/rings.js";
import { PLANS } from "../setup/steps.js";

export const SPEED_RECORD = "phoneSpeed";
/** Google's lines for this figure: fast up to the first, slow past the second. */
export const FAST_SECONDS = 2.5;
export const SLOW_SECONDS = 4;
/** A photo this heavy is worth naming. One made ready by the shop's own upload is well under it. */
export const HEAVY_BYTES = 600_000;
const PSI = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const AT_ONCE = 2;
const EACH_NIGHT = 30;
const AGAIN_AFTER = 6.5 * 86_400_000;
const WAIT_MS = 90_000;
/** By hand, someone is watching, and the page answers within a minute. */
const WAIT_BY_HAND_MS = 50_000;

export const isSlow = (speed) => typeof speed?.seconds === "number" && speed.seconds > SLOW_SECONDS;

/** Google's answer as seconds, the page's weight and its heavy photos; or why it couldn't test. */
export function readSpeed(answer) {
  const audits = answer?.lighthouseResult?.audits;
  const ms = Number(audits?.["largest-contentful-paint"]?.numericValue);
  if (!audits || !Number.isFinite(ms) || ms <= 0) return { error: String(answer?.error?.message ?? answer?.lighthouseResult?.runtimeError?.message ?? "Google couldn’t open the page.").slice(0, 200) };
  const items = audits["network-requests"]?.details?.items ?? [];
  const bytes = (item) => Number(item.transferSize) || 0;
  const photos = items.filter((item) => item.resourceType === "Image" && /^https:/.test(item.url ?? "") && bytes(item) >= HEAVY_BYTES)
    .sort((a, b) => bytes(b) - bytes(a)).slice(0, 3).map((item) => ({ url: String(item.url).slice(0, 1000), bytes: bytes(item) }));
  return { seconds: Math.round(ms / 100) / 10, weight: items.reduce((sum, item) => sum + bytes(item), 0), photos };
}

/** The part of a photo's address that stays the same in every size of it. */
export function photoKey(url) {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    return path.slice(path.lastIndexOf("/") + 1).replace(/(-\d+w)?\.[a-z0-9]+$/i, "");
  } catch { return ""; }
}

export function createPhoneSpeed({ admins, registry, shopData, state, fetch = globalThis.fetch, env = {}, now = () => new Date() }) {
  const isOpen = (row) => !notLive(row) && !row.closure && row.billing?.access !== "closed";
  const hasWebsite = (row) => isOpen(row) && row.billing?.access !== "paused" && (PLANS[row.plan] ?? { shop: true }).shop !== false;

  async function test(row, wait = WAIT_MS) {
    const profile = await registry.getProfile(row.shopId).catch(() => null);
    const site = String(profile?.siteUrl ?? `https://${row.shopId}.web.app`).replace(/\/+$/, "");
    const query = new URLSearchParams({ url: `${site}/`, strategy: "mobile", category: "performance" });
    if (env.PAGESPEED_API_KEY) query.set("key", env.PAGESPEED_API_KEY);
    let read;
    try {
      const answer = await fetch(`${PSI}?${query}`, { signal: AbortSignal.timeout(wait) });
      read = readSpeed(await answer.json().catch(() => null));
    } catch (failure) {
      read = { error: String(failure?.message ?? failure).slice(0, 200) };
    }
    if (isSlow(read) && read.photos.length) {
      const products = await shopData.find(row.shopId, "books", { limit: 500 }).catch(() => []);
      const texts = products.map(({ data }) => ({ title: data?.title, text: decodeURIComponentSafe(JSON.stringify(data)) }));
      read.photos = read.photos.map((photo) => {
        const key = photoKey(photo.url);
        return { ...photo, title: (key.length > 5 && texts.find((t) => t.text.includes(key))?.title) || null };
      });
    }
    return { site, at: now().toISOString(), ...read };
  }

  /** A failed test keeps the figure from before, and says when it failed. */
  const keep = (before, fresh) => (fresh.error && before?.seconds ? { ...before, error: fresh.error, triedAt: fresh.at } : fresh);

  async function save(fresh, { whole = null } = {}) {
    const record = (await state.get(SPEED_RECORD)) ?? {};
    const shops = { ...(record.shops ?? {}) };
    for (const [shopId, speed] of Object.entries(fresh)) shops[shopId] = keep(shops[shopId], speed);
    // A nightly run also drops shops that closed.
    const kept = whole ? Object.fromEntries(Object.entries(shops).filter(([shopId]) => whole.has(shopId))) : shops;
    await state.set(SPEED_RECORD, { at: now().toISOString(), shops: kept });
    return kept;
  }

  async function view() {
    const [rows, record] = await Promise.all([registry.listShops(), state.get(SPEED_RECORD)]);
    const open = rows.filter(isOpen);
    const line = (row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, testShop: row.testShop === true, ...(record?.shops?.[row.shopId] ?? {}) });
    return {
      at: record?.at ?? null, fast: FAST_SECONDS, slow: SLOW_SECONDS,
      shops: open.filter(hasWebsite).map(line).sort((a, b) => (b.seconds ?? -1) - (a.seconds ?? -1) || a.name.localeCompare(b.name)),
      paused: open.filter((row) => row.billing?.access === "paused").map((row) => row.pressName ?? row.shopId),
    };
  }

  return {
    async run() {
      const rows = (await registry.listShops()).filter(hasWebsite);
      const before = (await state.get(SPEED_RECORD))?.shops ?? {};
      const last = (row) => Date.parse(before[row.shopId]?.triedAt ?? before[row.shopId]?.at ?? "") || 0;
      const due = rows.filter((row) => isSlow(before[row.shopId]) || now().getTime() - last(row) >= AGAIN_AFTER).sort((a, b) => last(a) - last(b)).slice(0, EACH_NIGHT);
      const fresh = {};
      await eachInTurn(due, AT_ONCE, async (row) => { fresh[row.shopId] = await test(row); });
      const shops = await save(fresh, { whole: new Set(rows.map((row) => row.shopId)) });
      return { tested: due.length, failed: Object.values(fresh).filter((s) => s.error).length, slow: Object.values(shops).filter(isSlow).length };
    },
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      return view();
    },
    async check(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      const row = (await registry.listShops()).find((r) => r.shopId === shopId);
      if (!row || !hasWebsite(row)) throw new ControlError(404, "That shop has no open website to test.");
      const fresh = await test(row, WAIT_BY_HAND_MS);
      await save({ [shopId]: fresh });
      if (fresh.error) throw new ControlError(502, "Google couldn’t test it just now. Try again in a few minutes.");
      return view();
    },
  };
}

const decodeURIComponentSafe = (text) => { try { return decodeURIComponent(text); } catch { return text.replace(/%2F/gi, "/"); } };

export function phoneSpeedRoutes(desk) {
  return {
    "GET /api/control/phone-speed": (claims) => desk.view(claims),
    "POST /api/control/phone-speed/check": (claims, request) => desk.check(claims, request.body && typeof request.body === "object" ? request.body : {}),
  };
}
