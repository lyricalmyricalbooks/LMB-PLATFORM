// The Ask panel (ask.js), drafted answers (draftAnswers.js), finding an order (findOrders.js) and reminders (reminders.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeRegistry } from "../setup/fakes.js";
import { platformSettings } from "../services/settings.js";
import { platformWorld } from "../walkthrough/world.js";
import { HELP_FR } from "../help/fr-CA.js";
import { checkedAnswer, createAsk, shopFactsLine } from "./ask.js";
import { createDraftAnswers } from "./draftAnswers.js";
import { createFindOrders, orderNumber } from "./findOrders.js";
import { createReminders, reminderDue } from "./reminders.js";
import { shopMatches } from "./shopSearch.js";
import { todaySummary } from "./today.js";
import { buildTodo } from "./todo.js";

const NOW = new Date("2026-12-22T15:00:00Z");
const now = () => NOW;
const admins = ["admin@example.com"];
const admin = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) };
const stranger = { ...admin, email: "owner@example.com" };
const shop = (shopId, pressName, more = {}) => ({ shopId, pressName, status: "live", plan: "both", ownerEmail: `${shopId}@example.com`, createdAt: "2026-10-01T00:00:00Z", billing: { status: "active", plan: "both" }, ...more });
const SHOPS = [shop("moth", "Moth Press", { reminder: { on: "2026-12-22", words: "ask about the fair" } }), shop("wasp", "Paper Wasp", { mailLanguage: "fr" }), shop("tester", "Tester", { testShop: true })];
async function registryOf(rows = SHOPS) {
  const registry = fakeRegistry();
  for (const row of rows) await registry.createShop(row.shopId, structuredClone(row));
  return registry;
}
const roomOf = (registry) => ({ today: async () => ({ ...todaySummary({ rows: await registry.listShops(), settings: platformSettings({}), now: NOW }), owners: { moth: "Mo" } }) });

test("a question is answered from facts about the shops, with no email address, owner's name or test shop in them", async () => {
  const registry = await registryOf();
  let sent;
  const helper = { askForRoom: async (request) => { sent = request; return { ok: true, text: JSON.stringify({ words: "One shop.", shops: [{ shopId: "moth", line: "Quiet." }, { shopId: "made-up", line: "x" }], after: "", buttons: [{ do: "fix", shopIds: ["moth"] }] }) }; } };
  const desk = createAsk({ admins, room: roomOf(registry), registry, helper, now });
  const answer = await desk.ask(admin, { question: "Who is quiet?", before: [{ question: "Hello?", words: "Hi." }] });
  assert.deepEqual(answer.shops.map((s) => [s.shopId, s.name]), [["moth", "Moth Press"]]);
  assert.deepEqual(answer.buttons, [{ do: "fix", shopId: "moth", label: "Fix Moth Press" }]);
  const said = JSON.stringify(sent);
  assert.doesNotMatch(said, /@example|Tester|\bMo\b/);
  assert.match(said, /Come back to Moth Press/);
  assert.equal(sent.contents.length, 3);
  await assert.rejects(desk.ask(stranger, { question: "Who?" }), { status: 403 });
  await assert.rejects(desk.ask(admin, { question: " " }), { status: 400 });
  await assert.rejects(desk.ask(admin, { question: "x".repeat(601) }), { status: 400 });
});

test("no answer, a ceiling reached or nonsense back is said plainly", async () => {
  const registry = await registryOf();
  const desk = (got) => createAsk({ admins, room: roomOf(registry), registry, helper: { askForRoom: async () => got }, now });
  await assert.rejects(desk({ ok: false, code: "ceiling" }).ask(admin, { question: "Who?" }), /ceiling is used up/);
  await assert.rejects(desk({ ok: true, text: "not json" }).ask(admin, { question: "Who?" }), /Try again in a minute/);
  await assert.rejects(createAsk({ admins, room: roomOf(registry), registry, helper: null, now }).ask(admin, { question: "Who?" }), { status: 503 });
});

