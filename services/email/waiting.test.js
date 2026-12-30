import test from "node:test";
import assert from "node:assert/strict";
import { createEmailService } from "./index.js";
import { fakeGmailFetch, fakeSentLog, pretendEmailEnv } from "./fakes.js";
import { GOES_FOR_HOURS, firestoreWaiting, goesUntil, memoryWaiting, waitingRow, waits, overtakes } from "./waiting.js";
import { createEmailSwitch } from "./switch.js";
import { PLATFORM_EMAILS } from "./catalog.js";

const HOUR = 3_600_000;
function make({ answers = [], on = true, tokenAnswer = null } = {}) {
  const clock = { ms: Date.parse("2026-12-29T12:00:00Z") };
  const google = fakeGmailFetch(answers, { tokenAnswer });
  const outbox = memoryWaiting();
  const sentLog = fakeSentLog();
  const world = { on, google, outbox, sentLog, clock };
  world.email = createEmailService({ env: pretendEmailEnv(), fetch: (...args) => google.fetch(...args), registry: { getShop: async () => null }, sentLog, outbox, sending: async () => world.on, now: () => new Date(clock.ms), sleep: async () => {} });
  world.bill = (key = "billing/one", more = {}) => world.email.sendPlatform({ kind: "bill-paid", to: "owner@example.com", language: "en", idempotencyKey: key, data: { price: "$7.40", number: "C-1", paidOn: "1 December", from: "1", to: "2", tax: "$1", bill: "https://a.example", link: "https://a.example", planName: "Shop" }, ...more });
  return world;
}

test("an email that couldn't go out waits, and goes once Google takes it again, once", async () => {
  const w = make({ answers: [{ status: 503, body: {} }, { status: 503, body: {} }, { status: 503, body: {} }] });
  await assert.rejects(w.bill());
  assert.equal(w.outbox.items.size, 1);
  assert.deepEqual(await w.email.drainOutbox(), { sent: 0, retry: 0, held: 0, gone: 0 }, "not due yet");
  w.clock.ms += 6 * 60_000;
  assert.equal((await w.email.drainOutbox()).sent, 1);
  assert.equal(w.outbox.items.size, 0);
  assert.equal(w.google.delivered.length, 1);
  // Whatever sent it first tries again with the same key: nothing more goes.
  assert.equal((await w.bill()).alreadySent, true);
  assert.equal(w.google.delivered.length, 1);
});

test("whatever sent it getting through by itself takes it out of the line without a second copy", async () => {
  const w = make({ answers: [{ status: 429, body: {} }, { status: 429, body: {} }, { status: 429, body: {} }] });
  await assert.rejects(w.bill());
  await w.bill();
  w.clock.ms += HOUR;
  assert.equal((await w.email.drainOutbox()).sent, 0);
  assert.equal(w.google.delivered.length, 1);
  assert.equal(w.outbox.items.size, 0);
});

