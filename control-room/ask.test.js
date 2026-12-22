// The Ask panel (ask.js), drafted answers (draftAnswers.js), finding an order (findOrders.js) and reminders (reminders.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeRegistry } from "../setup/fakes.js";
import { platformSettings } from "../services/settings.js";
import { platformWorld } from "../walkthrough/world.js";
import { checkedAnswer, createAsk } from "./ask.js";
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
  assert.equal((await desk(ticket({ language: "fr" }), { ok: false, code: "busy" }).draft(admin, { id: "abc123" })).draft, null);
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
