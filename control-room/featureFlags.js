// Features & flags (Platform › Features & flags): each feature's rollout and the emergency switches. The choices live in
// platformState and take effect where services/featureRollout.js is read (its test lists every reader).
//
// Bookings and Ways to sell have a switch in each shop's own folder (platform/features, bookingsBeta.js and
// waysBeta.js). A rollout change turns them on there for every shop it now covers, and the shop maker does the same for
// each new shop (`applyToNewShop`). Narrowing a rollout turns off only the shops a rollout turned on (kept in the record
// as `applied`), so a shop turned on by hand (Shops › a shop) or by its owner (a Services shop) keeps it.
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { DEFAULT_FLAGS, DEFAULT_KILL_SWITCHES, FLAG_RECORD, FLAG_SCOPES, RING_RECORD, inScope, pausedIn, scopeOf } from "../services/featureRollout.js";
import { WAYS } from "../shared/ways/ways.js";

export { DEFAULT_FLAGS, DEFAULT_KILL_SWITCHES, FLAG_RECORD, FLAG_SCOPES };

/** The flags that switch something on in each shop's own folder, rather than being asked when the shop calls. */
export const SHOP_SWITCH_FLAGS = Object.freeze(["bookings", "ways-to-sell"]);

const live = (rows) => rows.filter((r) => r && r.status === "live" && r.closing?.stage !== "deleted");

/** Shops using each feature now, from the registry row alone. */
function countAdopted(id, rows = []) {
  const shops = live(rows).filter((r) => r.testShop !== true);
  if (id === "bookings") return shops.filter((r) => r.bookingsBeta === true).length;
  if (id === "ways-to-sell") return shops.filter((r) => Array.isArray(r.waysBeta) && r.waysBeta.length > 0).length;
  if (id === "bank-feed") return shops.filter((r) => r.bankFeed?.on === true).length;
  if (id === "receipt-mail") return shops.filter((r) => r.receiptMail?.on === true).length;
  if (id === "custom-domains") return shops.filter((r) => Array.isArray(r.domains) && r.domains.some((d) => d && !d.free)).length;
  return 0;
}

/** Reads every flag and switch with its saved choice, how many shops the rollout covers and how many use it. */
export async function readFeatureFlags(platformState, rows = []) {
  const saved = (platformState ? await platformState.get(FLAG_RECORD) : null) ?? {};
  const rings = (platformState ? await platformState.get(RING_RECORD) : null)?.shops ?? {};
  return {
    flags: DEFAULT_FLAGS.map((f) => {
      const scope = scopeOf(saved, f.id);
      const override = saved.flags?.[f.id];
      return {
        ...f,
        scope,
        updatedAt: override?.at ?? null,
        updatedBy: override?.by ?? null,
        inRollout: live(rows).filter((r) => inScope(scope, r, rings)).length,
        adoptedCount: countAdopted(f.id, rows),
        ...(override?.lastApply ? { lastApply: override.lastApply } : {}),
      };
    }),
    killSwitches: DEFAULT_KILL_SWITCHES.map((k) => {
      const override = saved.killSwitches?.[k.id];
      return { ...k, paused: pausedIn(saved, k.id), updatedAt: override?.at ?? null, updatedBy: override?.by ?? null };
    }),
  };
}

/** Saves a flag's rollout or an emergency switch. Returns the saved record. */
export async function updateFeatureFlag(platformState, { id, scope, paused, by, at, applied, lastApply }) {
  if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
  const flag = DEFAULT_FLAGS.find((f) => f.id === id);
  const kill = DEFAULT_KILL_SWITCHES.find((k) => k.id === id);
  if (!flag && !kill) throw new ControlError(404, "There's no flag or switch with that id.");
  const saved = (await platformState.get(FLAG_RECORD)) ?? {};
  const next = { flags: { ...(saved.flags ?? {}) }, killSwitches: { ...(saved.killSwitches ?? {}) } };
  if (flag) {
    if (!FLAG_SCOPES.includes(scope)) throw new ControlError(400, "Pick off, test, canary or all.");
    const before = saved.flags?.[id] ?? {};
    next.flags[id] = { ...before, scope, by: by ?? null, at, ...(applied ? { applied } : {}), ...(lastApply ? { lastApply } : {}) };
  } else {
    if (typeof paused !== "boolean") throw new ControlError(400, "Say whether it should be paused (true or false).");
    next.killSwitches[id] = { paused, by: by ?? null, at };
  }
  await platformState.set(FLAG_RECORD, next);
  return next;
}

/**
 * The desk behind the page. `bookings` and `ways` are the per-shop desks (bookingsBeta.js, waysBeta.js); `rollout`
 * is the live reader (services/featureRollout.js), told to forget after each change.
 */
