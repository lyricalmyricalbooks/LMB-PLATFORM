// Platform-wide feature rollout flags and emergency kill switches (E4), stored in platformState.
import { ControlError } from "./controlRoom.js";

export const FLAG_RECORD = "platformFeatureFlags";
export const FLAG_SCOPES = Object.freeze(["off", "test", "canary", "all"]);

export const DEFAULT_FLAGS = Object.freeze([
  { id: "bookings", label: "Bookings (beta)", summary: "Appointments, calendar slots, and booking confirmations.", defaultScope: "test" },
  { id: "ways-to-sell", label: "Ways to sell (beta)", summary: "Digital downloads, subscriptions, bundles, and wholesale.", defaultScope: "test" },
  { id: "bank-feed", label: "Bank feed add-on", summary: "Plaid bank reconciliation inside shop bookkeeping.", defaultScope: "test" },
  { id: "receipt-mail", label: "Receipts by email", summary: "Forward receipts straight into shop bookkeeping.", defaultScope: "test" },
  { id: "sms-reminders", label: "Text-message reminders", summary: "Automated booking reminders billed at cost.", defaultScope: "test" },
  { id: "self-serve-signup", label: "Self-serve sign-ups", summary: "Allow invited brands to create a store automatically.", defaultScope: "all" },
  { id: "custom-domains", label: "Custom domains", summary: "Connect external domains with automatic SSL.", defaultScope: "all" },
]);

export const DEFAULT_KILL_SWITCHES = Object.freeze([
  { id: "plaid-sync", label: "Bank-feed syncs", summary: "Pause all automatic Plaid transaction pulls across shops.", defaultPaused: false },
  { id: "bulk-email", label: "Outbound bulk emails", summary: "Hold marketing and digest mail while transactional receipts keep running.", defaultPaused: false },
  { id: "shop-provisioning", label: "Automated shop creation", summary: "Pause new shop creation jobs until the queue is cleared.", defaultPaused: false },
]);

function countAdopted(id, rows = []) {
  const live = rows.filter((r) => r && r.status === "live" && r.testShop !== true);
  if (id === "bookings") return live.filter((r) => r.publishes?.services === true).length;
  if (id === "ways-to-sell") return live.filter((r) => r.waysToSell && Object.values(r.waysToSell).some(Boolean)).length;
  if (id === "bank-feed") return live.filter((r) => r.billing?.addOns?.bankFeed === true).length;
  if (id === "custom-domains") return live.filter((r) => Array.isArray(r.domains) && r.domains.some((d) => d && !d.free)).length;
  if (id === "self-serve-signup") return live.length;
  return 0;
}

/** Reads all feature flags and kill switches with stored overrides and live adoption counts. */
export async function readFeatureFlags(platformState, rows = []) {
  const saved = (platformState ? await platformState.get(FLAG_RECORD) : null) ?? {};
  const scopeMap = saved.flags ?? {};
  const switchMap = saved.killSwitches ?? {};
  return {
    flags: DEFAULT_FLAGS.map((f) => {
      const override = scopeMap[f.id];
      return {
        ...f,
        scope: FLAG_SCOPES.includes(override?.scope) ? override.scope : f.defaultScope,
        updatedAt: override?.at ?? null,
        updatedBy: override?.by ?? null,
        adoptedCount: countAdopted(f.id, rows),
      };
    }),
    killSwitches: DEFAULT_KILL_SWITCHES.map((k) => {
      const override = switchMap[k.id];
      return {
        ...k,
        paused: typeof override?.paused === "boolean" ? override.paused : k.defaultPaused,
        updatedAt: override?.at ?? null,
        updatedBy: override?.by ?? null,
      };
    }),
  };
}

/** Updates either a feature flag scope or an emergency kill switch. */
export async function updateFeatureFlag(platformState, { id, scope, paused, by, at }) {
  if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
  const flag = DEFAULT_FLAGS.find((f) => f.id === id);
  const kill = DEFAULT_KILL_SWITCHES.find((k) => k.id === id);
  if (!flag && !kill) throw new ControlError(404, "There's no flag or kill switch with that id.");

  const saved = (await platformState.get(FLAG_RECORD)) ?? {};
  const next = { flags: { ...(saved.flags ?? {}) }, killSwitches: { ...(saved.killSwitches ?? {}) } };

  if (flag) {
    if (!FLAG_SCOPES.includes(scope)) throw new ControlError(400, "Pick off, test, canary, or all.");
    next.flags[id] = { scope, by: by ?? null, at };
  } else {
    if (typeof paused !== "boolean") throw new ControlError(400, "Say whether it should be paused (true or false).");
    next.killSwitches[id] = { paused, by: by ?? null, at };
  }

  await platformState.set(FLAG_RECORD, next);
  const snapshot = await readFeatureFlags(platformState);
  return { id, ...(flag ? { scope } : { paused }), ...snapshot };
}
