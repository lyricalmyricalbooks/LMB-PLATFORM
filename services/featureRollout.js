// The control room's Features & flags page (control-room/featureFlags.js), read where it takes effect (8 December
// 2026). Until then the page saved its choices and nothing read them. Each flag's rollout decides which shops get the
// feature; each emergency switch pauses one kind of work across every shop.
//
//   off     no shop is offered it
//   test    only the test shops (Test Press, Test Goods, Test Press US, Test Studio)
//   canary  the test shops, plus every shop put in the canary release ring (Health › Updates › Set ring)
//   all     every shop
//
// Readers ask through `createRollout` (one read of the platform's records a minute, shared by every caller):
//   offered(id, row)  whether this shop gets feature `id` now
//   paused(id)        whether emergency switch `id` is on
// services/featureRollout.test.js names the code that reads each flag and switch; a new one with no reader fails there.

/** Where the page keeps its choices: platformState/platformFeatureFlags { flags: { id: { scope } }, killSwitches }. */
export const FLAG_RECORD = "platformFeatureFlags";
/** Each shop's release ring (control-room/fleetRelease.js): platformState/releaseRings { shops: { shopId: { ring } } }. */
export const RING_RECORD = "releaseRings";
export const FLAG_SCOPES = Object.freeze(["off", "test", "canary", "all"]);

export const DEFAULT_FLAGS = Object.freeze([
  { id: "bookings", label: "Bookings (beta)", summary: "Appointments and booking pages. New shops get it too.", defaultScope: "test" },
  { id: "ways-to-sell", label: "Ways to sell (beta)", summary: "Events, classes, digital goods, donations, memberships and rentals. New shops get them too.", defaultScope: "test" },
  { id: "bank-feed", label: "Bank feed add-on", summary: "Bank lines that arrive by themselves, offered on the shop's Plan page. Waits for the bank company's yes.", defaultScope: "test" },
  { id: "receipt-mail", label: "Receipts by email", summary: "Forward a receipt and it lands in Bookkeeping.", defaultScope: "test" },
  { id: "sms-reminders", label: "Text-message reminders", summary: "Booking reminders by text. Waits for the texting account.", defaultScope: "test" },
  { id: "shop-helper", label: "Shop helper", summary: "The shop's own AI helper. Off until the owner turns it on, and billed at cost.", defaultScope: "test" },
  { id: "custom-domains", label: "Own web addresses", summary: "Connect a web address the shop bought elsewhere.", defaultScope: "all" },
]);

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
  const chosen = saved?.flags?.[id]?.scope;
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

/** Whether a shop's registry row is inside a rollout. `rings` is releaseRings' `shops`. */
export function inScope(scope, row, rings = {}) {
  if (!row?.shopId || scope === "off") return false;
  if (scope === "all") return true;
  if (row.testShop === true) return scope === "test" || scope === "canary";
  return scope === "canary" && rings?.[row.shopId]?.ring === "canary";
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
        snap = { saved: saved ?? {}, rings: rings?.shops && typeof rings.shops === "object" ? rings.shops : {} };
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
      return inScope(scopeOf(saved, id), row, rings);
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
  offered: async (id, row) => inScope(scopeOf({}, id), row, {}),
  paused: async (id) => pausedIn({}, id),
  forget() {},
});
