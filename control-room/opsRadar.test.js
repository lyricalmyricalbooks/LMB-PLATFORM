import { test } from "node:test";
import assert from "node:assert/strict";
import { drillDone } from "./ui/runUi.js";
import { summarizeDomainsFleet } from "./domainsFleet.js";
import { waitsFor } from "./ui/addressWords.js";
import { summarizeBackupRadar } from "./backupRadar.js";
import { summarizeDeliverability } from "./deliverabilityDesk.js";
import { summarizePricingAudit } from "./pricingAudit.js";
import { createControlRoom, controlRoomAdmins, profilePublisher } from "./controlRoom.js";
import { controlRoutes } from "./routes.js";
import { createApi } from "../signup/api.js";

const ADMIN = { uid: "admin-1", email: "owner@example.com", email_verified: true, auth_time: Math.floor(Date.now() / 1000), firebase: { sign_in_provider: "google.com" } };
const PRESS = { uid: "press-1", email: "press@fable.example", email_verified: true, auth_time: Math.floor(Date.now() / 1000) };

test("P1+P6: summarizeDomainsFleet counts live, pending, down, expiring domains and external pipes", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const out = summarizeDomainsFleet({
    now,
    rows: [
      {
        shopId: "a", pressName: "A Press", status: "live",
        domains: [
          { name: "a.example", state: "live", expiresAt: "2026-12-20T00:00:00Z" },
          { name: "sub.a.example", free: true, state: "live" },
        ],
        payments: { provider: "stripe", detailsSubmitted: true, payoutsEnabled: false },
      },
      {
        shopId: "b", pressName: "B Press", status: "live",
        domains: [{ name: "b.example", state: "live", downSince: "2026-12-07T10:00:00Z" }],
      },
      {
        shopId: "c", pressName: "C Press", status: "live",
        domains: [{ name: "c.example", state: "securing", expiresAt: "2027-06-01T00:00:00Z" }],
      },
    ],
  });
  assert.deepEqual(out.counts, { total: 3, live: 1, pending: 1, stuck: 0, down: 1, expiringSoon: 1 });
  assert.equal(out.domains[0].domain, "b.example");
  assert.equal(out.domains[1].domain, "a.example");
  assert.equal(out.externalPipes.payoutsPaused, 1);
  assert.equal(out.externalPipes.downDomains, 1);
});

test("P2: summarizeBackupRadar tracks fresh, stale, and restore-drill history", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const out = summarizeBackupRadar({
    now,
    rows: [
      {
        shopId: "fresh", pressName: "Fresh", status: "live",
        health: { checks: { backup: { ok: true, at: "2026-12-07T06:00:00Z" } } },
        restoreDrill: { at: "2026-12-01T04:00:00Z", ok: true, folder: "backups/2026-12-01/" },
      },
      {
        shopId: "stale", pressName: "Stale", status: "live",
        health: { checks: { backup: { ok: true, at: "2026-12-01T06:00:00Z" } } },
      },
    ],
  });
  assert.equal(out.counts.totalLive, 2);
  assert.equal(out.counts.healthyBackups, 1);
  assert.equal(out.counts.failingOrStale, 1);
  assert.equal(out.lastDrill.shopId, "fresh");
  assert.equal(out.shops[0].shopId, "stale");
});

test("the backups page knows when a try is on its way, and when this month's is done", () => {
  const now = new Date("2026-12-24T20:00:00Z");
  const rows = (at, ok) => [{ shopId: "a", pressName: "A", status: "live", restoreDrill: { at, ok } }];
  const look = (row, drillRequest = null) => { const { drillAsked = false, lastDrill } = summarizeBackupRadar({ now, rows: row, drillRequest }); return [drillAsked, drillDone(lastDrill, now)]; };
  const failed = rows("2026-12-01T09:00:00Z", false);
  assert.deepEqual(look(failed), [false, false], "a failed one can be tried again");
  assert.deepEqual(look(failed, { id: "r", at: "2026-12-24T19:00:00Z", state: "waiting" }), [true, false]);
  assert.deepEqual(look(failed, { id: "r", at: "2026-12-24T19:00:00Z", state: "started", startedAt: "2026-12-24T19:30:00Z" }), [true, false]);
  assert.deepEqual(look(failed, { id: "r", at: "2026-12-24T09:00:00Z", state: "started", startedAt: "2026-12-24T10:00:00Z" }), [false, false], "one that never reported back frees the button");
  assert.deepEqual(look(rows("2026-12-24T19:40:00Z", true), { id: "r", at: "2026-12-24T19:00:00Z", state: "started", startedAt: "2026-12-24T19:30:00Z" }), [false, true]);
  assert.deepEqual(look(rows("2026-11-01T09:00:00Z", true)), [false, false]);
});