export function createFlagDesk({ admins, platformState, registry, activity = null, bookings = null, ways = null, rollout = null, wayList = WAYS, now = () => new Date() }) {
  const at = () => now().toISOString();
  const builtWays = wayList.filter((w) => w.built === true).map((w) => w.id);

  /** Turns the feature on (or off) in one shop's folder. `claims` for a person, null for the shop maker. */
  async function switchShop(id, shopId, on, { claims = null, by }) {
    if (id === "bookings") {
      if (!bookings) throw new ControlError(503, "Bookings isn't connected here.");
      return claims ? bookings.set(claims, { shopId, on }) : bookings.apply({ shopId, on, by });
    }
    if (!ways) throw new ControlError(503, "Ways to sell isn't connected here.");
    const results = [];
    for (const way of builtWays) {
      if (claims) results.push(await ways.set(claims, { shopId, way, on }));
      else if (typeof ways.apply === "function") results.push(await ways.apply({ shopId, way, on, by }));
    }
    return { shopId, on, changed: results.some((r) => r?.changed) };
  }

  /** Brings every live shop in line with flag `id`'s new rollout. Returns what was turned on and off, and problems. */
  async function apply(claims, id, scope, before, by) {
    const rows = live(await registry.listShops());
    const rings = (await platformState.get(RING_RECORD))?.shops ?? {};
    const appliedBefore = new Set(Array.isArray(before?.applied) ? before.applied : []);
    const applied = new Set(appliedBefore);
    const turnedOn = [], turnedOff = [], problems = [];
    for (const row of rows) {
      const want = inScope(scope, row, rings);
      if (!want && !appliedBefore.has(row.shopId)) continue;
      try {
        const out = await switchShop(id, row.shopId, want, { claims, by });
        // Only a shop the rollout itself switched on is the rollout's to switch off later.
        if (want) { if (out?.changed) { applied.add(row.shopId); turnedOn.push(row.shopId); } }
        else { applied.delete(row.shopId); if (out?.changed) turnedOff.push(row.shopId); }
      } catch (failure) {
        problems.push({ shopId: row.shopId, pressName: row.pressName ?? row.shopId, problem: failure.message });
      }
    }
    return { applied: [...applied].sort(), turnedOn, turnedOff, problems };
  }

  return {
    async flags(claims) {
      adminOf(claims, admins, now().getTime());
      return readFeatureFlags(platformState, await registry.listShops());
    },

    /** Changes a rollout (then brings the shops in line) or an emergency switch. Logged in the activity log. */
    async setFlag(claims, { id, scope, paused } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const stamp = at();
      const saved = (await platformState?.get(FLAG_RECORD)) ?? {};
      let result = null;
      await updateFeatureFlag(platformState, { id, scope, paused, by, at: stamp });
      if (SHOP_SWITCH_FLAGS.includes(id)) {
        result = await apply(claims, id, scope, saved.flags?.[id], by);
        const lastApply = { at: stamp, on: result.turnedOn.length, off: result.turnedOff.length, problems: result.problems.length };
        await updateFeatureFlag(platformState, { id, scope, by, at: stamp, applied: result.applied, lastApply });
      }
      rollout?.forget();
      if (activity) await activity.record(activityEntry({ at: stamp, by, what: "flag-changed", detail: { id, scope: scope ?? null, paused: paused ?? null, ...(result ? { on: result.turnedOn.length, off: result.turnedOff.length, problems: result.problems.length } : {}) } }));
      return { id, ...(scope !== undefined ? { scope } : {}), ...(paused !== undefined ? { paused } : {}), ...(result ? { turnedOn: result.turnedOn, turnedOff: result.turnedOff, problems: result.problems } : {}), ...(await readFeatureFlags(platformState, await registry.listShops())) };
    },

    /**
     * A shop the shop maker just finished: switch on each per-shop flag whose rollout covers it, and remember that the
     * rollout did it. Never turns anything off. Safe to repeat. Problems are returned, never thrown.
     */
    async applyToNewShop(shopId) {
      const row = await registry.getShop(shopId);
      if (!row || row.status !== "live") return { shopId, turnedOn: [], problems: [] };
      const saved = (await platformState.get(FLAG_RECORD)) ?? {};
      const rings = (await platformState.get(RING_RECORD))?.shops ?? {};
      const turnedOn = [], problems = [];
      for (const id of SHOP_SWITCH_FLAGS) {
        if (!inScope(scopeOf(saved, id), row, rings)) continue;
        try {
          const out = await switchShop(id, shopId, true, { by: "rollout" });
          if (!out?.changed) continue;
          turnedOn.push(id);
          const fresh = (await platformState.get(FLAG_RECORD)) ?? {};
          const entry = fresh.flags?.[id] ?? { scope: scopeOf(fresh, id) };
          const applied = [...new Set([...(entry.applied ?? []), shopId])].sort();
          await platformState.set(FLAG_RECORD, { ...fresh, flags: { ...(fresh.flags ?? {}), [id]: { ...entry, applied } } });
        } catch (failure) {
          problems.push({ id, problem: failure.message });
        }
      }
      return { shopId, turnedOn, problems };
    },
  };
}

//   GET  /api/control/flags: every rollout and emergency switch
//   POST /api/control/flags/set { id, scope } | { id, paused }: change one (a rollout also switches the shops it covers)
export function flagRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/flags": (claims) => desk.flags(claims),
    "POST /api/control/flags/set": (claims, request) => desk.setFlag(claims, body(request)),
  };
}
