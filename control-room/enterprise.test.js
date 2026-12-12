import { test } from "node:test";
import assert from "node:assert/strict";
import { computeShopHealthScore, ticketSla } from "./healthScore.js";
import { createFlagDesk, flagRoutes, readFeatureFlags, updateFeatureFlag } from "./featureFlags.js";
import { createIncident, readIncidents, updateIncident } from "./incidents.js";
import { saveShopRing, summarizeFleet } from "./fleetRelease.js";
import { computeRevenueIntel } from "./revenueMetrics.js";
import { MAX_BULK, runBulk } from "./bulkActions.js";
import { createControlRoom, controlRoomAdmins, profilePublisher } from "./controlRoom.js";
import { controlRoutes } from "./routes.js";
import { createPlatformControls, platformRoutes } from "./platformControls.js";
import { createSupportInbox } from "../services/support/inbox.js";
import { supportRoutes } from "../services/support/routes.js";
import { createApi } from "../signup/api.js";
const fakeAuditLog = () => ({ ready: async () => true, write: async () => {} });
const fakeEmail = () => ({ sendPlatform: async () => ({ sent: true }) });
const fakeProfileFiles = (files = {}) => ({ read: async (id) => files[id] ?? "", write: async (id, text) => { files[id] = text; } });
const fakeRegistry = (rows = []) => ({
  listShops: async () => rows,
  getShop: async (id) => rows.find((r) => r.shopId === id) ?? null,
  getProfile: async (id) => rows.find((r) => r.shopId === id) ?? null,
  saveProfile: async () => {},
  readReleaseChecks: async () => [],
  recordEvent: async () => {},
});
const fakeVerifyIdToken = (tokens) => async (t) => {
  if (!tokens[t]) throw new Error("Unauthorized");
  return tokens[t];
};

const ADMIN = { uid: "admin-1", email: "owner@example.com", email_verified: true, auth_time: Math.floor(Date.now() / 1000), firebase: { sign_in_second_factor: "totp" } };
const SHOP_USER = { uid: "shop-1", email: "press@fable.example", email_verified: true, auth_time: Math.floor(Date.now() / 1000) };

function fakePlatformState() {
  const map = new Map();
  return {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => { map.set(k, v); },
  };
}

function fakeActivityStore() {
  const entries = [];
  return {
    record: async (e) => { entries.unshift(e); },
    list: async ({ shopId = null, limit = 200 } = {}) =>
      entries.filter((e) => !shopId || e.shopId === shopId).slice(0, limit),
  };
}

test("E5: computeShopHealthScore and ticketSla return deterministic scores and SLA states", () => {
  const healthy = computeShopHealthScore({ health: { level: "ok" }, billingStatus: "active" });
  assert.equal(healthy.score, 100);
  assert.equal(healthy.grade, "healthy");

  const critical = computeShopHealthScore({
    health: { level: "problem", reasons: ["DNS missing"] },
    billingStatus: "past_due",
    payoutsPaused: true,
    drift: { level: "drifting" },
  });
  assert.equal(critical.score, 10);
  assert.equal(critical.grade, "critical");
  assert.equal(critical.deductions.length, 4);

  const now = Date.parse("2026-12-07T18:00:00Z");
  assert.equal(ticketSla({ status: "open", updatedAt: "2026-12-07T17:30:00Z" }, now).state, "ok");
  assert.equal(ticketSla({ status: "open", updatedAt: "2026-12-07T12:00:00Z" }, now).state, "warn");
  assert.equal(ticketSla({ status: "open", updatedAt: "2026-12-06T12:00:00Z" }, now).state, "breached");
  assert.equal(ticketSla({ status: "closed", updatedAt: "2026-12-01T12:00:00Z" }, now).state, "ok");
});

test("E4: featureFlags reads defaults, persists rollout scopes, and toggles emergency switches", async () => {
  const state = fakePlatformState();
  const initial = await readFeatureFlags(state, [
    { shopId: "a", status: "live", testShop: false, bookingsBeta: true },
    { shopId: "t", status: "live", testShop: true, bookingsBeta: true },
  ]);
  const bookings = initial.flags.find((f) => f.id === "bookings");
  assert.equal(bookings.adoptedCount, 1);
  assert.equal(bookings.scope, "test");
  assert.equal(bookings.inRollout, 1);

  await updateFeatureFlag(state, { id: "bookings", scope: "canary", by: ADMIN.email, at: "2026-12-07T12:00:00Z" });
  assert.equal((await readFeatureFlags(state)).flags.find((f) => f.id === "bookings").scope, "canary");

  await updateFeatureFlag(state, { id: "plaid-sync", paused: true, by: ADMIN.email, at: "2026-12-07T12:05:00Z" });
  assert.equal((await readFeatureFlags(state)).killSwitches.find((k) => k.id === "plaid-sync").paused, true);
});

