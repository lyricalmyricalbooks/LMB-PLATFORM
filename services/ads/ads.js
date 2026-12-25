// The ads service: a shop makes, pauses, changes and ends ads for its products in the places it connected. The shop's
// server calls it with the shop's service key, like the social service. **The shop's own ad account pays, straight to
// the company: no money passes through Colophon, and nothing here holds a card.** Off unless ADS_PLACES names a place.
//
//   ads.status                     the places ads can be made in, and the shop's ads with their figures
//   ads.ready { place }            can this shop make an ad there right now, asked of the company itself:
//                                  { state: "ready" | "connect" | "account" | "page" | "card" | "products", currency, timeZone, … }
//   ads.start { adId, place, name, products, words, audience, country, daily, end, total, feedUrl, link }
//   ads.pause { adId } / ads.resume { adId } / ads.end { adId }
//   ads.change { adId, daily, end, total }
//
// Three promises the code keeps:
//   1. An ad never costs more than the total its owner saw. Every company is given a hard limit for the whole ad, never
//      a daily average (companies may spend double a daily amount), and the end date. If the total worked out here is
//      more than the one shown, the shown one wins.
//   2. One press makes one ad. The record is claimed before the company is asked, and everything is made switched off
//      and switched on last, so a half-made ad spends nothing and a second press carries on where the first stopped.
//      Only for the very same ad: one that was changed since needs its own id, or it would keep the first try's limit.
//   3. Pause means paused. An ad that couldn't be switched off says it is still running, and the hourly sweep keeps
//      trying (`mustPause`).
//
// `sweep()` (the hourly `ads` job): each open ad's figures; ads past their last day end; an ad whose every product
// sold out is paused, and started again when one is back; ads are paused when the shop closes.
//
// A place's driver (google.js, and one file each):
//   place, audiences, minDaily(currency), minDays (1 when left out), maxProducts, takesWords,
//   wordsMax (WORDS_MAX when left out)
//   ready(row)                              as ads.ready
//   start(row, ad, { have, keep, again })   makes everything switched off; keep(part) saves what exists so far
//   setRunning(row, ad, on)                 switches the whole ad on or off
//   change(row, ad, { end, total })
//   figures(row, ad)                        { days: { "2026-12-24": { spent, clicks, shown } }, state? } with state
//                                           "refused" | "review" | "paused" | "gone" | null (the company's own view)
import { shopHosts } from "../payments/service.js";
import { serviceKeyMatches } from "../email/http.js";
import { PLACES, PLACE_NAMES } from "./config.js";
import { dayIn, daysBetween, isDay, money } from "./money.js";
import { productsInStock } from "./stock.js";

export class AdsError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = "AdsError";
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
/** A company's refusal, from a driver. `lost`: the shop's connection no longer works. `code`: one READY_WORDS knows. */
export class AdPlaceError extends Error {
  constructor(place, status, message, { lost = false, code = null } = {}) {
    super(message);
    this.name = "AdPlaceError";
    this.place = place;
    this.status = status;
    this.lost = lost;
    this.code = code;
  }
}

export const MAX_DAYS = 90;
export const MAX_DAILY = 5000;
export const MAX_ADS = 200;
export const WORDS_MAX = 125;
const NAME_MAX = 80;
const STARTING_STALE_MS = 5 * 60 * 1000;
/** A company corrects its figures for a few days after an ad ends. */
const COUNT_AFTER_DAYS = 3;
const AD_ID = /^[a-z0-9]{8,32}$/;
const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const ITEM_ID = /^[A-Za-z0-9_.:-]{1,100}$/;

const bad = (message) => new AdsError(400, "bad_request", message);
const nameOf = (place) => PLACE_NAMES[place] ?? place;
/** Where the owner sees the same ads at the company itself. */
export const AT_HOME = Object.freeze({
  google: "https://ads.google.com", meta: "https://adsmanager.facebook.com", tiktok: "https://ads.tiktok.com",
  pinterest: "https://ads.pinterest.com", snapchat: "https://ads.snapchat.com", reddit: "https://ads.reddit.com",
});

