// Today (code plan 9.2): counts by billing state, monthly income, and the needs-you list.
import { TIERED_PRICES_ENV } from "../services/billing/fakes.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monthlyCents, needSnoozed, SNOOZABLE, todaySummary } from "./today.js";
import { platformSettings } from "../services/settings.js";

const NOW = new Date("2026-10-28T12:00:00Z");
const settings = platformSettings(TIERED_PRICES_ENV);
const shop = (shopId, billing, extra = {}) => ({ shopId, pressName: shopId, plan: billing?.plan ?? "both", status: "live", createdAt: "2026-09-01T00:00:00Z", billing, ...extra });

const rows = [
  shop("trial-a", { status: "trialing", access: "open", plan: "shop" }, { createdAt: "2026-10-26T00:00:00Z" }),
  shop("paying-both", { status: "active", access: "open", plan: "both" }),
  shop("old-price", { status: "active", access: "open", plan: "shop", amount: 2500 }),
  shop("retrying", { status: "past_due", access: "open", plan: "stockroom" }),
  shop("paused", { status: "paused", access: "paused", plan: "shop" }),
  shop("ended", { status: "canceled", access: "closed", plan: "shop" }),
  shop("abuse", { status: "active", access: "open", plan: "shop" }, { closure: { by: "a", reason: "stolen cards", at: "2026-10-27" } }),
  shop("platform-test", { status: "active", access: "open", plan: "both" }, { testShop: true }),
];

test("counts each billing state once and leaves the test shop out", () => {
  const { counts } = todaySummary({ rows, settings, now: NOW });
  assert.deepEqual(counts, { shops: 7, live: 6, trial: 1, paying: 4, paused: 2, closed: 1, signupsThisWeek: 1, failedPayments: 1 });
});

test("monthly income: paying shops at their price; trials, pauses and the test shop count nothing", () => {
  assert.equal(monthlyCents(rows[0], settings), 0);
  assert.equal(monthlyCents(rows[2], settings), 2500);
  assert.equal(monthlyCents(rows[7], settings), 0);
  const { monthlyIncome, currency } = todaySummary({ rows, settings, now: NOW });
  // both 3900 + old price 2500 + retrying stockroom 1900 + closed-for-abuse shop 2900 (still billed)
  assert.equal(monthlyIncome, 3900 + 2500 + 1900 + 2900);
  assert.equal(currency, "CAD");
});

test("needs you: broken shops, failed payments, the queues and stuck sign-ups, each pointing at its place", () => {
  const broken = shop("broken", { status: "active", access: "open", plan: "shop" }, { health: { checks: { checkout: { ok: false, detail: "500 from checkout" } } } });
  const { needs } = todaySummary({
    rows: [...rows, broken], settings, now: NOW,
    profiles: Object.fromEntries([...rows, broken].map((r) => [r.shopId, { siteUrl: "https://x.example" }])),
    checks: { "platform-test": [{ ok: true }] },
    open: { paused: [{ problem: "release behind" }] },
    support: [{ id: "t1" }, { id: "t2" }], recoveries: [{ id: "r1" }],
    making: [{ shopId: "new-a", status: "failed", canRetry: true }, { shopId: "new-b", status: "making" }],
  });
  assert.deepEqual(needs.map((n) => n.kind), ["shop", "shop", "payment", "billed", "repairs", "support", "recovery", "signup"]);
  assert.match(needs.find((n) => n.shopId === "broken").words, /checkout check is failing/);
  assert.equal(needs.find((n) => n.kind === "support").words, "2 support requests waiting");
  assert.equal(needs.find((n) => n.kind === "signup").go, "#making");
  assert.equal(needs.find((n) => n.kind === "billed").shopId, "abuse", "closed from here, and its card is still charged");
  // Every line the page offers to put aside can be (app.js TODAY_SNOOZABLE).
  const offered = readFileSync(new URL("./app.js", import.meta.url), "utf8").match(/const TODAY_SNOOZABLE = new Set\(\[(.*?)\]\)/)[1];
  assert.deepEqual([...offered.matchAll(/"(\w+)"/g)].map((m) => m[1]).sort(), [...SNOOZABLE].sort());
  // The queues carry their count, for the badges in the side menu.
  assert.equal(needs.find((n) => n.kind === "support").count, 2);
  assert.deepEqual(todaySummary({ rows: [], settings, now: NOW }).needs, []);
});

