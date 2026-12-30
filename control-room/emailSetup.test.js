// Behind the scenes › Set up › Email: the steps, the switch that only turns on once Google said yes, and what waits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createEmailSetup, emailSetupRoutes } from "./emailSetup.js";
import { emailLead, emailSteps } from "./ui/emailSetupPage.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { createEmailSwitch } from "../services/email/switch.js";
import { memoryWaiting } from "../services/email/waiting.js";
import { moreNeeds, buildTodo } from "./todo.js";

const NOW = new Date("2026-12-29T15:00:00Z");
const claims = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) };
const good = { mailbox: "notifications@shop.example", scope: "s", number: "1234567890123", permission: { state: "good" }, lines: ["mail", "spf", "dkim", "dmarc"].map((id) => ({ id, state: "good" })) };

async function world({ checked = good, env = {}, waiting = [] } = {}) {
  const activity = fakeActivity();
  const state = fakePlatformState();
  const store = memoryWaiting();
  for (const [id, more] of waiting) await store.put(id, { id, kind: "bill-paid", to: `${id}@example.com`, since: "2026-12-29T12:00:00.000Z", status: "waiting", nextAt: "2026-12-29T16:00:00.000Z", parts: { subject: `For ${id}`, text: "secret words" }, ...more });
  const sent = [];
  const refused = new Set();
  let looked = 0;
  const emailSwitch = createEmailSwitch({ env, state, now: () => NOW });
  const email = {
    settings: { senderEmail: "notifications@shop.example", supportEmail: "support@shop.example", platformName: "Colophon" },
    sendPlatform: async (message) => { sent.push(message); },
    sendWaitingNow: async (id) => { if (refused.has(id)) throw new Error("Google refused the email"); sent.push(id); await store.remove(id); return { sent: true }; },
  };
  const now = { checked };
  const desk = createEmailSetup({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), email, emailSwitch, waiting: store, state, activity, check: async () => { looked += 1; return now.checked; }, now: () => NOW });
  const routes = emailSetupRoutes(desk);
  const ask = (path, body, who = claims) => routes[`${body === undefined ? "GET" : "POST"} /api/control/email-setup${path}`](who, { body });
  return { ask, sent, store, refused, activity, now, emailSwitch, looks: () => looked };
}

test("only an admin reads or presses anything", async () => {
  const w = await world();
  const other = { ...claims, email: "someone@example.com" };
  await assert.rejects(w.ask("", undefined, other), { status: 403 });
  for (const [path, body] of [["/check", {}], ["/switch", { on: true }], ["/test", {}], ["/waiting", { ids: ["a"], what: "send" }]]) await assert.rejects(w.ask(path, body, other), { status: 403 }, path);
  assert.equal(w.looks(), 0);
});

test("the switch asks Google again and stays off until it says yes; each press is written down", async () => {
  const w = await world({ checked: { ...good, permission: { state: "not-allowed", said: "no" } } });
  await assert.rejects(w.ask("/switch", { on: true }), { status: 409 });
  assert.equal(await w.emailSwitch.isOn(), false);
  await assert.rejects(w.ask("/test", {}), { status: 409 });
  w.now.checked = good;
  const on = await w.ask("/switch", { on: true });
  assert.deepEqual([on.on, on.since], [true, NOW.toISOString()]);
  assert.equal(w.looks(), 2);
  assert.deepEqual(await w.ask("/test", {}), { sentTo: "admin@example.com" });
  assert.equal(w.sent[0].test, true, "marked [Test], and only to the one who pressed");
  await assert.rejects(w.ask("/switch", { on: "yes" }), { status: 400 });
  assert.equal((await w.ask("/switch", { on: false })).on, false);
  assert.deepEqual((await w.activity.list()).map((e) => e.what).sort(), ["sending-off", "sending-on"]);
  // On in the server's own settings: it can still be stopped from here.
  const set = await world({ env: { GMAIL_SENDING: "on" } });
  assert.equal((await set.ask("/switch", { on: false })).on, false);
});

test("what waits: sent or let go when a person says so, never while email is off, and never with its words", async () => {
  const w = await world({ waiting: [["a"], ["b", { status: "held" }], ["c"]] });
  const page = await w.ask("");
  assert.equal(page.waiting.length, 3);
  assert.ok(!JSON.stringify(page).includes("secret words"));
  await assert.rejects(w.ask("/waiting", { ids: ["a"], what: "send" }), { status: 409 });
  assert.equal((await w.ask("/waiting", { ids: ["a"], what: "drop" })).done, 1);
  await w.ask("/switch", { on: true });
  w.refused.add("c");
  const answer = await w.ask("/waiting", { ids: ["b", "c", "gone"], what: "send" });
  assert.deepEqual([answer.done, answer.failed.map((f) => f.id), answer.waiting.map((x) => x.id)], [1, ["c"], ["c"]]);
  for (const bad of [{ ids: [], what: "send" }, { ids: Array(21).fill("x"), what: "send" }, { ids: ["a"], what: "burn" }, { ids: [4], what: "drop" }]) await assert.rejects(w.ask("/waiting", bad), { status: 400 });
});

test("the page's steps follow what Google and the address book said", () => {
  const states = (view) => Object.fromEntries(emailSteps(view).map((s) => [s.id, [s.state, s.done]]));
  assert.deepEqual(states({ on: false, checked: null }), { mailbox: ["todo", false], lines: ["todo", false], allow: ["todo", false], switch: ["todo", false], test: ["todo", false] });
  const off = emailSteps({ on: false, checked: { permission: { state: "not-allowed" }, lines: [{ id: "spf", state: "missing" }, { id: "mail", state: "good" }] } });
  assert.deepEqual(off.map((s) => s.words), ["Not known yet", "1 of 2 there", "Google says not yet", "Off", ""]);
  assert.equal(off.find((s) => s.id === "switch").locked, true);
  const on = emailSteps({ on: true, checked: good, tested: true });
  assert.ok(on.every((s) => s.done && !s.locked));
  assert.match(emailLead({ on: false, waiting: [{}, {}] }), /2 emails wait for it/);
  assert.match(emailLead({ on: true, waiting: [{ state: "held" }] }), /1 older email needs your yes/);
});

test("Today hears of emails that are off with some waiting, and of older ones that need a yes", () => {
  const line = (emails) => buildTodo({ needs: moreNeeds({ emails, when: String }).emails })[0];
  assert.match(line({ sending: false, waiting: 3, held: 0 }).title, /emails are off/);
  assert.match(line({ sending: true, waiting: 3, held: 2 }).title, /2 older emails from Colophon wait/);
  assert.equal(line({ sending: true, waiting: 3, held: 0 }), undefined);
  assert.equal(line({ sending: false, waiting: 0, held: 0 }), undefined, "before anything waits, the launch steps say it");
});