test("E6: incidents lifecycle tracks active, timeline updates, and resolved history", async () => {
  const state = fakePlatformState();
  const { incident } = await createIncident(state, { title: "Stripe webhook delay", severity: "major", area: "Payments", by: ADMIN.email, at: "2026-12-07T12:00:00Z" });
  assert.equal(incident.state, "investigating");
  assert.equal((await readIncidents(state)).active.length, 1);

  await updateIncident(state, { id: incident.id, state: "identified", note: "Upstream queue backed up", by: ADMIN.email, at: "2026-12-07T12:15:00Z" });
  await updateIncident(state, { id: incident.id, state: "resolved", note: "Cleared", by: ADMIN.email, at: "2026-12-07T12:45:00Z" });

  const after = await readIncidents(state);
  assert.equal(after.active.length, 0);
  assert.equal(after.history.length, 1);
  assert.equal(after.history[0].timeline.length, 3);
});

test("E2: fleetRelease summarizes version distribution, lagging shops, and ring overrides", async () => {
  const state = fakePlatformState();
  await saveShopRing(state, { shopId: "fable", ring: "canary", by: ADMIN.email, at: "2026-12-07T12:00:00Z" });
  const overrides = await (await import("./fleetRelease.js")).readRingOverrides(state);
  const fleet = summarizeFleet({
    rows: [
      { shopId: "test-press", status: "live", testShop: true, release: { version: "v2", updatedAt: "2026-12-07T10:00:00Z" } },
      { shopId: "fable", status: "live", testShop: false, release: { version: "v2", updatedAt: "2026-12-07T10:00:00Z" } },
      { shopId: "quill", status: "live", testShop: false, release: { version: "v1", updatedAt: "2026-12-06T10:00:00Z" } },
    ],
    ringOverrides: overrides,
    now: new Date("2026-12-07T15:00:00Z"),
  });
  assert.equal(fleet.totalLive, 3);
  assert.equal(fleet.latestVersion, "v2");
  assert.equal(fleet.laggingCount, 1);
  assert.deepEqual(fleet.ringCounts, { test: 1, canary: 1, general: 1, pinned: 0 });
  assert.equal(typeof fleet.window.open, "boolean");
});

test("E3: computeRevenueIntel computes MRR, ARPU, gross margin, and low-margin shops", () => {
  const intel = computeRevenueIntel({
    rows: [
      { shopId: "fable", pressName: "Fable", status: "live", billing: { status: "active", plan: "both", amount: 5000 }, spending: { amount: 5 }, createdAt: "2026-12-01T00:00:00Z" },
      { shopId: "quill", pressName: "Quill", status: "live", billing: { status: "active", plan: "shop", amount: 2000 }, spending: { amount: 12 }, createdAt: "2026-10-01T00:00:00Z" },
      { shopId: "trial", pressName: "Trial", status: "live", billing: { status: "trialing", plan: "shop" }, createdAt: "2026-12-05T00:00:00Z" },
    ],
    settings: { currency: "CAD", prices: { shop: 2000, stockroom: 2000, both: 3500 } },
    now: new Date("2026-12-07T12:00:00Z"),
  });
  assert.equal(intel.mrrCents, 7000);
  assert.equal(intel.payingCount, 2);
  assert.equal(intel.trialCount, 1);
  assert.equal(intel.arpuCents, 3500);
  assert.equal(intel.totalCostCents, 1700);
  assert.equal(intel.grossMarginPct, 76);
  assert.equal(intel.lowMarginShops.length, 1);
  assert.equal(intel.lowMarginShops[0].shopId, "quill");
});