test("P3: summarizeDeliverability computes 7-day rates and ranks paused/at-risk shops first", async () => {
  const out = await summarizeDeliverability({
    rows: [
      { shopId: "ok", pressName: "OK Press", status: "live" },
      { shopId: "bad", pressName: "Bad Press", status: "live" },
    ],
    delivery: async (id) => (id === "bad"
      ? { email: { sent: 100, bounced: 6, complained: 1 }, payments: { received: 5, failed: 0 } }
      : { email: { sent: 200, bounced: 1, complained: 0 }, payments: { received: 10, failed: 0 } }),
    newsletters: { isPaused: async (id) => id === "bad" },
  });
  assert.equal(out.pausedCount, 1);
  assert.equal(out.totals.sent, 300);
  assert.equal(out.totals.bounced, 7);
  assert.equal(out.shops[0].shopId, "bad");
});

test("P4: summarizePricingAudit lists shops on a fee of their own", () => {
  const out = summarizePricingAudit({
    rows: [
      { shopId: "f1", pressName: "Usual Fee", status: "live", billing: { status: "active" } },
      { shopId: "c1", pressName: "Custom Fee", status: "live", platformFee: { basisPoints: 100, refunded: true } },
    ],
    feeDefaults: { basisPoints: 0, refunded: false },
  });
  assert.equal(out.customFees.length, 1);
  assert.equal(out.customFees[0].basisPoints, 100);
});

test("HTTP integration: domains-fleet, backups, deliverability, and pricing-audit are admin-only", async () => {
  const rows = [
    { shopId: "fable", pressName: "Fable", ownerEmail: "press@fable.example", status: "live", billing: { status: "active" }, domains: [{ name: "fable.example", state: "live" }] },
  ];
  const registry = {
    listShops: async () => rows,
    getShop: async (id) => rows.find((r) => r.shopId === id) ?? null,
    getProfile: async (id) => rows.find((r) => r.shopId === id) ?? null,
    saveProfile: async () => {},
    readReleaseChecks: async () => [],
    recordEvent: async () => {},
  };
  const room = createControlRoom({
    registry,
    auditLog: { ready: async () => true, write: async () => {} },
    profileFiles: { read: async () => "", write: async () => {} },
    publish: profilePublisher({ deploy: async () => {}, registry }),
    admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN.email }),
    settings: async () => ({}),
  });
  const api = createApi({
    signup: {},
    verifyIdToken: async (t) => (t === "admin" ? ADMIN : PRESS),
    settings: () => ({}),
    routes: controlRoutes(room),
  });
  const call = (who, path) => api({ method: "GET", path, headers: { authorization: `Bearer ${who}` } });

  for (const path of ["/api/control/domains-fleet", "/api/control/backups", "/api/control/deliverability", "/api/control/pricing-audit"]) {
    assert.equal((await call("press", path)).status, 403);
    assert.equal((await call("admin", path)).status, 200);
  }
});

test("the oldest required copy controls freshness even when the probe just ran", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const shopAt = now.toISOString();
  const make = (shopId, stockroomAt) => ({ shopId, status: "live", plan: "both",
    health: { checkedAt: shopAt, checks: { backup: { ok: true, memo: { shopAt, stockroomAt } } } } });
  const result = summarizeBackupRadar({ now, rows: [make("boundary", "2026-12-06T10:00:00Z"),
    make("late", "2026-12-06T09:59:59Z"), make("missing", null), make("invalid", "2099-01-01")] });
  assert.equal(result.counts.healthyBackups, 1);
  assert.equal(result.counts.needsReview, 3);
  assert.equal(result.shops.at(-1).shopId, "boundary");
  assert.equal(result.shops.at(-1).backupAgeHours, 26);
  assert.equal(result.shops.find(s => s.shopId === "missing").backupAt, null);
});

test("addresses nobody finished: why, for how long, whether we wrote, and names bought but not connected", () => {
  const at = (days) => new Date(Date.parse("2026-12-24T12:00:00Z") - days * 86_400_000).toISOString();
  const { counts, domains } = summarizeDomainsFleet({ now: new Date("2026-12-24T12:00:00Z"), rows: [
    { shopId: "fern", pressName: "Fern", domains: [{ name: "fern.example", state: "waiting_dns", addedAt: at(4), connect: { seller: "GoDaddy", askedAt: at(3) }, needs: { kind: "lines", left: 2 }, reminded: { for: at(3), sent: { 1: at(2) } } }] },
    { shopId: "kiln", pressName: "Kiln", domains: [{ name: "kiln.example", state: "waiting_dns", addedAt: at(0.2), needs: { kind: "lines", left: 1 } }] },
    { shopId: "moth", pressName: "Moth", wantedDomain: { name: "moth.example", at: at(5), boughtAt: at(2) } },
  ] });
  assert.equal(counts.stuck, 2);
  assert.deepEqual(domains.map((d) => [d.domain, d.stuckDays]), [["fern.example", 3], ["moth.example", 2], ["kiln.example", 0]]);
  assert.equal(domains[0].remindedAt, at(2));
  assert.equal(waitsFor(domains[0].needs, domains[0].seller), "The owner still has 2 lines to add at GoDaddy.");
  assert.match(waitsFor(domains[1].needs), /isn’t connected/);
  assert.equal(waitsFor(null), "");
});
