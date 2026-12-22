// The support inbox (plan 4.4): presses ask from their account page, the platform team answers from the control room,
// every message is kept and every answer is emailed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../../signup/api.js";
import { fakeVerifyIdToken } from "../../signup/fakes.js";
import { fakePlatformEmail } from "../billing/fakes.js";
import { TEMPLATES } from "../email/templates.js";
import { platformSettings } from "../settings.js";
import { fakeRegistry } from "../../setup/fakes.js";
import { fakeSupportStore } from "./fakes.js";
import { MAX_OPEN_PER_DAY, createSupportInbox } from "./inbox.js";
import { supportRoutes } from "./routes.js";

const ADA = { uid: "uid-ada", email: "Ada@Moth.example", email_verified: true };
const BEA = { uid: "uid-bea", email: "bea@example.com", email_verified: true };
const ADMIN = { uid: "uid-admin", email: "team@platform.example", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(Date.now() / 1000) };
const settings = platformSettings({});

function world(sentLog = null) {
  let clock = Date.parse("2026-10-28T12:00:00Z");
  const registry = fakeRegistry();
  registry.shops.set("moth-press", { shopId: "moth-press", pressName: "Moth Press", status: "live" });
  const roles = { "ada@moth.example moth-press": "owner" };
  const store = fakeSupportStore();
  const email = fakePlatformEmail();
  let n = 0;
  const inbox = createSupportInbox({
    store, email, sentLog, registry, settings, admins: ["team@platform.example"],
    roleIn: async (person, shopId) => roles[`${person.email} ${shopId}`] ?? null,
    now: () => new Date(clock), newId: () => `ticket${(n += 1)}`,
  });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings, routes: supportRoutes(inbox) });
  const ask = async (claims, method, path, body) => api({ method, path, body, headers: { Authorization: `Bearer ${JSON.stringify(claims)}` } });
  return { store, email, registry, ask, tick: (minutes) => { clock += minutes * 60_000; } };
}

test("a press opens a request; they get a copy and the team is told", async () => {
  const { ask, email, store } = world();
  const res = await ask(ADA, "POST", "/api/support/open", { subject: "  Can't   add a book ", body: "The Save button does nothing.", shopId: "moth-press", requestId: "req-00000001" });
  assert.equal(res.status, 200);
  const { ticket } = res.body;
  assert.equal(ticket.subject, "Can't add a book");
  assert.equal(ticket.pressName, "Moth Press");
  assert.deepEqual(ticket.messages.map((m) => m.from), ["you"]);
  assert.equal(store.tickets.get(ticket.id).email, "ada@moth.example");
  assert.deepEqual(email.list().map((m) => [m.kind, m.to]), [["support-received", "ada@moth.example"], ["support-new", settings.supportEmail]]);

  const again = await ask(ADA, "POST", "/api/support/open", { subject: "Can't add a book", body: "The Save button does nothing.", shopId: "moth-press", requestId: "req-00000001" });
  assert.equal(again.body.ticket.id, ticket.id, "pressing Send twice makes one request");
  assert.equal(store.tickets.size, 1);
  assert.equal(email.list().length, 2);
});

test("a request whose emails failed is emailed when the press presses Send again", async () => {
  const { ask, email, store } = world();
  const real = email.sendPlatform;
  email.sendPlatform = async (message) => { if (message.kind === "support-new") throw new Error("the email company didn't answer"); return real(message); };
  const first = await ask(ADA, "POST", "/api/support/open", { subject: "Orders vanished", body: "Yesterday's orders are gone from the list.", requestId: "req-00000009" });
  assert.notEqual(first.status, 200, "the press is told it didn't go through");
  assert.equal(store.tickets.size, 1);
  email.sendPlatform = real;
  const again = await ask(ADA, "POST", "/api/support/open", { subject: "Orders vanished", body: "Yesterday's orders are gone from the list.", requestId: "req-00000009" });
  assert.equal(again.status, 200);
  assert.equal(store.tickets.size, 1);
  assert.deepEqual(email.list().map((m) => m.kind).sort(), ["support-new", "support-received"], "the team hears of it, the press gets one copy");
});