/** What stops an ad from being made, in the owner's words. */
/** What posts an ad is called something else in each place. */
const PAGE_WORDS = Object.freeze({
  meta: "Your shop needs a Facebook Page first. Making one is free. Then connect Facebook & Instagram again from Channels.",
  tiktok: "TikTok ads are posted by your shop's own TikTok account. Link it to your TikTok business first.",
  snapchat: "Your shop needs a Public Profile on Snapchat first. Making one is free.",
  reddit: "Your shop needs a Reddit profile in its ad account first. Making one is free.",
});
export function readyWords(place, state) {
  const name = nameOf(place);
  return {
    off: `Ads on ${name} aren't available yet.`,
    connect: `Connect ${name} first, and say yes when it asks about ads.`,
    account: `You need an ad account with ${name} first. Making one is free.`,
    page: PAGE_WORDS[place] ?? `Your shop needs a page on ${name} first. Making one is free.`,
    card: `Add your card at ${name} first. It charges you, not Colophon.`,
    products: `Send your products to ${name} first, then come back in a day once it has read them.`,
    code: `${name} needs your shop's ${name} code before any ad. Add it in Settings, under Apps.`,
    country: `${name} doesn't show ads in your country yet.`,
    visits: `${name} can't tell who visited your shop yet. Add your ${name} code in Settings, under Apps, or show this ad to new people.`,
  }[state] ?? `${name} can't take an ad from your shop yet.`;
}
function refusalWords(place, err) {
  const name = nameOf(place);
  if (err.lost) return `${name} stopped accepting your shop's connection. Connect it again from Channels.`;
  if (err.code) return readyWords(place, err.code);
  if (err.status >= 500 || err.status === 429) return `${name} didn't answer. Try again in a few minutes.`;
  return `${name} turned that down. Nothing was spent.`;
}

/** Everything the owner chose for an ad, to tell a second press from a different ad. */
const chosen = (ad) => JSON.stringify([ad.place, ad.products.map((p) => [p.id, ...p.itemIds]), ad.words, ad.audience, ad.country, ad.daily, ad.end, ad.total]);

/** Days' figures added up. */
export function sumDays(days = {}) {
  const all = Object.values(days);
  const add = (key) => all.reduce((n, d) => n + (Number(d?.[key]) || 0), 0);
  return { spent: Math.round(add("spent") * 100) / 100, clicks: add("clicks"), shown: add("shown") };
}

