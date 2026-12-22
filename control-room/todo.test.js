import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTodo, firstShop, greeting, greetingLine, ownerOf, sinceWhen, waitedFor } from "./todo.js";
import { todaySummary } from "./today.js";
import { platformSettings } from "../services/settings.js";

const NOW = new Date(2026, 11, 23, 9, 0); // a Wednesday
const ago = (days, hours = 0) => new Date(NOW.getTime() - days * 86_400_000 - hours * 3_600_000).toISOString();
const shops = [{ shopId: "lantern", name: "Lantern Zines", website: { starter: "aurel-editorial", style: "sand" } }, { shopId: "wasp", name: "Paper Wasp Press" }, { shopId: "moth", name: "Moth Press" }];
const down = { kind: "domain", shopId: "lantern", words: "Lantern Zines: lanternzines.example stopped opening the shop", domain: "lanternzines.example", brokeAt: ago(2), main: true, own: "lantern.shops.example", checkedAt: ago(0, 1) };

test("words: names, days and waits read the way a person says them", () => {
  assert.equal(ownerOf("Lantern Zines"), "Lantern Zines’");
  assert.equal(ownerOf("Paper Bird"), "Paper Bird’s");
  assert.deepEqual([ago(0), ago(1), ago(2), ago(20), "x", null].map((iso) => sinceWhen(iso, NOW)), ["today", "yesterday", "on Monday", "on 3 December", "", ""]);
  assert.deepEqual([ago(0, 3), ago(1), ago(3), ago(0)].map((iso) => waitedFor(iso, NOW)), ["3 hours", "24 hours", "3 days", ""]);
  assert.equal(greeting(new Date(2026, 1, 1, 8)), "Good morning");
  assert.equal(greeting(new Date(2026, 1, 1, 15)), "Good afternoon");
  assert.equal(greeting(new Date(2026, 1, 1, 23)), "Good evening");
});

test("one line per shop: its worst problem, with the rest and its question mentioned, most urgent first", () => {
  const list = buildTodo({ shops, owners: { lantern: "Lou" }, now: NOW, needs: [
    { kind: "payment", shopId: "wasp", words: "x", since: ago(1), canRemind: true, access: "open" },
    { kind: "shop", shopId: "lantern", words: "x", problems: [{ what: "repair", check: "web-address", repairId: "r1", problem: "stopped pointing at the shop" }] },
    { kind: "drift", shopId: "lantern", words: "x", reasons: ["no orders for four weeks"] },
    down,
    { kind: "repairs", count: 1, words: "1 item in the repair queue" },
    { kind: "support", count: 2, words: "2", tickets: [{ id: "t1", shopId: "lantern", subject: "My web address stopped working", at: ago(0, 5) }, { id: "t2", shopId: "moth", subject: "Two sizes?", at: ago(0, 3) }] },
  ] });
  assert.deepEqual(list.map((i) => [i.title, i.why, i.action.label, i.urgent]), [
    ["Lantern Zines’ website is down", "Its web address stopped working on Monday. 1 more thing to look at. Lou wrote to you about it.", "Fix it", true],
    ["Paper Wasp Press couldn’t pay", "Their card was declined yesterday.", "Send a reminder", false],
    ["Moth Press asked a question", "“Two sizes?” Waiting 3 hours.", "Answer", false],
  ]);
  assert.deepEqual(list[0].parts.map((p) => p.id), ["domain:lanternzines.example", "drift"], "the repair about the same address isn't said twice");
  assert.equal(list[0].website.style, "sand");
  assert.equal(list[2].action.href, "#ticket/t2");
  assert.equal(greetingLine(list), "3 things need you. Everything else is running.");
  assert.equal(greetingLine([], { shops: 3 }), "Nothing needs you. Every shop is running.");
});

test("the note about a broken address says what was done, and only what was done", () => {
  const [item] = buildTodo({ shops, needs: [down], now: NOW });
  const note = item.parts[0].note;
  assert.match(note("Lou", "Julian").body, /^Hi Lou,\n\nYour web address lanternzines\.example stopped working on Monday.*still opens at lantern\.shops\.example.*Julian$/s);
  assert.match(note("", "Julian", new Set(["address-free"])).body, /^Hi,.*I’ve switched the links in your emails to your free address/s);
  assert.deepEqual(item.parts[0].steps.map((s) => s.do), ["address-free", "address-check"]);
  // Once the free address stands in, the shop is open: a quieter line with nothing to switch.
  const [after] = buildTodo({ shops, needs: [{ ...down, main: false, standIn: true }], now: NOW });
  assert.equal(after.title, "Lantern Zines’ web address stopped working");
  assert.equal(after.urgent, false);
  assert.deepEqual(after.parts[0].steps.map((s) => s.do), ["address-check"]);
});