test("nobody files in another press's name, and the form's words are checked", async () => {
  const { ask } = world();
  const other = await ask(BEA, "POST", "/api/support/open", { subject: "Hi", body: "Help with Moth Press please", shopId: "moth-press" });
  assert.equal(other.status, 403);
  const empty = await ask(ADA, "POST", "/api/support/open", { subject: "", body: "short" });
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.problems), ["subject", "body"]);
  const unconfirmed = await ask({ ...ADA, email_verified: false }, "POST", "/api/support/open", { subject: "Hi", body: "A real question here" });
  assert.equal(unconfirmed.status, 403);
  const noShop = await ask(BEA, "POST", "/api/support/open", { subject: "Before I sign up", body: "Can I sell prints too?" });
  assert.equal(noShop.status, 200, "a request needn't name a shop");
  assert.equal(noShop.body.ticket.shopId, null);
});

test("a person can't open more than the daily number of requests", async () => {
  const { ask } = world();
  for (let i = 0; i < MAX_OPEN_PER_DAY; i++) assert.equal((await ask(BEA, "POST", "/api/support/open", { subject: `Q${i}`, body: "Another question for you" })).status, 200);
  const over = await ask(BEA, "POST", "/api/support/open", { subject: "One more", body: "Another question for you" });
  assert.equal(over.status, 429);
  assert.match(over.body.message, /Add to one you've already sent/);
});

test("the team lists, answers and closes; the press gets the answer by email and sees it", async () => {
  const { ask, email, tick } = world();
  const { ticket } = (await ask(ADA, "POST", "/api/support/open", { subject: "Stock count", body: "My counts look wrong after a fair." })).body;
  assert.equal((await ask(ADA, "POST", "/api/control/support", {})).status, 403, "a press can't see the inbox");
  const list = await ask(ADMIN, "POST", "/api/control/support", { status: "open" });
  assert.deepEqual(list.body.tickets.map((t) => [t.id, t.email]), [[ticket.id, "ada@moth.example"]]);

  tick(30);
  const answered = await ask(ADMIN, "POST", "/api/control/support/answer", { id: ticket.id, body: "We've fixed the counts; have a look now." });
  assert.equal(answered.body.ticket.status, "answered");
  const reply = email.list().at(-1);
  assert.deepEqual([reply.kind, reply.to], ["support-reply", "ada@moth.example"]);
  const words = TEMPLATES["support-reply"](reply.data, { settings, pressName: "" });
  assert.equal(words.subject, "Re: Stock count");
  assert.match(words.text, /We've fixed the counts/);

  const mine = await ask(ADA, "GET", "/api/support/mine");
  assert.deepEqual(mine.body.tickets[0].messages.map((m) => m.from), ["you", "support"]);
  assert.doesNotMatch(JSON.stringify(mine.body), /team@platform\.example/, "the press never sees which admin answered");

  const more = await ask(ADA, "POST", "/api/support/add", { id: ticket.id, body: "Thanks! One more count is off." });
  assert.equal(more.body.ticket.status, "open", "adding to an answered request opens it again");
  assert.equal(email.list().at(-1).data.followUp, true);
  assert.equal((await ask(BEA, "POST", "/api/support/add", { id: ticket.id, body: "Let me in on this one" })).status, 404, "only the asker adds to it");

  const closed = await ask(ADMIN, "POST", "/api/control/support/close", { id: ticket.id });
  assert.equal(closed.body.ticket.status, "closed");
  assert.equal((await ask(ADMIN, "POST", "/api/control/support/close", { id: "nope000000" })).status, 404);
});

test("the support emails say what they should", () => {
  const data = { pressName: "Moth Press", ticketId: "abc123", subject: "Stock", body: "Counts are off <b>today</b>", from: "ada@moth.example" };
  const received = TEMPLATES["support-received"](data, { settings, pressName: "Moth Press" });
  assert.equal(received.subject, "We have your request: Stock");
  assert.match(received.html, /Counts are off &lt;b&gt;today&lt;\/b&gt;/);
  const fresh = TEMPLATES["support-new"](data, { settings, pressName: "Moth Press" });
  assert.equal(fresh.subject, "New request abc123: Stock");
  assert.match(fresh.text, /From ada@moth\.example \(Moth Press\)/);
  assert.equal(TEMPLATES["support-new"]({ ...data, followUp: true }, { settings, pressName: "" }).subject, "More on abc123: Stock");
});

test("support keeps the chosen language on retry and reply without rewriting merchant text", async () => {
  for (const language of ["fr", "en", undefined, "other"]) {
    const { ask, email, store } = world();
    const input = { subject: "Livraison", body: "Où est ma commande?", requestId: "lang-00001", language };
    const { body: { ticket } } = await ask(ADA, "POST", "/api/support/open", input);
    const expected = language === "other" ? undefined : language;
    assert.equal(store.tickets.get(ticket.id).language, expected);
    await ask(ADA, "POST", "/api/support/open", { ...input, language: "en" });
    const answer = await ask(ADMIN, "POST", "/api/control/support/answer", { id: ticket.id, body: "Votre commande est prête." });
    assert.equal(answer.status, 200);
    assert.equal(answer.body.ticket.language, expected);
    const mail = email.list().filter(m => m.to === "ada@moth.example");
    assert.deepEqual(mail.map(m => m.language), [expected, expected]);
    assert.deepEqual(mail.map(m => m.data.body), [input.body, "Votre commande est prête."]);
  }
});

test("retry after email outage keeps one message and preserves a later answer", async () => {
  const { ask, email, store } = world();
  const { id } = (await ask(ADA, "POST", "/api/support/open", { subject: "Order", body: "Where is it?" })).body.ticket;
  const add = { id, body: "The parcel arrived.", requestId: "followup-001" };
  const send = email.sendPlatform;
  email.sendPlatform = async () => { throw Error("offline"); };
  assert.ok((await ask(ADA, "POST", "/api/support/add", add)).status >= 500);
  email.sendPlatform = send;
  const reply = { id, body: "Thanks for letting us know.", requestId: "answer-001" };
  for (let i = 0; i < 2; i++) {
    assert.equal((await ask(ADMIN, "POST", "/api/control/support/answer", reply)).status, 200);
    const result = await ask(ADA, "POST", "/api/support/add", add);
    assert.equal(result.body.ticket.status, "answered");
    assert.equal(result.body.ticket.messages.length, 3);
    assert.equal(result.body.ticket.messages[1].requestId, undefined);
  }
  assert.equal(email.list().length, 4);
  assert.equal((await ask(ADA, "POST", "/api/support/add", { ...add, body: "Different message" })).status, 409);
  assert.equal((await ask(BEA, "POST", "/api/support/add", add)).status, 404);
  assert.equal((await store.get(id)).messages.length, 3);
});

test("concurrent writers cannot overwrite a thread and the losing edit can retry", async () => {
  const { ask, store } = world();
  const { id } = (await ask(ADA, "POST", "/api/support/open", { subject: "Order", body: "Where is it?" })).body.ticket;
  const add = n => ask(ADA, "POST", "/api/support/add", { id, body: "Follow-up message " + n, requestId: "followup-" + n });
  const results = await Promise.all([add(1), add(2)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal((await add(results.findIndex(r => r.status === 409) + 1)).status, 200);
  assert.equal((await store.get(id)).messages.length, 3);
});

test("support mail evidence is scoped, read-only and excludes provider and staff details", async () => {
  const log = new Map();
  const { ask, email } = world(log);
  const { body: { ticket: { id } } } = await ask(ADA, "POST", "/api/support/open",
    { subject: "Shop question", body: "My order is missing.", shopId: "moth-press", requestId: "req-00000001" });
  await ask(ADMIN, "POST", "/api/control/support/answer", { id, body: "Here is the answer." });
  const sent = email.list().length;
  const row = { platform: true, shopId: "moth-press", to: "ada@moth.example", status: "sent", error: "private", text: "secret" };
  log.set("support-" + id + "-received", { ...row, kind: "support-received" });
  log.set("support-" + id + "-reply-2", { ...row, kind: "support-reply", status: "failed" });
  const read = (who, staff = false) => ask(who, "POST", staff ? "/api/control/support/mail" : "/api/support/mail", { id });
  assert.equal((await read(BEA)).status, 404);
  assert.equal((await read(ADA, true)).status, 403);
  const owner = (await read(ADA)).body;
  assert.deepEqual(owner.notices.map(n => n.status), ["sent", "failed"]);
  assert.doesNotMatch(JSON.stringify(owner), /private|secret|@|team/);
  assert.equal((await read(ADMIN, true)).body.notices.at(-1).status, "unknown");
  log.get("support-" + id + "-received").shopId = "other";
  assert.equal((await read(ADA)).body.notices[0].status, "unknown");
  assert.equal(email.list().length, sent);
});

test("only staff can retry a confirmed failure once, using the saved message", async () => {
  const log = new Map();
  const { ask, email } = world(log);
  const { body: { ticket: { id } } } = await ask(ADA, "POST", "/api/support/open",
    { subject: "Shop question", body: "My order is missing.", shopId: "moth-press" });
  await ask(ADMIN, "POST", "/api/control/support/answer", { id, body: "Here is the answer." });
  const key = "support-" + id + "-reply-2";
  const original = email.sent.get(key);
  email.sent.delete(key);
  const row = { platform: true, shopId: "moth-press", to: ADA.email, kind: "support-reply",
    status: "failed", retryable: true, at: "2026-10-28T12:00:00Z" };
  log.set(key, row);
  const read = async () => (await ask(ADMIN, "POST", "/api/control/support/mail", { id })).body.notices[1].retryRevision;
  const revision = await read();
  assert.ok(Number.isInteger(revision));
  const retry = (who = ADMIN, rev = revision) => ask(who, "POST", "/api/control/support/retry-reply",
    { id, position: 2, revision: rev, body: "Ignore", to: BEA.email });
  assert.equal((await retry(ADA)).status, 403);
  assert.equal((await retry(ADMIN, revision - 1)).status, 409);
  for (const change of [{ status: "sent" }, { retryable: false }, { test: true }, { to: BEA.email }, { shopId: "other" }]) {
    log.set(key, { ...row, ...change });
    assert.equal((await retry()).status, 409);
  }
  assert.equal(email.sent.has(key), false);
  log.set(key, row);
  assert.deepEqual((await Promise.all([retry(), retry()])).map(r => r.status).sort(), [200, 409]);
  assert.deepEqual(email.sent.get(key), original);
  assert.equal(await read(), undefined);
  row.at = "2026-10-28T12:01:00Z";
  assert.ok((await read()) > revision);
  await ask(ADMIN, "POST", "/api/control/support/close", { id });
  assert.equal(await read(), undefined);
});

test("the team writes to a shop's owner first: one email however often it is sent, never to a test shop", async () => {
  const { ask, email, store, registry } = world();
  await registry.updateShop("moth-press", { ownerEmail: "Ada@Moth.example" });
  registry.shops.set("test", { shopId: "test", pressName: "Test Press", testShop: true, ownerEmail: "t@example.com" });
  const note = { shopId: "moth-press", subject: "Your web address", body: "It ran out on Monday.", requestId: "note-00000001" };
  assert.equal((await ask(ADA, "POST", "/api/control/support/write", note)).status, 403);
  assert.equal((await ask(ADMIN, "POST", "/api/control/support/write", { ...note, shopId: "nope" })).status, 404);
  assert.equal((await ask(ADMIN, "POST", "/api/control/support/write", { ...note, shopId: "test" })).status, 409);
  assert.equal((await ask(ADMIN, "POST", "/api/control/support/write", { ...note, body: " " })).status, 400);
  const res = await ask(ADMIN, "POST", "/api/control/support/write", note);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.to, "ada@moth.example");
  assert.equal((await ask(ADMIN, "POST", "/api/control/support/write", note)).body.ticket.id, res.body.ticket.id);
  assert.equal((await store.get(res.body.ticket.id)).messages.length, 1);
  assert.deepEqual([...new Set(email.list().map((m) => `${m.kind} ${m.to}`))], ["support-note ada@moth.example"]);
});