test("needs you: a web address that stopped opening its shop, or runs out within two weeks", () => {
  const soon = new Date(NOW.getTime() + 5 * 86_400_000).toISOString();
  const later = new Date(NOW.getTime() + 60 * 86_400_000).toISOString();
  const { needs } = todaySummary({ rows: [
    shop("moth", { status: "active" }, { domains: [{ name: "mothpress.example", state: "waiting_dns", brokeAt: NOW.toISOString(), brokenEmailedAt: NOW.toISOString() }] }),
    shop("wasp", { status: "active" }, { domains: [{ name: "wasp.example", state: "live", expiresAt: soon }, { name: "fine.example", state: "live", expiresAt: later }] }),
  ], settings, now: NOW });
  assert.deepEqual(needs.filter((n) => n.kind === "domain").map((n) => n.words), [
    "moth: mothpress.example stopped opening the shop (the press was emailed)",
    "wasp: wasp.example runs out in 5 days unless renewed",
  ]);
});

test("needs you: a press whose store still isn't made a day after signing up, pointing at the Setting up page", () => {
  const opening = [{ pressId: "press-1", pressName: "Wren & Ash", openedAt: new Date(NOW.getTime() - 30 * 3_600_000).toISOString() },
    { pressId: "press-2", pressName: "", ownerEmail: "ivy@example.com", openedAt: new Date(NOW.getTime() - 3 * 86_400_000).toISOString() }];
  const { needs } = todaySummary({ rows: [], settings, opening, now: NOW });
  assert.deepEqual(needs.filter((n) => n.kind === "opening").map((n) => [n.words, n.go]), [
    ["Wren & Ash: signed up 30 hours ago and the store still isn't made", "#setting-up"],
    ["ivy@example.com: signed up 3 days ago and the store still isn't made", "#setting-up"],
  ]);
});

test("needs you: a shop whose Chit Chats details were refused, or whose orders have a problem or wait over three days, pointing at the App store page", () => {
  const parcels = [
    { shopId: "kestrel", pressName: "Kestrel Books", problems: 1, late: true, lateCount: 2 },
    { shopId: "moth", pressName: "Moth Press", problems: 0, late: true, lateCount: 1 },
    { shopId: "fine", pressName: "Fine Press", problems: 0, late: false, lateCount: 0 },
    { shopId: "wren", pressName: "Wren Press", problems: 0, late: false, lateCount: 0, lastProblem: { at: new Date(NOW.getTime() - 4 * 86_400_000).toISOString(), words: "The access token was refused." } },
  ];
  const { needs } = todaySummary({ rows: [], settings, parcels, now: NOW });
  assert.deepEqual(needs.filter((n) => n.kind === "parcels").map((n) => [n.words, n.go]), [
    ["Kestrel Books: 1 Chit Chats order with a problem, and 2 orders waiting over 3 days for tracking", "#apps"],
    ["Moth Press: 1 order waiting over 3 days for tracking", "#apps"],
    ["Wren Press: Chit Chats refused the shop's details (The access token was refused) for 4 days, so no order reaches it", "#apps"],
  ]);
});

test("needs you: a press waiting for its switch between Stripe and Square to be finished, with the reason it waits", () => {
  const since = new Date(NOW.getTime() - 2 * 86_400_000).toISOString();
  const waiting = shop("wren", { status: "active" }, { pressName: "Wren Press", payments: { provider: "stripe", accountId: "acct_1", next: { provider: "square", accountId: "MLR1" }, switching: { to: "square", accountId: "MLR1", at: since } }, paymentsSwitchProblem: { message: "Deploys aren't connected on this server yet." } });
  const plain = shop("fine", { status: "active" }, { payments: { provider: "stripe", accountId: "acct_2" } });
  const { needs } = todaySummary({ rows: [waiting, plain], settings, now: NOW });
  assert.deepEqual(needs.filter((n) => n.kind === "switch").map((n) => [n.words, n.go]), [
    ["Wren Press pressed Switch to move card payments to Square 2 days ago and it isn't finished (Deploys aren't connected on this server yet): finish it from their record", "#shops"],
  ]);
});