test("only real shops and pages get buttons, notes go to owners only, and a greeting isn't said twice", () => {
  const items = [{ shopId: "moth", parts: [{}] }];
  const { buttons } = checkedAnswer({ words: "x", shops: [], buttons: [
    { do: "delete", shopIds: ["moth"] }, { do: "go", place: "nowhere" }, { do: "fix", shopIds: ["wasp"] },
    { do: "write", shopIds: ["moth", "wasp", "tester", "gone"], subject: "Hello", body: "Hi there,\n\nHow is the shop going?" }, { do: "go", place: "bills" }, { do: "open", shopIds: ["moth"] },
  ] }, { rows: SHOPS, items, owners: { moth: "Mo" } });
  assert.deepEqual(buttons.map((b) => b.label), ["Open Paper Wasp", "Write to both", "See every bill"]);
  assert.deepEqual(buttons[1].notes.map((n) => [n.shopId, n.owner, n.language, n.body]), [["moth", "Mo", "en", "How is the shop going?"], ["wasp", "", "fr", "How is the shop going?"]]);
});

test("a draft comes from the help pages, waits for a person, and is left out when nothing fits", async () => {
  const registry = await registryOf();
  const ticket = (over = {}) => ({ id: "abc123", shopId: "moth", email: "moth@example.com", subject: "How do I bring my old shop over?", status: "open", messages: [{ from: "press", body: "I want to bring my products over from my old shop." }], ...over });
  const signups = { get: async () => ({ ownerEmail: "moth@example.com", ownerName: "Mo Reyes" }) };
  let sent = null;
  const desk = (t, got) => createDraftAnswers({ admins, store: { get: async () => t }, registry, signups, helper: { askForRoom: async (request) => { sent = request; return got; } }, now });
  const good = await desk(ticket(), { ok: true, text: JSON.stringify({ answered: true, body: "Open Settings and choose Bring your shop." }) }).draft(admin, { id: "abc123" });
  assert.equal(good.draft, "Hi Mo,\n\nOpen Settings and choose Bring your shop.");
  assert.ok(good.from.length);
  assert.doesNotMatch(JSON.stringify(sent), /moth@example|Reyes/);
  assert.equal((await desk(ticket(), { ok: true, text: '{"answered":false,"body":""}' }).draft(admin, { id: "abc123" })).draft, null);
  assert.match((await desk(ticket(), { ok: false, code: "busy" }).draft(admin, { id: "abc123" })).draft, /^Hi Mo,\n\n\S/, "the help page's own words stand in");
  const frBilingual = await desk(ticket({ language: "fr" }), { ok: false, code: "busy" }).draft(admin, { id: "abc123" });
  assert.match(frBilingual.draft, /^Bonjour Mo,\n\n\S/, "bilingual French fallback uses HELP_FR");
  assert.doesNotMatch(frBilingual.draft, /You’ll find it under/);
  assert.ok(Object.values(HELP_FR).some(([q]) => q === frBilingual.from[0]));
  sent = null;
  assert.equal((await desk(ticket({ status: "answered" }), null).draft(admin, { id: "abc123" })).draft, null);
  assert.equal((await desk(ticket({ subject: "zzzz", messages: [{ from: "press", body: "qqqq wwww" }] }), null).draft(admin, { id: "abc123" })).draft, null);
  assert.equal(sent, null, "nothing is asked when there is nothing to answer from");
  await assert.rejects(desk(ticket(), null).draft(stranger, { id: "abc123" }), { status: 403 });
});

test("an order is found by its number in each shop's own folder, never saying who bought it", async () => {
  assert.deepEqual(["#7f3a19", " 7F3A 19C2 ", "order #ABCD-123456-WXYZ", "kestrel", "12345", "7F/3A19"].map(orderNumber), ["7F3A19", "7F3A19C2", "ABCD-123456-WXYZ", "", "", ""]);
  const registry = await registryOf();
  const asked = [];
  const shopData = {
    find: async (shopId, collection, query) => { asked.push([shopId, collection, query.limit]); if (shopId === "wasp") throw new Error("away"); return shopId === "moth" ? [{ id: "7F3A19C2", data: { orderId: "7F3A19C2", total: 20, paymentStatus: "paid", createdAt: "2026-12-20T00:00:00Z", customer: { email: "reader@example.com" } } }] : []; },
    get: async () => null,
  };
  const desk = createFindOrders({ admins, registry, shopData, now });
  const { orders, missed } = await desk.find(admin, { number: "#7f3a19" });
  assert.deepEqual(orders, [{ shopId: "moth", name: "Moth Press", number: "7F3A19C2", at: "2026-12-20T00:00:00Z", total: 20, currency: "CAD", state: "paid", practice: false }]);
  assert.equal(missed, 1);
  assert.ok(asked.every(([, collection, limit]) => collection === "orders" && limit === 3));
  await assert.rejects(desk.find(admin, { number: "moth" }), { status: 400 });
  await assert.rejects(desk.find(stranger, { number: "7F3A19" }), { status: 403 });
});