test("every kind of need the server sends gets plain words and somewhere to go", () => {
  const row = (shopId, extra) => ({ shopId, pressName: shopId, plan: "both", status: "live", createdAt: ago(90), billing: { status: "active", access: "open" }, ...extra });
  const failing = Object.fromEntries(["pages", "checkout", "webhook", "errors", "backup"].map((n) => [n, { ok: false, detail: "it said no" }]));
  const rows = [
    row("a", { health: { checks: failing, checkedAt: ago(0, 1) } }), row("b", { billing: { status: "past_due", access: "open", troubleSince: ago(1) } }), row("b2", { billing: { status: "unpaid", access: "paused", troubleSince: ago(30) } }),
    row("c", { drift: { level: "drifting", reasons: ["no orders for four weeks"] } }), row("d", { moveStuck: { done: 3, of: 5, left: ["Pages", "Old links"], days: 10 } }),
    row("e", { newsletterPaused: { count: 1, subject: "Spring", lastError: "too many bounced" } }), row("f", { searchHidden: { words: "A page tells Google to stay away" } }),
    row("g", { domains: [{ name: "g.example", brokeAt: ago(1) }, { name: "gg.example", expiresAt: new Date(NOW.getTime() + 5 * 86_400_000).toISOString() }] }),
    row("h", { payments: { provider: "stripe", accountId: "x", next: { provider: "square", accountId: "y" }, switching: { to: "square", accountId: "y", at: ago(2) } } }),
    row("i", { google: { steps: [{ step: "analytics", state: "failed", at: ago(1), detail: "Google said no" }] } }), row("j", { payments: { provider: "stripe", detailsSubmitted: true, payoutsEnabled: false, stateAt: ago(3) } }), row("k"),
  ];
  const { needs } = todaySummary({ rows, settings: platformSettings({}), now: NOW, profiles: Object.fromEntries(rows.filter((r) => r.shopId !== "k").map((r) => [r.shopId, {}])),
    checks: { b: [{ ok: false, failedCheck: 4, error: "stopped", finishedAt: ago(1) }] }, open: { c: [{ id: "r", check: "stockroom-sync", problem: "no sync", firstSeenAt: ago(2) }, { id: "s", check: "made-up", problem: "something odd" }] },
    parcels: [{ shopId: "k", pressName: "k", problems: 2, late: true, lastProblem: { at: ago(1), words: "refused" } }], recoveries: [{ id: "x" }], support: [{ id: "t", email: "kit@example.com", subject: "Help", messages: [] }],
    making: [{ status: "failed" }], opening: [{ pressId: "p", pressName: "Wren", openedAt: ago(2) }] });
  const list = buildTodo({ needs: [...needs, { kind: "update", words: "Last update to shops failed: 1.2 didn't pass", go: "#jobs" }, { kind: "emails", words: "Colophon's emails have stopped going out: 4 emails", go: "#emails" }, { kind: "approval", shopId: "a", words: "a asks to sell knives: no note" }, { kind: "brand-new", words: "Something new", go: "#jobs" }],
    shops: rows.map((r) => ({ shopId: r.shopId, name: r.pressName })), now: NOW });
  const parts = list.flatMap((i) => i.parts);
  for (const part of parts) {
    assert.ok(part.title && part.why && part.happened, `${part.id}: ${JSON.stringify([part.title, part.why, part.happened])}`);
    assert.ok(part.steps.length || part.note, `${part.id} offers something to do`);
    if (part.note) assert.ok(part.note("Kit", "Julian").subject && part.note("Kit", "Julian").body.length > 40, part.id);
  }
  for (const item of list) {
    assert.ok(item.title && item.action?.label && (item.action.href || item.action.open === "fix"), item.key);
    assert.doesNotMatch(`${item.title} ${item.why} ${parts.map((p) => p.happened).join(" ")}`, /undefined|null|NaN|\[object|webhook|repair queue|SSL|DNS|\bchecks?\.|\.\./i, item.key);
  }
  assert.equal(new Set(list.map((i) => i.key)).size, list.length);
  assert.equal(list.filter((i) => i.shopId === "a").length, 1);
});

test("before the first shop: the steps left with the next one first, the invite last, and how many checks are done", () => {
  const keys = (ready) => ["stripe", "email"].map((id) => ({ id, label: id, ready }));
  const launch = { signupOpen: false, shopMaking: true, keys: keys(true) };
  const tests = [{ shopId: "t", status: "live", checkout: { ready: false } }];
  const first = firstShop({ launch, testShops: tests, waiting: 6 });
  assert.deepEqual(first.rows.map((r) => r.id), ["test-purchase", "signup", "checks", "invite"]);
  assert.equal(first.rows.at(-1).why, "6 people are on the waitlist.");
  assert.ok(first.ready > 0 && first.ready < first.total);
  const early = firstShop({ launch: { ...launch, keys: keys(false) }, testShops: [] });
  assert.equal(early.rows.length, 4);
  assert.equal(early.rows[0].id, "stripe");
  assert.equal(early.rows.at(-1).href, "#invite-form");
});