test("needs you: a live Stripe press whose payouts Stripe paused, never one still setting up or on Square", () => {
  const since = new Date(NOW.getTime() - 3 * 86_400_000).toISOString();
  const stripe = (extra) => ({ provider: "stripe", accountId: "acct_1", detailsSubmitted: true, chargesEnabled: true, payoutsEnabled: false, stateAt: since, ...extra });
  const rows = [
    shop("wren", { status: "active" }, { pressName: "Wren Press", payments: stripe({ pastDue: true }) }),
    shop("moth", { status: "active" }, { pressName: "Moth Books", payments: stripe({}) }),
    shop("new", { status: "trialing" }, { payments: stripe({ detailsSubmitted: false }) }),
    shop("fine", { status: "active" }, { payments: stripe({ payoutsEnabled: true }) }),
    shop("sq", { status: "active" }, { payments: { provider: "square", accountId: "MLR1", payoutsEnabled: false, detailsSubmitted: true } }),
    shop("closing", { status: "active" }, { status: "setting-up", payments: stripe({}) }),
  ];
  const { needs } = todaySummary({ rows, settings, now: NOW });
  assert.deepEqual(needs.filter((n) => n.kind === "payouts").map((n) => [n.shopId, n.words, n.go]), [
    ["wren", "Wren Press: Stripe paused their payouts for 3 days, because details are past due (the press was emailed)", "#shops"],
    ["moth", "Moth Books: Stripe paused their payouts for 3 days", "#shops"],
  ]);
  assert.ok(SNOOZABLE.includes("payouts"), "the owner can snooze it while Stripe sorts it out");
});

test("a snoozed line leaves the list until its snooze ends, and only that kind for that shop", () => {
  const until = "2026-11-01T00:00:00Z";
  const row = shop("late-card", { status: "past_due", access: "open", plan: "shop" }, { domains: [{ name: "late.example", brokeAt: "2026-10-27" }], todaySnoozes: { payment: { until, by: "a" } } });
  const now = todaySummary({ rows: [row], settings, now: NOW });
  assert.deepEqual(now.needs.map((n) => n.kind).filter((k) => k !== "shop"), ["domain"]);
  assert.deepEqual(now.snoozed.map((n) => [n.kind, n.until]), [["payment", until]]);
  const later = todaySummary({ rows: [row], settings, now: new Date("2026-11-02T00:00:00Z") });
  assert.deepEqual(later.needs.map((n) => n.kind).filter((k) => k !== "shop").sort(), ["domain", "payment"]);
  assert.equal(later.snoozed.length, 0);
  assert.equal(needSnoozed(row, "payment", Date.parse("2026-11-01T00:00:00Z")), false, "ends on the dot");
});

test("a shop on a season's break counts at the small fee it pays then", () => {
  const five = platformSettings({});
  assert.equal(monthlyCents(shop("owl", { plan: "both", status: "active", amount: 500, seasonPause: { feeCents: 100 }, lastRunningCost: { month: "2026-10", cents: 20 } }), five), 120);
  assert.equal(monthlyCents(shop("owl", { plan: "both", status: "active", amount: 500, seasonPause: null }), five), 500);
});

test("pay what you use: a paying shop counts its fee plus the running cost last billed, at cost", () => {
  const five = platformSettings({});
  assert.equal(monthlyCents(shop("owl", { plan: "both", status: "active", lastRunningCost: { month: "2026-10", cents: 253 } }), five), 753);
  assert.equal(monthlyCents(shop("owl", { plan: "both", status: "trialing", lastRunningCost: { month: "2026-10", cents: 253 } }), five), 0);
});