test("a reminder brings a shop back to the to-do list on its day, can be set twice, and comes off", async () => {
  const registry = await registryOf([shop("moth", "Moth Press")]);
  const written = [];
  const desk = createReminders({ admins, registry, auditLog: { ready: async () => true, write: async (_s, _id, entry) => written.push(entry) }, now });
  await desk.set(admin, { shopId: "moth", on: "2027-01-08", words: " ask about  the fair " });
  await desk.set(admin, { shopId: "moth", on: "2027-01-08", words: "ask about the fair" });
  const row = await registry.getShop("moth");
  assert.equal(row.reminder.words, "ask about the fair");
  assert.deepEqual([reminderDue(row, Date.parse("2027-01-08T03:00:00Z")), reminderDue(row, Date.parse("2027-01-08T12:00:00Z")), reminderDue({}, NOW.getTime())], [false, true, false]);
  const needs = todaySummary({ rows: [row], settings: platformSettings({}), now: new Date("2027-01-08T14:00:00Z") }).needs;
  const [item] = buildTodo({ needs, shops: [{ shopId: "moth", name: "Moth Press" }] });
  assert.equal(item.title, "Come back to Moth Press");
  assert.match(item.why, /^Ask about the fair\./);
  assert.equal((await desk.set(admin, { shopId: "moth", on: "" })).reminder, null);
  await desk.set(admin, { shopId: "moth", on: "" });
  assert.deepEqual(written.map((e) => e.what), ["reminder-set", "reminder-set", "reminder-cleared"]);
  for (const on of ["2026-02-30", "2025-01-01", "2029-01-01", "soon"]) await assert.rejects(desk.set(admin, { shopId: "moth", on }), { status: 400 });
  await assert.rejects(desk.set(admin, { shopId: "gone", on: "2027-01-08" }), { status: 404 });
  await assert.rejects(desk.set(stranger, { shopId: "moth", on: "2027-01-08" }), { status: 403 });
});

test("a shop is found by its owner's name", () => {
  assert.ok(shopMatches({ pressName: "Moth Press", ownerName: "Mo Reyes" }, "reyes"));
});

test("the practice platform answers the new calls", () => {
  const { routes } = platformWorld();
  for (const route of ["POST /api/control/ask", "POST /api/control/support/draft", "POST /api/control/find-order", "POST /api/control/reminder"]) assert.equal(typeof routes[route], "function", route);
});