test("E1: runBulk isolates per-shop failures and enforces MAX_BULK", async () => {
  const res = await runBulk({
    shopIds: ["a", "b", "a"],
    action: "check",
    handler: async (id) => {
      if (id === "b") throw new Error("Shop offline");
      return { checked: true };
    },
  });
  assert.equal(res.total, 2);
  assert.equal(res.succeeded, 1);
  assert.equal(res.failed, 1);

  await assert.rejects(
    runBulk({ shopIds: Array.from({ length: MAX_BULK + 1 }, (_, i) => `s-${i}`), action: "check", handler: async () => {} }),
    /at most 50/,
  );
});

test("HTTP integration: enterprise control routes, activity filters, and support internalNotes privacy", async () => {
  const registry = fakeRegistry([
    { shopId: "fable", pressName: "Fable & Ink", ownerEmail: "press@fable.example", status: "live", plan: "both", release: { version: "v1" }, billing: { status: "active", amount: 5000 } },
  ]);
  const auditLog = fakeAuditLog();
  const profileFiles = fakeProfileFiles({ fable: 'window.SHOP = { shopId: "fable" };' });
  const platformState = fakePlatformState();
  const activity = fakeActivityStore();
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN.email });
  const email = fakeEmail();

  const room = createControlRoom({
    registry, auditLog, profileFiles, publish: profilePublisher({ deploy: async () => {}, registry }),
    admins, platformState, activity, email,
    selfCheck: { check: async () => [{ ok: true }] },
  });
  const controls = createPlatformControls({ admins, settingsStore: platformState, activity });

  const tickets = new Map();
  const support = createSupportInbox({
    store: {
      get: async (id) => tickets.get(id) ?? null,
      put: async (id, t) => { tickets.set(id, t); },
      list: async ({ status }) => [...tickets.values()].filter((t) => t.status === status),
      listByEmail: async (e) => [...tickets.values()].filter((t) => t.email === e),
      countSince: async () => 0,
    },
    email,
    registry,
    roleIn: async () => true,
    settings: { supportEmail: "help@example.com" },
    admins,
  });

  const api = createApi({
    signup: {},
    verifyIdToken: fakeVerifyIdToken({ admin: ADMIN, press: SHOP_USER }),
    settings: () => ({}),
    routes: { ...controlRoutes(room), ...platformRoutes(controls), ...supportRoutes(support), ...flagRoutes(createFlagDesk({ admins, platformState, registry, activity })) },
  });
  const call = (who, method, path, body) => api({ method, path, headers: { authorization: `Bearer ${who}` }, body });

  // RBAC: non-admin denied
  assert.equal((await call("press", "GET", "/api/control/fleet")).status, 403);
  assert.equal((await call("press", "GET", "/api/control/flags")).status, 403);

  // Admin routes
  assert.equal((await call("admin", "GET", "/api/control/fleet")).status, 200);
  assert.equal((await call("admin", "POST", "/api/control/fleet/ring", { shopId: "fable", ring: "canary" })).status, 200);
  assert.equal((await call("admin", "GET", "/api/control/revenue-intel")).status, 200);
  assert.equal((await call("admin", "POST", "/api/control/flags/set", { id: "bookings", scope: "all" })).status, 200);
  assert.equal((await call("admin", "POST", "/api/control/bulk", { action: "check", shopIds: ["fable"] })).status, 200);
  assert.equal((await call("admin", "GET", "/api/control/team")).status, 200);
  assert.equal((await call("admin", "POST", "/api/control/incidents/open", { title: "Slow checkout", severity: "minor" })).status, 200);

  // Activity filter by action (`what`)
  const filtered = await call("admin", "POST", "/api/control/activity", { what: "bulk-" });
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.entries.length, 1);

  // Support SLA, internal notes, assignee — internal fields must NEVER leak to press
  const opened = await call("press", "POST", "/api/support/open", { subject: "Need help", body: "Cannot upload my cover image.", requestId: "req-12345678" });
  const tid = opened.body.ticket.id;
  await call("admin", "POST", "/api/control/support/assign", { id: tid, assignee: ADMIN.email });
  await call("admin", "POST", "/api/control/support/note", { id: tid, body: "VIP press, prioritize." });

  const adminList = await call("admin", "POST", "/api/control/support", { status: "open" });
  assert.equal(adminList.body.tickets[0].assignee, ADMIN.email);
  assert.equal(adminList.body.tickets[0].internalNotes.length, 1);
  assert.ok(adminList.body.tickets[0].sla);

  const pressMine = await call("press", "GET", "/api/support/mine");
  assert.equal(pressMine.body.tickets[0].internalNotes, undefined);
  assert.equal(pressMine.body.tickets[0].assignee, undefined);
});