test("needs you: a failed Google setup step, one line per step with the step to run again; never once the link is closed", () => {
  const google = (extra) => ({ connectedAt: "2026-10-01T00:00:00Z", steps: [
    { step: "searchConsole", state: "failed", at: "2026-10-26T12:00:00Z", detail: "Google didn't answer." },
    { step: "analytics", state: "done", at: "2026-10-01T00:00:00Z" },
    { step: "stopFeed", state: "failed", at: "2026-10-26T12:00:00Z" },
  ], ...extra });
  const { needs } = todaySummary({ rows: [
    shop("open-link", { status: "active", access: "open" }, { google: google() }),
    shop("closed-link", { status: "active", access: "open" }, { google: google({ closedAt: "2026-10-20T00:00:00Z" }) }),
  ], settings, now: NOW });
  const lines = needs.filter((n) => n.kind === "google");
  assert.deepEqual(lines.map((n) => [n.shopId, n.step]), [["open-link", "searchConsole"]]);
  assert.equal(lines[0].words, "open-link: setting up Search Console with Google failed for 2 days: Google didn't answer");
  assert.ok(SNOOZABLE.includes("google"));
});

test("monthly income keeps Canadian and US dollars apart: US presses pay the US fee and show on their own line", () => {
  const plain = platformSettings({ PLAN_PRICE_BOTH_USD: "400" });
  const rows = [
    { shopId: "ca", status: "live", billing: { plan: "both", status: "active" } },
    { shopId: "us", status: "live", billing: { plan: "both", status: "active", currency: "USD", lastRunningCost: { cents: 120 } } },
  ];
  assert.equal(monthlyCents(rows[1], plain), 520);
  const today = todaySummary({ rows, settings: plain });
  assert.equal(today.monthlyIncome, 500);
  assert.deepEqual(today.otherIncome, { USD: 520 });
});

test("a live website Google can't see is on Today, and a test shop's isn't", () => {
  const hidden = { words: "The home page tells Google to leave it out.", since: "2026-10-25T04:50:00Z" };
  const { needs } = todaySummary({ rows: [shop("moth", { status: "active", access: "open", plan: "shop" }, { searchHidden: hidden }), shop("test-hidden", null, { testShop: true, searchHidden: hidden })], settings, now: NOW });
  const search = needs.filter((n) => n.kind === "search");
  assert.deepEqual(search, [{ kind: "search", shopId: "moth", words: "moth’s website is hidden from Google: the home page tells Google to leave it out.", go: "#search" }]);
});

test("a shop deleted for good leaves Today, whatever was wrong with it on its last day", () => {
  const wrong = { health: { checkedAt: "2026-10-20T00:00:00Z", checks: { pages: { ok: false, detail: "404" } } }, domains: [{ name: "gone.example", state: "live", brokeAt: "2026-10-20T00:00:00Z" }] };
  const gone = [shop("shared-gone", { status: "canceled", access: "closed" }, { ...wrong, status: "deleted", closing: { stage: "deleted" } }), shop("own-gone", { status: "canceled", access: "closed" }, { ...wrong, closing: { stage: "deleted" } })];
  const open = Object.fromEntries(gone.map((row) => [row.shopId, [{ id: "r", check: "plan", problem: "the plan has ended" }]]));
  assert.deepEqual(todaySummary({ rows: gone, open, settings, now: NOW }).needs, []);
  const here = todaySummary({ rows: [shop("here", { status: "active", access: "open" }, wrong)], open: { here: open["own-gone"] }, settings, now: NOW });
  assert.deepEqual(here.needs.map((n) => n.kind), ["shop", "domain", "repairs"]);
});

test("nobody is told to fix the closed website of a shop whose plan ended", () => {
  const left = { searchHidden: { words: "The home page is closed." }, newsletterPaused: { count: 1, subject: "June" }, moveStuck: { done: 2, of: 5, left: ["Orders"], days: 9 } };
  const at = (access, status) => todaySummary({ rows: [shop("fern", { status, access }, left)], settings, now: NOW });
  const kinds = (today) => today.needs.map((n) => n.kind).filter((k) => ["search", "newsletter", "move"].includes(k));
  const ended = at("closed", "canceled");
  assert.deepEqual(kinds(ended), []);
  const open = at("open", "active");
  assert.deepEqual(kinds(open), ["move", "newsletter", "search"]);
});