test("zero-AI quickRoomAnswer handles starter chips, helper queries, payments, and income at zero AI cost", async () => {
  const rows = [
    shop("moth", "Moth Press", {
      reminder: { on: "2026-12-22", words: "ask about the fair" },
      sales: { currency: "CAD", at: "2026-12-22T00:00:00Z", days: { "2026-12-20": { orders: 5, cents: 25_000 }, "2026-12-10": { orders: 3, cents: 15_000 } } },
    }),
    shop("wasp", "Paper Wasp", {
      mailLanguage: "fr",
      sales: { currency: "CAD", at: "2026-12-22T00:00:00Z", days: { "2026-10-15": { orders: 1, cents: 3000 } } },
    }),
    shop("pine", "Pine & Ink", {
      billing: { status: "past_due", access: "paused", plan: "both" },
      sales: { currency: "CAD", at: "2026-12-22T00:00:00Z", days: {} },
    }),
    shop("tester", "Tester", { testShop: true }),
  ];
  const registry = await registryOf(rows);
  let aiCalls = 0;
  const helper = {
    askForRoom: async () => { aiCalls += 1; throw new Error("should not call AI on quick path"); },
    monthUse: async () => ({ moth: { micros: 500_000, free: 0, calls: 12 }, tester: { micros: 900_000, free: 0, calls: 99 } }),
    cents: (_currency, micros) => Math.round((micros * 1.44) / 10_000),
    health: async () => ({
      month: "2026-12", calls: 42, failed: 2, seconds: 3, savedMicros: 125_000, misses: 1,
      circuit: { model: "deepseek-ai/deepseek-v4.1-flash-maas", resting: true, restUntil: "2026-12-22T15:02:00Z", failsInARow: 0 },
    }),
    offForAll: async () => false,
  };
  const desk = createAsk({ admins, room: roomOf(registry), registry, helper, now });

  // Starter chip 1: todo
  const todo = await desk.ask(admin, { question: "What should I do first today?" });
  assert.equal(todo.instant, true);
  assert.ok(todo.shops.some((s) => s.shopId === "moth"));
  assert.ok(todo.buttons.some((b) => b.do === "go" && b.place === "today"));

  // Starter chip 2 (with curly apostrophe & straight apostrophe variant): quiet live shops
  const quietCurly = await desk.ask(admin, { question: "Which shops haven’t sold anything this month?" });
  assert.equal(quietCurly.instant, true);
  assert.deepEqual(quietCurly.shops.map((s) => s.shopId), ["wasp"]);
  assert.ok(quietCurly.buttons.some((b) => b.do === "write" && b.notes[0].shopId === "wasp"));
  const quietStraight = await desk.ask(admin, { question: "which shops haven't sold anything this month" });
  assert.equal(quietStraight.instant, true);

  // Starter chip 3: best shops
  const best = await desk.ask(admin, { question: "Which shops are doing best?" });
  assert.equal(best.instant, true);
  assert.deepEqual(best.shops.map((s) => s.shopId), ["moth"]);
  assert.match(best.words, /Moth Press/);

  // Helper health (surfaces resting state + savings + misses)
  const health = await desk.ask(admin, { question: "How is the shop helper doing?" });
  assert.equal(health.instant, true);
  assert.match(health.words, /resting after repeated errors/);
  assert.match(health.words, /42 calls/);
  assert.match(health.after, /1 wrong answer/);

  // Helper usage (excludes test shop "tester")
  const usage = await desk.ask(admin, { question: "Which shops use the helper most?" });
  assert.equal(usage.instant, true);
  assert.deepEqual(usage.shops.map((s) => s.shopId), ["moth"]);
  assert.doesNotMatch(JSON.stringify(usage), /tester|Tester/);

  // Failed payments / paused shops
  const unpaid = await desk.ask(admin, { question: "Which shops have failed payments?" });
  assert.equal(unpaid.instant, true);
  assert.deepEqual(unpaid.shops.map((s) => s.shopId), ["pine"]);

  // Monthly income / trials
  const income = await desk.ask(admin, { question: "How much income this month?" });
  assert.equal(income.instant, true);
  assert.match(income.words, /This month’s income/);

  assert.equal(aiCalls, 0, "none of the instant fleet queries may call helper.askForRoom");

  // Works even when helper is null (AI completely disconnected), while auth/validation still run first.
  const noHelperDesk = createAsk({ admins, room: roomOf(registry), registry, helper: null, now });
  const offlineBest = await noHelperDesk.ask(admin, { question: "Which shops are doing best?" });
  assert.equal(offlineBest.instant, true);
  await assert.rejects(noHelperDesk.ask(stranger, { question: "Which shops are doing best?" }), { status: 403 });
  await assert.rejects(noHelperDesk.ask(admin, { question: " " }), { status: 400 });
  await assert.rejects(noHelperDesk.ask(admin, { question: "x".repeat(601) }), { status: 400 });
});