export function createAdsService({ drivers, store, registry, auditLog, config, fetch = globalThis.fetch, now = () => Date.now() }) {
  const iso = (ms = now()) => new Date(ms).toISOString();
  const offered = (place) => Boolean(config.places.includes(place) && drivers[place]);
  const today = (ad) => dayIn(ad.timeZone, now());

  async function log(shopId, ad, what, more = {}) {
    const id = `ads-${what}-${ad.adId}-${now()}`;
    const entry = { id, source: "ads-service", at: iso(), kind: `ads.${what}`, place: ad.place, adId: ad.adId, ...more };
    // The change at the company is already made; a note that can't be written never undoes it.
    try { await registry.recordEvent(shopId, entry); await auditLog.write(shopId, id, entry); } catch (err) { console.error(`Noting ${id} failed:`, err?.message || err); }
  }

  /** What a shop sees of its ad: never the company's own ids. */
  const view = (ad) => ({
    adId: ad.adId, place: ad.place, name: ad.name, products: ad.products.map((p) => ({ id: p.id, title: p.title })), words: ad.words, audience: ad.audience,
    country: ad.country, daily: ad.daily, total: ad.total, currency: ad.currency, start: ad.start, end: ad.end,
    status: ad.status, pausedBy: ad.status === "paused" ? ad.pausedBy ?? "owner" : null, daysLeft: Math.max(0, daysBetween(today(ad), ad.end)),
    problem: ad.problem ?? null, stillRunning: Boolean(ad.mustPause), days: ad.days ?? {}, ...sumDays(ad.days), figuresAt: ad.figuresAt ?? null, atHome: AT_HOME[ad.place],
    createdAt: ad.createdAt,
  });

  const driverOf = (place) => {
    if (!PLACES.includes(place)) throw bad("place must be one of " + PLACES.join(", "));
    if (!offered(place)) throw new AdsError(409, "off", readyWords(place, "off"));
    return drivers[place];
  };
  async function adOf(row, args) {
    const ad = AD_ID.test(String(args?.adId ?? "")) ? await store.get(row.shopId, args.adId) : null;
    if (!ad) throw new AdsError(404, "not_found", "That ad is gone.");
    return ad;
  }

  async function status(row) {
    const ads = await store.list(row.shopId);
    return {
      enabled: config.places.length > 0,
      places: PLACES.filter(offered).map((place) => ({
        place, name: nameOf(place), audiences: drivers[place].audiences, minDays: drivers[place].minDays ?? 1, takesWords: drivers[place].takesWords, wordsMax: drivers[place].wordsMax ?? WORDS_MAX, maxProducts: drivers[place].maxProducts,
      })),
      ads: ads.filter((a) => a.status !== "failed").sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map(view),
    };
  }

  async function ready(row, args) {
    const place = args?.place;
    const driver = driverOf(place);
    let found;
    try { found = await driver.ready(row); } catch (err) {
      if (err instanceof AdPlaceError && err.lost) return { state: "connect", words: refusalWords(place, err) };
      throw err;
    }
    if (found.state !== "ready") return { state: found.state, words: readyWords(place, found.state), link: found.link ?? AT_HOME[place] };
    return { ...found, minDaily: driver.minDaily(found.currency), today: dayIn(found.timeZone, now()) };
  }

  /** The hard limit: what is spent already plus each day's amount for the days left, never over the total shown. */
  function limitOf({ spent = 0, daily, days, shown, currency }) {
    const worked = money(spent + daily * days, currency);
    return Number.isFinite(shown) && shown > 0 ? Math.min(worked, money(shown, currency)) : worked;
  }
  function readBudget(args, driver, { currency, day, from = day }) {
    const daily = money(Number(args.daily), currency);
    const least = driver.minDaily(currency);
    if (!Number.isFinite(daily) || daily < least) throw new AdsError(400, "too_little", `The least a day there is ${least} ${currency}.`, { least });
    if (daily > MAX_DAILY) throw new AdsError(400, "too_much", `The most a day here is ${MAX_DAILY} ${currency}.`);
    if (!isDay(args.end)) throw bad("Choose the ad's last day.");
    const days = daysBetween(day, args.end);
    if (days < 1) throw bad("That last day has passed. Choose a later one.");
    const shortest = driver.minDays ?? 1;
    if (daysBetween(from, args.end) < shortest) throw bad(`An ad there runs for at least ${shortest} days. Choose a later last day.`);
    if (days > MAX_DAYS) throw bad(`An ad can run for up to ${MAX_DAYS} days.`);
    const shown = Number(args.total);
    if (!Number.isFinite(shown) || shown <= 0) throw bad("total is needed");
    return { daily, end: args.end, days, shown };
  }

  function readAd(row, args, driver) {
    if (!AD_ID.test(String(args.adId ?? ""))) throw bad("adId is needed");
    const name = typeof args.name === "string" ? args.name.trim().slice(0, NAME_MAX) : "";
    if (!name) throw bad("name is needed");
    const products = Array.isArray(args.products) ? args.products : [];
    if (!products.length) throw bad("Choose at least one product.");
    if (products.length > driver.maxProducts) throw bad(`Choose up to ${driver.maxProducts} products.`);
    const clean = products.map((p) => {
      const itemIds = Array.isArray(p?.itemIds) ? [...new Set(p.itemIds.filter((id) => typeof id === "string" && ITEM_ID.test(id)))].slice(0, 100) : [];
      if (!PRODUCT_ID.test(String(p?.id ?? "")) || !itemIds.length) throw bad("products must name each product and its lines in the product list");
      return { id: p.id, title: String(p.title ?? "").slice(0, 200), itemIds };
    });
    const words = driver.takesWords && typeof args.words === "string" ? args.words.replace(/\s+/g, " ").trim() : "";
    if (driver.takesWords && !words) throw bad("Write a few words for the ad.");
    const most = driver.wordsMax ?? WORDS_MAX;
    if (words.length > most) throw bad(`Keep the words under ${most} letters.`);
    const audience = driver.audiences.includes(args.audience) ? args.audience : driver.audiences[0];
    // The shop's own tracking code there, for "people who visited" (none: a driver that needs it says so).
    const pixel = typeof args.pixel === "string" && /^[A-Za-z0-9_-]{5,40}$/.test(args.pixel) ? args.pixel : null;
    if (!/^[A-Z]{2}$/.test(String(args.country ?? ""))) throw bad("country must be a two-letter code");
    const own = (value, what) => {
      let url;
      try { url = new URL(String(value ?? "")); } catch { throw bad(`${what} must be an address`); }
      if (url.protocol !== "https:" || !shopHosts(row).has(url.hostname.toLowerCase())) throw bad(`${what} must be on one of the shop's own addresses`);
      return url.toString();
    };
    return { adId: args.adId, name, products: clean, words, audience, pixel, country: args.country, feedUrl: own(args.feedUrl, "feedUrl"), link: own(args.link, "link") };
  }

  async function start(row, args = {}) {
    const place = args.place;
    const driver = driverOf(place);
    const asked = readAd(row, args, driver);
    const before = await store.get(row.shopId, asked.adId);
    if (before && !["starting", "failed"].includes(before.status)) return { ad: view(before), already: true };
    const can = await ready(row, { place });
    if (can.state !== "ready") throw new AdsError(409, can.state, can.words, { link: can.link });
    const budget = readBudget(args, driver, { currency: can.currency, day: can.today });
    const fresh = {
      shopId: row.shopId, place, ...asked, daily: budget.daily, end: budget.end, start: can.today, currency: can.currency, timeZone: can.timeZone,
      total: limitOf({ daily: budget.daily, days: budget.days, shown: budget.shown, currency: can.currency }),
      status: "starting", startingAt: iso(), open: false, mustPause: false, problem: null, days: {}, createdAt: before?.createdAt ?? iso(), remote: before?.remote ?? {},
    };
    // A later day has fewer days left, so its limit may be lower than the first try's: that is a different ad too.
    if (before && chosen(before) !== chosen(fresh)) throw new AdsError(409, "changed", "This ad was changed since the last try. Start it again as a new one.");
    const claim = await store.claim(row.shopId, asked.adId, fresh, { staleBefore: iso(now() - STARTING_STALE_MS), most: MAX_ADS });
    if (!claim.claimed) {
      if (claim.full) throw new AdsError(409, "full", "Your shop has made as many ads as it can here. Ask us for more room.");
      if (claim.existing?.status === "starting") throw new AdsError(409, "starting", "This ad is being made right now.");
      return { ad: view(claim.existing), already: true };
    }
    let remote = fresh.remote;
    const keep = async (part) => {
      remote = { ...remote, ...part };
      await store.patch(row.shopId, asked.adId, () => ({ remote }));
    };
    try {
      await driver.start(row, fresh, { have: remote, keep, again: Boolean(before) });
      // From here the company may be running it, so the sweep looks after it whatever happens next.
      await store.patch(row.shopId, asked.adId, () => ({ open: true }));
      await driver.setRunning(row, { ...fresh, remote }, true);
    } catch (err) {
      const words = err instanceof AdPlaceError ? refusalWords(place, err) : `${nameOf(place)} didn't answer. Try again in a few minutes.`;
      // The last step may have worked with its answer lost, so an ad that could be on is switched off again.
      const off = remote.campaign ? await driver.setRunning(row, { ...fresh, remote }, false).then(() => true, () => false) : true;
      await store.patch(row.shopId, asked.adId, () => (off ? { status: "failed", open: false, problem: words } : { status: "paused", pausedBy: "problem", open: true, mustPause: true, problem: words }));
      await log(row.shopId, fresh, "failed", { detail: String(err?.message || err).slice(0, 500) });
      if (!(err instanceof AdPlaceError)) console.error("Starting an ad failed:", err);
      throw new AdsError(err?.lost ? 409 : 422, err?.lost ? "lost" : "refused", words);
    }
    const ad = await store.patch(row.shopId, asked.adId, () => ({ status: "on", problem: null, startedAt: iso() }));
    await log(row.shopId, ad, "started", { total: ad.total, currency: ad.currency, end: ad.end });
    return { ad: view(ad) };
  }

  /** Switches an ad off at the company. `by`: who asked ("owner", "soldout", "closed", "disconnect"). */
  async function switchOff(row, ad, by, { ended = false } = {}) {
    const driver = drivers[ad.place];
    try {
      if (!driver) throw new AdPlaceError(ad.place, 503, "this place is switched off on the platform");
      await driver.setRunning(row, ad, false);
    } catch (err) {
      const after = await store.patch(row.shopId, ad.adId, (latest) => ({ mustPause: true, wantEnd: ended || Boolean(latest.wantEnd), pausedBy: by, problem: err?.lost ? "lost" : "still_running" }));
      await log(row.shopId, ad, "still-running", { by, detail: String(err?.message || err).slice(0, 500) });
      return { ok: false, ad: after };
    }
    const after = await store.patch(row.shopId, ad.adId, () => ({ status: ended ? "ended" : "paused", pausedBy: ended ? null : by, mustPause: false, wantEnd: false, problem: null, ...(ended ? { endedAt: iso() } : {}) }));
    await log(row.shopId, ad, ended ? "ended" : "paused", { by });
    return { ok: true, ad: after };
  }
  const running = (ad) => ad.status === "on" || Boolean(ad.mustPause);
  const stillRunning = (place) => new AdsError(502, "still_running", `${nameOf(place)} didn't answer, so this ad is still running. We keep trying. You can also pause it at ${nameOf(place)}.`, { link: AT_HOME[place] });

  async function pause(row, args, { ended = false } = {}) {
    const ad = await adOf(row, args);
    if (ad.status === "ended") return { ad: view(ad) };
    if (ad.status !== "on" && !ad.mustPause && !ended) return { ad: view(ad) };
    const done = await switchOff(row, ad, "owner", { ended });
    if (!done.ok) throw stillRunning(ad.place);
    return { ad: view(done.ad) };
  }

  async function resume(row, args) {
    const ad = await adOf(row, args);
    const driver = driverOf(ad.place);
    if (ad.status === "on" && !ad.mustPause) return { ad: view(ad) };
    if (ad.status !== "paused") throw new AdsError(409, "ended", "This ad has ended. Make a new one.");
    if (daysBetween(today(ad), ad.end) < 1) throw new AdsError(409, "ended", "This ad's last day has passed. Change its last day, or make a new one.");
    if (await soldOut(ad) === true) throw new AdsError(409, "soldout", "Everything in this ad is sold out. It starts again by itself once something is back.");
    try { await driver.setRunning(row, ad, true); } catch (err) { throw refused(ad.place, err); }
    const after = await store.patch(row.shopId, ad.adId, () => ({ status: "on", pausedBy: null, mustPause: false, problem: null }));
    await log(row.shopId, ad, "resumed", { by: "owner" });
    return { ad: view(after) };
  }

  function refused(place, err) {
    if (err instanceof AdsError) return err;
    if (err instanceof AdPlaceError) return new AdsError(err.lost ? 409 : err.status >= 500 ? 502 : 422, err.lost ? "lost" : "refused", refusalWords(place, err));
    console.error("An ad's change failed:", err);
    return new AdsError(502, "no_answer", `${nameOf(place)} didn't answer. Try again in a few minutes.`);
  }

  async function change(row, args = {}) {
    let ad = await adOf(row, args);
    const driver = driverOf(ad.place);
    if (!["on", "paused"].includes(ad.status)) throw new AdsError(409, "ended", "This ad has ended. Make a new one.");
    const budget = readBudget(args, driver, { currency: ad.currency, day: today(ad), from: ad.start });
    // What it has spent up to now decides the new limit, so it is asked fresh.
    try { ad = await readFigures(row, ad); } catch (err) { throw refused(ad.place, err); }
    const { spent } = sumDays(ad.days);
    const total = limitOf({ spent, daily: budget.daily, days: budget.days, shown: budget.shown, currency: ad.currency });
    if (total <= spent) throw new AdsError(409, "spent", "This ad has already spent that much. Choose a later last day or more a day.");
    try { await driver.change(row, ad, { end: budget.end, total }); } catch (err) { throw refused(ad.place, err); }
    const after = await store.patch(row.shopId, ad.adId, () => ({ daily: budget.daily, end: budget.end, total }));
    await log(row.shopId, ad, "changed", { total, end: budget.end });
    return { ad: view(after) };
  }

  async function readFigures(row, ad) {
    const found = await drivers[ad.place].figures(row, ad);
    return store.patch(row.shopId, ad.adId, (latest) => ({
      days: { ...(latest.days ?? {}), ...found.days }, figuresAt: iso(),
      ...(latest.mustPause ? {} : { problem: ["refused", "review"].includes(found.state) ? found.state : null }),
      // Switched off or removed at the company itself: what the shop shows follows.
      ...(latest.status === "on" && found.state === "paused" ? { status: "paused", pausedBy: "there" } : {}),
      ...(found.state === "gone" && latest.status !== "ended" ? { status: "ended", mustPause: false, endedAt: iso() } : {}),
    }));
  }

  /** true: every product is sold out; false: something is in stock; null: the product list couldn't be read. */
  async function soldOut(ad) {
    const inStock = await productsInStock(ad.feedUrl, { fetch });
    if (!inStock) return null;
    return !ad.products.some((p) => p.itemIds.some((id) => inStock.has(id)));
  }

  async function lookAfter(ad) {
    const row = await registry.getShop(ad.shopId).then((r) => (r ? { ...r, shopId: ad.shopId } : null));
    if (!row) return "gone";
    if (!drivers[ad.place]) return "off";
    const left = daysBetween(today(ad), ad.end);
    if (ad.mustPause && left > 0) {
      await switchOff(row, ad, ad.pausedBy ?? "owner", { ended: Boolean(ad.wantEnd) });
      return "paused";
    }
    if (ad.status === "starting") {
      // Its start died between switching on and writing it down: off, and the owner can start it again.
      if (Date.parse(ad.startingAt) > now() - STARTING_STALE_MS) return "starting";
      await switchOff(row, ad, "problem");
      return "paused";
    }
    if (["abandoned", "closed", "deleted"].includes(row.status) && ad.status === "on") { await switchOff(row, ad, "closed"); return "paused"; }
    let latest = ad;
    try { latest = await readFigures(row, ad); } catch (err) {
      if (err?.lost) await store.patch(ad.shopId, ad.adId, (l) => (l.status === "ended" ? {} : { problem: "lost" }));
      if (left > 0) throw err;
    }
    if (left < 1) {
      // The company stops it on its own last day; this is the shop's record catching up.
      if (latest.status !== "ended") latest = await store.patch(ad.shopId, ad.adId, () => ({ status: "ended", endedAt: iso(), problem: null, mustPause: false }));
      if (left < 1 - COUNT_AFTER_DAYS) await store.patch(ad.shopId, ad.adId, () => ({ open: false }));
      return "ended";
    }
    if (latest.status === "ended") {
      if (Date.parse(latest.endedAt) < now() - COUNT_AFTER_DAYS * 86_400_000) await store.patch(ad.shopId, ad.adId, () => ({ open: false }));
      return "ended";
    }
    const out = latest.status === "on" || latest.pausedBy === "soldout" ? await soldOut(latest) : null;
    if (out === true && latest.status === "on") { await switchOff(row, latest, "soldout"); return "soldout"; }
    if (out === false && latest.status === "paused" && latest.pausedBy === "soldout") {
      await drivers[ad.place].setRunning(row, latest, true);
      await store.patch(ad.shopId, ad.adId, () => ({ status: "on", pausedBy: null, problem: null }));
      await log(ad.shopId, latest, "resumed", { by: "back" });
      return "back";
    }
    return "looked";
  }

  async function sweep({ limit = 500 } = {}) {
    const open = await store.listOpen(limit);
    const did = {};
    const problems = [];
    // A few at a time: each one asks a company and reads a shop's own product list.
    for (let i = 0; i < open.length; i += 4) {
      await Promise.all(open.slice(i, i + 4).map(async (ad) => {
        try { const what = await lookAfter(ad); did[what] = (did[what] ?? 0) + 1; } catch (err) {
          problems.push(`${ad.shopId} ${ad.place}: ${String(err?.message || err).slice(0, 160)}`);
        }
      }));
    }
    return { ads: open.length, ...did, problems: problems.slice(0, 20) };
  }

  /** Every running ad of a shop (in one place, or all) is switched off. For disconnecting, pausing and closing a shop. */
  async function pauseAll(shopId, { place = null, by = "closed" } = {}) {
    const row = await registry.getShop(shopId);
    if (!row) return { paused: 0, stillRunning: 0 };
    const ads = (await store.list(shopId)).filter((ad) => running(ad) && (!place || ad.place === place));
    let left = 0;
    for (const ad of ads) if (!(await switchOff({ ...row, shopId }, ad, by)).ok) left += 1;
    return { paused: ads.length - left, stillRunning: left };
  }

  const OPS = {
    "ads.status": status,
    "ads.ready": ready,
    "ads.start": start,
    "ads.pause": (row, args) => pause(row, args),
    "ads.end": (row, args) => pause(row, args, { ended: true }),
    "ads.resume": resume,
    "ads.change": change,
  };

  return {
    sweep, pauseAll,

    /**
     * Before a place is disconnected: its running ads are switched off while Colophon still can. Refuses when one
     * couldn't be, unless the connection is already lost (then nothing here can, and the owner is told where to).
     */
    async beforeDisconnect(shopId, place) {
      const { stillRunning: left } = await pauseAll(shopId, { place, by: "disconnect" });
      if (!left) return;
      const lost = (await store.list(shopId)).some((ad) => ad.place === place && ad.mustPause && ad.problem === "lost");
      if (!lost) throw stillRunning(place);
    },

    /** The shop's door: `X-Shop-Id` + `Authorization: Bearer <service key>`, body { op, args }. */
    async shopCall({ headers, body } = {}) {
      let place = null;
      try {
        const get = (name) => {
          const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
          return typeof found?.[1] === "string" ? found[1] : "";
        };
        const shopId = get("x-shop-id");
        const row = shopId ? await registry.getShop(shopId) : null;
        // One answer for "no such shop" and "wrong key", so the door can't be used to find shop ids.
        if (!row || !serviceKeyMatches(get("authorization").replace(/^Bearer\s+/i, ""), row.serviceKeyHash)) throw new AdsError(401, "unknown_shop", "This shop can't use the platform's ads.");
        const op = body && typeof body === "object" && Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
        if (!op) throw bad("Unknown call.");
        if (row.status === "abandoned") throw new AdsError(403, "shop_closed", "This shop is closed.");
        const args = body.args && typeof body.args === "object" && !Array.isArray(body.args) ? body.args : {};
        place = args.place;
        return { status: 200, body: await op({ ...row, shopId }, args) };
      } catch (err) {
        const known = err instanceof AdsError ? err : err instanceof AdPlaceError ? refused(err.place ?? place, err) : null;
        if (known) return { status: known.status, body: { error: { code: known.code, message: known.message, ...known.extra } } };
        console.error("Ads service error:", err);
        return { status: 502, body: { error: { code: "ads_error", message: "The platform couldn't do that just now. Try again in a minute." } } };
      }
    },

    /** For the control room: a shop's ads, or every open one, with what went wrong. Never the company's own ids. */
    async controlRoom(shopId = null) {
      const ads = shopId ? await store.list(shopId) : await store.listOpen(500);
      return ads.map((ad) => ({ shopId: ad.shopId, placeName: nameOf(ad.place), ...view(ad) }));
    },
  };
}
