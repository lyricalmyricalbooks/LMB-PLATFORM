// The control room's Features page (control-room/featureFlags.js), read where it takes effect (8 December
// 2026). Until then the page saved its choices and nothing read them. Each flag's rollout decides which shops get the
// feature; each emergency switch pauses one kind of work across every shop.
//
//   off     no shop is offered it
//   test    only the test shops (Test Press, Test Goods, Test Press US, Test Studio)
//   canary  "First few shops": the test shops, the first FIRST_FEW shops to join (kept in the record as `firstFew`),
//           and any shop put in the canary release ring
//   all     every shop
//
// Readers ask through `createRollout` (one read of the platform's records a minute, shared by every caller):
//   offered(id, row)  whether this shop gets feature `id` now
//   paused(id)        whether emergency switch `id` is on
// services/featureRollout.test.js names the code that reads each flag and switch; a new one with no reader fails there.

import { SHOP_FEATURES, featureOf, flagIdOf } from "../control-room/features.js";

/** Where the page keeps its choices: platformState/platformFeatureFlags
 * { flags: { id: { scope, except: { shopId: true|false }, was } }, killSwitches, last }. */
export const FLAG_RECORD = "platformFeatureFlags";
/** Each shop's release ring (control-room/fleetRelease.js): platformState/releaseRings { shops: { shopId: { ring } } }. */
export const RING_RECORD = "releaseRings";
export const FLAG_SCOPES = Object.freeze(["off", "test", "canary", "all"]);

/** One line per feature a shop can have (control-room/features.js), under the id its choice is saved with. */
export const DEFAULT_FLAGS = Object.freeze(SHOP_FEATURES.map((x) => Object.freeze({ id: flagIdOf(x), feature: x.id, label: x.name, summary: x.line, defaultScope: x.starts, ...(x.before ? { before: x.before } : {}), ...(x.needs ? { needs: x.needs } : {}) })));

export const DEFAULT_KILL_SWITCHES = Object.freeze([
  { id: "plaid-sync", label: "Bank updates", summary: "Stops every shop's bank feed from fetching new bank lines. Connected banks stay connected.", defaultPaused: false },
  { id: "shop-helper-calls", label: "AI for every shop", summary: "One switch for all AI: every shop's Helper, website chat and background reading, and your own Ask page. Off means nothing is asked and nothing is spent.", defaultPaused: false, onOff: true },
  { id: "bulk-email", label: "Bulk emails", summary: "Holds newsletters, campaigns, back-in-stock, review requests and bag reminders sent through Colophon. Receipts and order emails keep going.", defaultPaused: false },
  { id: "shop-provisioning", label: "Making new shops", summary: "New sign-ups wait in line instead of having their shop made. They carry on by themselves once resumed.", defaultPaused: false },
]);

const flagOf = (id) => DEFAULT_FLAGS.find((f) => f.id === id);
const switchOf = (id) => DEFAULT_KILL_SWITCHES.find((k) => k.id === id);

/** A flag's rollout from the saved record (or its default). */
export function scopeOf(saved, id) {
  const flag = flagOf(id);
  if (!flag) throw new Error(`There's no feature flag "${id}"`);
  // The six ways to sell were one choice until 24 December 2026: until a way has its own, that one still counts.
  const chosen = saved?.flags?.[id]?.scope ?? (flag.before ? saved?.flags?.[flag.before]?.scope : undefined);
  return FLAG_SCOPES.includes(chosen) ? chosen : flag.defaultScope;
}

/** Whether emergency switch `id` is on, from the saved record (or its default). */
export function pausedIn(saved, id) {
  const kill = switchOf(id);
  if (!kill) throw new Error(`There's no emergency switch "${id}"`);
  const chosen = saved?.killSwitches?.[id]?.paused;
  return typeof chosen === "boolean" ? chosen : kill.defaultPaused;
}

/** Each shop's release ring as the control room saved it: { shopId: { ring } }. */
export async function readRings(platformState) {
  const saved = platformState ? await platformState.get(RING_RECORD) : null;
  return saved?.shops && typeof saved.shops === "object" ? saved.shops : {};
}

/** How many shops "First few" means. */
export const FIRST_FEW = 5;
/** The release rings with the first few shops in the canary one, as the rollouts count them. */
export const earlyRings = (saved, rings = {}) => ({ ...rings, ...Object.fromEntries((saved?.firstFew ?? []).map((shopId) => [shopId, { ring: "canary" }])) });

/** Whether a shop's registry row is inside a rollout. `rings` is releaseRings' `shops`. */
export function inScope(scope, row, rings = {}) {
  if (!row?.shopId || scope === "off") return false;
  if (scope === "all") return true;
  if (row.testShop === true) return scope === "test" || scope === "canary";
  return scope === "canary" && rings?.[row.shopId]?.ring === "canary";
}

/** The shops chosen one by one for a flag, whatever its rollout says: { shopId: true|false }. */
export const exceptOf = (saved, id) => saved?.flags?.[id]?.except ?? {};

/**
 * Whether a shop has flag `id`: its own choice, else the rollout, and only with what the feature needs. Bookings is
 * asked of the shop's own row, where its switch is kept.
 */
export function hasFlag(saved, id, row, rings = {}) {
  if (!row?.shopId) return false;
  const flag = flagOf(id);
  if (!(exceptOf(saved, id)[row.shopId] ?? inScope(scopeOf(saved, id), row, rings))) return false;
  if (!flag.needs) return true;
  if (flag.needs === "bookings") return row.bookingsBeta === true;
  return hasFlag(saved, flagIdOf(featureOf(flag.needs)), row, rings);
}

/**
 * The live reader. `platformState` is the platform's records (clients/stores.js firestorePlatformState). A record
 * that can't be read counts as "nothing chosen": defaults, never a crash, and it is tried again on the next call.
 * The one exception is the AI switch (`onOff`), which counts as off until it can be read.
 */
export function createRollout({ platformState = null, maxAgeMs = 60_000, now = () => Date.now() } = {}) {
  let snap = null;
  let readAt = -Infinity;
  let pending = null;

  async function current() {
    if (snap && now() - readAt < maxAgeMs) return snap;
    pending ??= (async () => {
      try {
        const [saved, rings] = platformState ? await Promise.all([platformState.get(FLAG_RECORD), platformState.get(RING_RECORD)]) : [null, null];
        snap = { saved: saved ?? {}, rings: earlyRings(saved, rings?.shops && typeof rings.shops === "object" ? rings.shops : {}) };
        readAt = now();
      } catch (error) {
        console.error(`feature rollout: the control room's choices couldn't be read, so defaults apply: ${error?.message ?? error}`);
        snap = snap ?? { saved: {}, rings: {}, unread: true };
      } finally {
        pending = null;
      }
      return snap;
    })();
    return pending;
  }

  return {
    async scope(id) { return scopeOf((await current()).saved, id); },
    async offered(id, row) {
      const { saved, rings } = await current();
      return hasFlag(saved, id, row, rings);
    },
    async paused(id) {
      const { saved, unread } = await current();
      // The AI switch spends money when it is wrong: until its record has been read once, AI stays off.
      return unread && switchOf(id)?.onOff ? true : pausedIn(saved, id);
    },
    /** After the control room saves a change, so the next read sees it at once. */
    forget() { snap = null; readAt = -Infinity; },
  };
}

/** For tests and places with no platform records: every flag at its default, every switch off. */
export const defaultRollout = Object.freeze({
  scope: async (id) => scopeOf({}, id),
  offered: async (id, row) => hasFlag({}, id, row, {}),
  paused: async (id) => pausedIn({}, id),
  forget() {},
});