test("forceAi bypasses quickRoomAnswer, and near-miss / contextual / named-shop queries fall through to AI", async () => {
  const registry = await registryOf();
  let calls = 0;
  const helper = {
    askForRoom: async () => {
      calls += 1;
      return { ok: true, text: JSON.stringify({ words: "AI answered.", shops: [], after: "", buttons: [] }) };
    },
  };
  const desk = createAsk({ admins, room: roomOf(registry), registry, helper, now });

  // forceAi: true bypasses starter chip quick path
  const forced = await desk.ask(admin, { question: "What should I do first today?", forceAi: true });
  assert.equal(forced.instant, undefined);
  assert.equal(forced.words, "AI answered.");
  assert.equal(calls, 1);

  // forceAi: true with helper: null throws 503
  await assert.rejects(createAsk({ admins, room: roomOf(registry), registry, helper: null, now }).ask(admin, { question: "What should I do first today?", forceAi: true }), { status: 503 });

  // Near-misses & contextual queries must all fall through to AI.
  const fallthroughCases = [
    { question: "What should I do first today?", before: [{ question: "Hi", words: "Hello" }] },
    { question: "What’s going on with Moth Press?" },
    { question: "How is Moth Press doing?" },
    { question: "Which shops haven't sold anything this month? Write to them" },
    { question: "Why haven't shops sold anything this month?" },
    { question: "Compare Moth Press and Paper Wasp" },
    { question: "How is this shop doing?" },
  ];
  for (const input of fallthroughCases) {
    const beforeCount = calls;
    const res = await desk.ask(admin, input);
    assert.equal(res.instant, undefined, `should fall through to AI: ${input.question}`);
    assert.equal(calls, beforeCount + 1, `should invoke AI: ${input.question}`);
  }
});

test("shopFactsLine stays backward-compatible and enriches AI facts with Helper usage, status, and fleet summary", async () => {
  const base = shopFactsLine(SHOPS[0], null, NOW.getTime());
  assert.equal(base.helperCallsThisMonth, undefined);
  assert.equal(base.helperCostThisMonth, undefined);
  assert.equal(base.helperStatus, undefined);

  const enriched = shopFactsLine(SHOPS[0], null, NOW.getTime(), { calls: 15, cents: 125, currency: "CAD", status: "on" });
  assert.equal(enriched.helperCallsThisMonth, 15);
  assert.equal(enriched.helperCostThisMonth, "1.25 CAD");
  assert.equal(enriched.helperStatus, "on");

  const registry = await registryOf();
  let sent = null;
  const helper = {
    askForRoom: async (request) => { sent = request; return { ok: true, text: JSON.stringify({ words: "Moth is active.", shops: [{ shopId: "moth", line: "Using helper." }], after: "", buttons: [] }) }; },
    monthUse: async () => ({ moth: { micros: 1_000_000, free: 0, calls: 7 }, tester: { micros: 500_000, free: 0, calls: 9 } }),
    cents: (_c, micros) => Math.round((micros * 1.44) / 10_000),
    health: async () => ({ month: "2026-12", calls: 20, failed: 1, misses: 2, circuit: { resting: false } }),
    offForAll: async () => false,
    statusOf: async (id) => (id === "moth" ? { available: true, on: true, stopped: "" } : null),
  };
  const desk = createAsk({ admins, room: roomOf(registry), registry, helper, now });
  await desk.ask(admin, { question: "How is Moth Press doing?" });
  const promptText = sent.systemInstruction.parts[0].text;
  assert.match(promptText, /"helperCallsThisMonth":7/);
  assert.match(promptText, /"helperCostThisMonth":"1\.44 CAD"/);
  assert.match(promptText, /"helperStatus":"on"/);
  assert.match(promptText, /Shop helper this month: 20 calls, 1 failed, 2 wrong answers waiting\./);
  assert.doesNotMatch(promptText, /@example|Tester|\bMo\b/);
});