test("a problem emails the shops picked, the same shops hear it's fixed, and the status page is published each time", async () => {
  const registry = fakeRegistry([
    { shopId: "fable", pressName: "Fable & Ink", ownerEmail: "press@fable.example", status: "live", health: { checks: { checkout: { ok: false } } } },
    { shopId: "moth", pressName: "Moth Press", ownerEmail: "owner@moth.example", status: "live", health: { checks: { checkout: { ok: true } } } },
    { shopId: "test", pressName: "Test Press", ownerEmail: "admin@example.com", status: "live", testShop: true, health: { checks: { checkout: { ok: false } } } },
    { shopId: "new", pressName: "New Press", ownerEmail: "new@example.com", status: "making" },
  ]);
  const sent = [];
  const email = { sendPlatform: async (message) => { sent.push(message); return { sent: true }; } };
  let published = 0;
  const room = createControlRoom({
    registry, auditLog: fakeAuditLog(), profileFiles: fakeProfileFiles(), platformState: fakePlatformState(), activity: fakeActivityStore(),
    admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN.email }), email, statusPublisher: async () => { published += 1; },
  });

  const opened = await room.openIncident(ADMIN, { title: "Checkout is slow", area: "Checkout", tell: "trouble" });
  assert.equal(opened.told, 1, "only the live, non-test shop failing its checks");
  assert.deepEqual(sent.map((m) => [m.kind, m.to]), [["problem-started", "press@fable.example"]]);
  assert.match(sent[0].data.link, /\/status\/$/);
  assert.deepEqual(opened.incident.told, ["fable"]);
  assert.equal(published, 1);

  await room.updateIncident(ADMIN, { id: opened.incident.id, state: "identified", note: "A card company is slow." });
  assert.equal(sent.length, 1, "no email for a step along the way");
  const fixed = await room.updateIncident(ADMIN, { id: opened.incident.id, state: "resolved", note: "Every order went through." });
  assert.equal(fixed.told, 1);
  assert.deepEqual(sent.at(-1), { ...sent.at(-1), kind: "problem-fixed", to: "press@fable.example" });
  assert.equal(sent.at(-1).data.note, "Every order went through.");
  assert.equal(published, 3);

  const all = await room.openIncident(ADMIN, { title: "Emails are late", tell: "all" });
  assert.equal(all.told, 2);
  assert.equal((await room.openIncident(ADMIN, { title: "Tiny thing", tell: "none" })).told, 0);
  await assert.rejects(room.openIncident(ADMIN, { title: "Who?", tell: "everyone" }), /Pick who to email/);
});

test("Revenue uses registry costs and keeps home-currency averages aligned with Today", () => {
  const rows = [
    { shopId: "ca", billing: { status: "active", amount: 2000 }, spending: { costAmount: 12.25, currency: "CAD" } },
    { shopId: "us", billing: { status: "active", amount: 3000, currency: "USD" }, spending: { costAmount: 25, currency: "USD" } },
    { shopId: "trial", billing: { status: "trialing" }, spending: { costAmount: 1 } },
  ];
  const intel = computeRevenueIntel({ rows });
  assert.equal(intel.totalCostCents, 1325);
  assert.equal(intel.mrrCents, 2000);
  assert.equal(intel.mrrCents, intel.weeklyDigest.income);
  assert.equal(intel.payingCount, 2);
  assert.equal(intel.arpuCents, 2000);
  assert.equal(intel.grossMarginPct, 34);
  assert.deepEqual(intel.lowMarginShops.map((shop) => shop.shopId), ["ca"]);
});

test("Revenue cannot report a margin without income or across unmatched currencies", () => {
  assert.equal(computeRevenueIntel().grossMarginPct, null);
  const row = { shopId: "ca", billing: { status: "active", amount: 2000 }, spending: { costAmount: 15, currency: "USD" } };
  const intel = computeRevenueIntel({ rows: [row] });
  assert.equal(intel.totalCostCents, 0);
  assert.equal(intel.grossMarginPct, null);
  assert.deepEqual(intel.lowMarginShops, []);
});