test("while email is off nothing is tried and no try is counted; switched on, recent ones go and older ones ask", async () => {
  const w = make({ on: false });
  await assert.rejects(w.bill("billing/old"), /isn't set up yet/);
  w.clock.ms += (GOES_FOR_HOURS + 1) * HOUR;
  await assert.rejects(w.bill("billing/new"));
  assert.deepEqual(await w.email.drainOutbox(), { sent: 0, retry: 0, held: 1, gone: 0 }, "too old to go by itself, on or off");
  assert.equal(w.outbox.items.get("billing/old").tries, 0);
  w.on = true;
  w.clock.ms += 10 * 60_000;
  assert.deepEqual(await w.email.drainOutbox(), { sent: 1, retry: 0, held: 0, gone: 0 });
  assert.equal(w.outbox.items.get("billing/old").status, "held");
  // The next run leaves the older one for a person, however long email had been off.
  w.clock.ms += 6 * 24 * HOUR;
  assert.deepEqual(await w.email.drainOutbox(), { sent: 0, retry: 0, held: 0, gone: 0 });
  assert.deepEqual(await w.email.sendWaitingNow("billing/old"), { sent: true });
  assert.deepEqual(await w.email.sendWaitingNow("billing/old"), { gone: true });
  assert.equal(w.google.delivered.length, 2);
});

test("one nobody decides about leaves after a month", async () => {
  const w = make({ on: false });
  await assert.rejects(w.bill());
  w.on = true;
  w.clock.ms += 4 * 24 * HOUR;
  assert.equal((await w.email.drainOutbox()).held, 1);
  w.clock.ms += 27 * 24 * HOUR;
  assert.equal((await w.email.drainOutbox()).gone, 1);
  assert.equal(w.outbox.items.size, 0);
  assert.equal(w.google.delivered.length, 0);
});

test("a permission Google hasn't given keeps the email; an address Google refuses waits for a person", async () => {
  const w = make({ tokenAnswer: { status: 401, body: { error: "unauthorized_client", error_description: "not allowed" } } });
  await assert.rejects(w.bill());
  assert.equal(w.outbox.items.size, 1);
  w.clock.ms += HOUR;
  assert.equal((await w.email.drainOutbox()).retry, 1);
  const bad = make({ answers: [{ status: 503, body: {} }, { status: 503, body: {} }, { status: 503, body: {} }, { status: 400, body: { error: { message: "Invalid To header" } } }] });
  await assert.rejects(bad.bill());
  bad.clock.ms += HOUR;
  assert.equal((await bad.email.drainOutbox()).held, 1);
  assert.match(waitingRow(bad.outbox.items.get("billing/one")).error, /Invalid To header/);
  // Refused outright the first time, it is never kept: the one who sent it hears so.
  const refused = make({ answers: [{ status: 400, body: { error: { message: "Invalid To header" } } }] });
  await assert.rejects(refused.bill());
  assert.equal(refused.outbox.items.size, 0);
});

test("a run stops at Google's first 'slow down', so the rest aren't thrown after it", async () => {
  const w = make({ on: false });
  for (const n of [1, 2, 3]) await assert.rejects(w.bill(`billing/${n}`));
  w.on = true;
  w.clock.ms += HOUR;
  const slow = fakeGmailFetch(Array.from({ length: 3 }, () => ({ status: 429, body: {} })));
  w.google.fetch = slow.fetch;
  assert.equal((await w.email.drainOutbox()).retry, 1);
  assert.equal(slow.requests.length, 3, "one email, tried the client's three times");
});

test("codes, invites, notes to the owner, extras, letters and tests never wait", async () => {
  for (const kind of ["sign-in-code", "sign-in-link", "invite", "waitlist-invite", "data-export-ready", "health-alert", "support-new", "trial-tip", "shop-news", "shop-notice"]) assert.equal(waits(kind), false, kind);
  for (const kind of ["shop-starting", "bill-paid", "payment-failed", "support-reply", "terms-changed", "recovery-asked"]) assert.equal(waits(kind), true, kind);
  assert.equal(waits("not-one"), false);
  const w = make({ on: false });
  await assert.rejects(w.email.sendPlatform({ kind: "sign-in-code", to: "new@example.com", idempotencyKey: "c", data: { code: "123456" } }));
  await assert.rejects(w.bill("billing/test", { test: true }));
  assert.equal(w.outbox.items.size, 0);
  // Every email that waits has a time after which it asks first.
  for (const { kind } of PLATFORM_EMAILS.filter((e) => waits(e.kind))) assert.ok(goesUntil(kind, "2026-12-29T00:00:00.000Z") <= "2027-01-01T00:00:00.000Z", kind);
});

test("the control room's row never carries the email's words, and the store writes under one name", async () => {
  const w = make({ on: false });
  await assert.rejects(w.bill());
  const row = waitingRow([...w.outbox.items.values()][0]);
  assert.equal(row.name, "Receipt for a paid bill");
  assert.ok(!("parts" in row) && !/html|text/.test(Object.keys(row).join()));
  const asked = [];
  const store = firestoreWaiting({ get: async (p) => asked.push(p), set: async (p) => asked.push(p), remove: async (p) => asked.push(p), query: async (c, q) => { asked.push([c, q]); return []; } });
  await store.put("billing/a/b", {}); await store.remove("billing/a/b"); await store.listDue("2026-12-29", 5);
  assert.deepEqual(asked, ["emailWaiting/billing_a_b", "emailWaiting/billing_a_b", ["emailWaiting", { where: [["nextAt", "<=", "2026-12-29"]], limit: 5 }]]);
});

test("the switch: the control room's record, else the server's setting, and an unread record keeps the last answer", async () => {
  let ms = 0;
  let record = { on: true };
  const state = { get: async () => { if (record === "down") throw new Error("down"); return record; }, set: async (_, value) => { record = value; } };
  assert.equal(await createEmailSwitch({ env: { GMAIL_SENDING: "on" }, state: { get: async () => ({ on: false }) } }).isOn(), false);
  assert.equal(await createEmailSwitch({ env: { GMAIL_SENDING: "on" }, state: { get: async () => null } }).isOn(), true);
  assert.equal(await createEmailSwitch({ env: { GMAIL_SENDING: "on" }, state: { get: async () => { throw new Error("down"); } } }).isOn(), true);
  assert.equal(await createEmailSwitch({ env: {} }).isOn(), false);
  const s = createEmailSwitch({ env: {}, state, now: () => new Date(ms) });
  assert.equal(await s.isOn(), true);
  record = "down"; ms += 60_000;
  assert.equal(await s.isOn(), true);
  record = {}; ms += 60_000;
  assert.equal(await s.isOn(), false);
  await s.set(true, { by: "me@example.com", at: "2026-12-29T00:00:00.000Z" });
  assert.equal(await s.isOn(), true);
});

const busy = { status: 503, body: {} };
const threeBusy = [busy, busy, busy];

test("an email that may have arrived is never sent again by itself", async () => {
  const w = make({ answers: ["network"] });
  await assert.rejects(w.bill());
  const kept = w.outbox.items.get("billing/one");
  assert.equal(kept.status, "held");
  assert.equal(waitingRow(kept).mayHaveGone, true);
  w.clock.ms += 24 * HOUR;
  assert.deepEqual(await w.email.drainOutbox(), { sent: 0, retry: 0, held: 0, gone: 0 });
  assert.equal(w.google.requests.length, 1);
});

test("an email that went counts as sent even when its record can't be written", async () => {
  const w = make();
  const put = w.sentLog.put;
  let broken = 3;
  w.sentLog.put = async (...args) => { if (broken-- > 0) throw new Error("the database is away"); return put(...args); };
  assert.equal((await w.bill()).alreadySent, false);
  assert.equal(w.outbox.items.size, 0);
  assert.equal(w.google.delivered.length, 1);
});

test("two senders at once send one, and one being sent can't be let go", async () => {
  const w = make({ answers: threeBusy });
  await assert.rejects(w.bill());
  w.clock.ms += HOUR;
  let open;
  const gate = new Promise((done) => { open = done; });
  const fetch = w.google.fetch;
  w.google.fetch = async (...args) => { await gate; return fetch(...args); };
  const round = w.email.drainOutbox();
  await new Promise((done) => setTimeout(done, 5));
  await assert.rejects(w.email.sendWaitingNow("billing/one"), /going out right now/);
  assert.equal(await w.outbox.drop("billing/one", w.clock.ms), false);
  open();
  assert.equal((await round).sent, 1);
  assert.equal(w.google.delivered.length, 1);
});

test("one whose sender stopped halfway waits for a person", async () => {
  const w = make({ answers: threeBusy });
  await assert.rejects(w.bill());
  await w.outbox.claim("billing/one", w.clock.ms);
  w.clock.ms += HOUR;
  assert.equal((await w.email.drainOutbox()).held, 1);
  assert.equal(w.google.delivered.length, 0);
  assert.deepEqual(await w.email.sendWaitingNow("billing/one"), { sent: true });
});

test("Gmail refusing the whole mailbox keeps the email and stops the round after one", async () => {
  for (const no of [{ status: 401, body: {} }, { status: 403, body: { error: { errors: [{ reason: "accessNotConfigured" }] } } }, { status: 400, body: { error: { errors: [{ reason: "failedPrecondition" }] } } }]) {
    const w = make({ answers: [no, no, no] });
    await assert.rejects(w.bill("billing/a"));
    await assert.rejects(w.bill("billing/b"));
    w.clock.ms += HOUR;
    assert.deepEqual(await w.email.drainOutbox(), { sent: 0, retry: 1, held: 0, gone: 0 });
    w.clock.ms += HOUR;
    assert.equal((await w.email.drainOutbox()).sent, 2);
  }
});

test("news that has been overtaken leaves the line", async () => {
  const w = make({ answers: threeBusy });
  await assert.rejects(w.bill("billing/failed", { kind: "payment-failed", shopId: "shop-1", about: "in_b" }));
  await w.outbox.put("work-planned/w1/shop-1", { ...w.outbox.items.get("billing/failed"), id: "work-planned/w1/shop-1", kind: "work-planned" });
  // Another bill's receipt says nothing about this one.
  await w.bill("billing/other", { shopId: "shop-1", about: "in_a" });
  assert.equal(w.outbox.items.has("billing/failed"), true);
  await w.bill("billing/paid", { shopId: "shop-1", about: "in_b" });
  assert.deepEqual([...w.outbox.items.keys()], ["work-planned/w1/shop-1"]);
  assert.equal(await w.email.dropWaiting("work-planned/w1/"), 1);
});

test("a deleted account's emails leave the line, and a moved one's follow it", async () => {
  const w = make({ answers: [...threeBusy, ...threeBusy] });
  await assert.rejects(w.bill("billing/a"));
  assert.equal(await w.email.moveWaiting("Owner@example.com", "new@example.com"), 1);
  assert.equal(w.outbox.items.get("billing/a").to, "new@example.com");
  assert.equal(await w.email.moveWaiting("new@example.com"), 1);
  assert.equal(w.outbox.items.size, 0);
});

test("the same email failing again keeps its first time and its question", async () => {
  const w = make({ on: false });
  await assert.rejects(w.bill());
  const since = w.outbox.items.get("billing/one").since;
  w.clock.ms += (GOES_FOR_HOURS + 1) * HOUR;
  await assert.rejects(w.bill());
  assert.equal(w.outbox.items.get("billing/one").since, since);
  // The line is tidied with email off too.
  w.clock.ms += 10 * 60_000;
  assert.equal((await w.email.drainOutbox()).held, 1);
  await assert.rejects(w.bill());
  assert.equal(w.outbox.items.get("billing/one").status, "held");
  w.clock.ms += 40 * 24 * HOUR;
  assert.equal((await w.email.drainOutbox()).gone, 1);
});

test("one server's switch is another's at once when somebody presses", async () => {
  const records = new Map();
  const state = { get: async (id) => structuredClone(records.get(id) ?? null), set: async (id, row) => void records.set(id, row) };
  const [a, b] = [createEmailSwitch({ state }), createEmailSwitch({ state })];
  assert.equal(await b.isOn(), false);
  await a.set(true, { by: "a", at: "2026-12-30T00:00:00Z" });
  assert.equal(await b.isOn({ fresh: true }), true);
});

test("whatever sent it first trying again during the round still sends one", async () => {
  const w = make({ answers: threeBusy });
  await assert.rejects(w.bill());
  w.clock.ms += HOUR;
  let open;
  const gate = new Promise((done) => { open = done; });
  const fetch = w.google.fetch;
  w.google.fetch = async (...args) => { await gate; return fetch(...args); };
  const round = w.email.drainOutbox();
  await new Promise((done) => setTimeout(done, 5));
  assert.equal((await w.bill()).alreadySent, true);
  open();
  await round;
  assert.equal(w.google.delivered.length, 1);
});

test("trying again takes it off the line, and one that may have arrived waits for a yes even then", async () => {
  const w = make({ answers: [...threeBusy, "network"] });
  await assert.rejects(w.bill("billing/a"));
  await assert.rejects(w.bill("billing/b"));
  await w.bill("billing/a");
  assert.deepEqual([...w.outbox.items.keys()], ["billing/b"]);
  await assert.rejects(w.bill("billing/b"), /may have arrived/);
  assert.equal(w.google.delivered.length, 1);
  assert.deepEqual(await w.email.sendWaitingNow("billing/b"), { sent: true });
});

test("an account that moves, or goes, while its email is being tried", async () => {
  for (const [to, left] of [["new@example.com", ["new@example.com"]], [null, []]]) {
    const w = make({ answers: [...threeBusy, ...threeBusy] });
    await assert.rejects(w.bill());
    w.clock.ms += HOUR;
    let open;
    const gate = new Promise((done) => { open = done; });
    const fetch = w.google.fetch;
    w.google.fetch = async (...args) => { await gate; return fetch(...args); };
    const round = w.email.drainOutbox();
    await new Promise((done) => setTimeout(done, 5));
    await w.email.moveWaiting("owner@example.com", to);
    open();
    assert.equal((await round).retry, 1);
    assert.deepEqual([...w.outbox.items.values()].map((item) => item.to), left);
  }
});

test("news of something that is over leaves instead of going, and one that went late is known to have gone", async () => {
  const w = make({ answers: [...threeBusy, ...threeBusy] });
  await assert.rejects(w.bill("work/1", { until: new Date(w.clock.ms + 30 * 60_000).toISOString() }));
  await assert.rejects(w.bill("work/2"));
  assert.equal(await w.email.went("work/2"), false);
  w.clock.ms += HOUR;
  const counts = await w.email.drainOutbox();
  assert.deepEqual([counts.gone, counts.sent], [1, 1]);
  assert.equal(await w.email.went("work/2"), true);
  assert.equal(await w.email.went("work/1"), false);
});

test("calling off one planned work leaves the news of another in the line", () => {
  for (const [over, first] of [["work-off", "work-planned"], ["problem-fixed", "problem-started"]]) assert.equal(overtakes({ kind: over, shopId: "a" }, { kind: first, shopId: "a" }), false);
});

test("a card that opens a shop again, a longer trial and an ended plan each take the older news out of the line", () => {
  const over = (kind, waitingKind) => overtakes({ kind, shopId: "a" }, { kind: waitingKind, shopId: "a" });
  for (const kind of ["card-needed", "card-expiring", "trial-ending"]) for (const news of ["shop-reopened", "card-changed", "subscription-ended"]) assert.equal(over(news, kind), true, `${news} ${kind}`);
  assert.equal(over("trial-longer", "trial-ending"), true);
  assert.equal(over("shop-reopened", "payment-received"), false);
  assert.equal(overtakes({ kind: "shop-reopened", shopId: "b" }, { kind: "card-needed", shopId: "a" }), false);
});

test("a web address going live takes only its own older news out of the line, and mail about no shop takes nothing", () => {
  const item = { kind: "domain-not-pointing", shopId: "a", about: "moth.example" };
  assert.equal(overtakes({ kind: "domain-live", shopId: "a", about: "moth.example" }, item), true);
  assert.equal(overtakes({ kind: "domain-live", shopId: "a", about: "other.example" }, item), false);
  assert.equal(overtakes({ kind: "card-changed", shopId: null }, { kind: "card-needed", shopId: null }), false);
});

test("a run that read the line first never takes an email out of the hands of the person sending it", async () => {
  const w = make({ answers: threeBusy });
  await assert.rejects(w.bill());
  w.clock.ms += 80 * HOUR;
  // The run has its list; before it puts the late one aside, somebody presses Send now and Google is slow.
  const listDue = w.outbox.listDue;
  w.outbox.listDue = async (...args) => { const due = await listDue(...args); await w.outbox.claim("billing/one", w.clock.ms); return due; };
  assert.deepEqual(await w.email.drainOutbox(), { sent: 0, retry: 0, held: 0, gone: 0 });
  assert.ok(w.outbox.items.get("billing/one").sendingUntil, "it is still theirs");
  assert.equal((await w.outbox.claim("billing/one", w.clock.ms)).busy, true);
});