test("support drafts provide Canadian French zero-AI fallback, respect shop/ticket language, and honor AI refusal", async () => {
  const registry = await registryOf();
  const signups = { get: async (id) => (id === "moth" ? { ownerEmail: "moth@example.com", ownerName: "Mo Reyes" } : null) };
  let sent = null;
  const desk = (t, helper) => createDraftAnswers({ admins, store: { get: async () => t }, registry, signups, helper, now });

  // 1. French ticket in French with helper: null -> Canadian French zero-AI fallback from HELP_FR.
  const frShipping = {
    id: "fr0001", shopId: "moth", email: "moth@example.com", language: "fr", status: "open",
    subject: "Comment fixer mes frais de livraison?",
    messages: [{ from: "press", body: "Je veux régler mes tarifs de livraison." }],
  };
  const shippingDraft = await desk(frShipping, null).draft(admin, { id: "fr0001" });
  assert.equal(shippingDraft.draft, `Bonjour Mo,\n\n${HELP_FR.shipping[1]}`);
  assert.deepEqual(shippingDraft.from, [HELP_FR.shipping[0]]);
  assert.doesNotMatch(shippingDraft.draft, /You’ll find it under/);

  // 2. French accented and unaccented queries match cleanly when AI is busy.
  const busyHelper = { askForRoom: async () => ({ ok: false, code: "busy" }) };
  const frAccent = {
    id: "fr0002", shopId: "moth", email: "moth@example.com", language: "fr", status: "open",
    subject: "Comment rembourser une commande?",
    messages: [{ from: "press", body: "Un client demande un remboursement." }],
  };
  const refundDraft = await desk(frAccent, busyHelper).draft(admin, { id: "fr0002" });
  assert.match(refundDraft.draft, /^Bonjour Mo,\n\n/);
  assert.doesNotMatch(refundDraft.draft, /You’ll find it under/);
  assert.ok(Object.values(HELP_FR).some(([q]) => q === refundDraft.from[0]));

  const frUnaccented = {
    id: "fr0003", shopId: "moth", email: "moth@example.com", language: "fr", status: "open",
    subject: "Gerer les reservations",
    messages: [{ from: "press", body: "Comment activer les reservations?" }],
  };
  const bookingDraft = await desk(frUnaccented, null).draft(admin, { id: "fr0003" });
  assert.match(bookingDraft.draft, /^Bonjour Mo,\n\n/);
  assert.doesNotMatch(bookingDraft.draft, /You’ll find it under/);

  // 3. Omitted ticket.language falls back to shop mailLanguage: "fr" ("wasp").
  const frShopDefault = {
    id: "fr0004", shopId: "wasp", email: "wasp@example.com", status: "open",
    subject: "Comment fixer mes frais de livraison?",
    messages: [{ from: "press", body: "Je veux régler mes tarifs de livraison." }],
  };
  const waspFr = await desk(frShopDefault, null).draft(admin, { id: "fr0004" });
  assert.match(waspFr.draft, /^Bonjour,\n\n/);
  assert.deepEqual(waspFr.from, [HELP_FR.shipping[0]]);

  // 4. Explicit ticket.language: "en" overrides shop mailLanguage: "fr".
  const enOverride = {
    id: "en0005", shopId: "wasp", email: "wasp@example.com", language: "en", status: "open",
    subject: "How do I set up shipping?",
    messages: [{ from: "press", body: "I want to configure shipping rates." }],
  };
  const waspEn = await desk(enOverride, null).draft(admin, { id: "en0005" });
  assert.match(waspEn.draft, /^Hi,\n\n/);

  // 5. Explicit AI refusal ({ answered: false }) returns null even for French tickets.
  const aiRefused = await desk(frShipping, { askForRoom: async () => ({ ok: true, text: '{"answered":false,"body":""}' }) }).draft(admin, { id: "fr0001" });
  assert.deepEqual(aiRefused, { draft: null, from: [] });

  // 6. Unmatched French gibberish returns null with 0 AI calls.
  sent = null;
  const gibberish = {
    id: "fr0006", shopId: "moth", email: "moth@example.com", language: "fr", status: "open",
    subject: "zzzz",
    messages: [{ from: "press", body: "qqqq wwww" }],
  };
  assert.deepEqual(await desk(gibberish, { askForRoom: async (req) => { sent = req; return { ok: true, text: "{}" }; } }).draft(admin, { id: "fr0006" }), { draft: null, from: [] });
  assert.equal(sent, null);

  // 7. When AI succeeds on a French ticket, it receives French HELP_FR pages and zero PII.
  sent = null;
  const aiOk = await desk(frShipping, {
    askForRoom: async (req) => {
      sent = req;
      return { ok: true, text: JSON.stringify({ answered: true, body: "Allez dans Réglages puis Livraison pour choisir vos tarifs." }) };
    },
  }).draft(admin, { id: "fr0001" });
  assert.equal(aiOk.draft, "Bonjour Mo,\n\nAllez dans Réglages puis Livraison pour choisir vos tarifs.");
  assert.equal(aiOk.from[0], HELP_FR.shipping[0]);
  assert.match(sent.systemInstruction.parts[0].text, /livraison/i);
  assert.doesNotMatch(JSON.stringify(sent), /moth@example|Reyes/);
});

