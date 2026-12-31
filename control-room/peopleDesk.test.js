// Shops › People (peopleDesk.js): one person put together from every list, what can be done for them, and who can't start a shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPeopleDesk } from "./peopleDesk.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { fakeAccountStores, fakeAuthUsers, fakeRecoveryStore } from "../accounts/fakes.js";
import { fakeFrontDoorStores, fakeSignupStores } from "../signup/fakes.js";
import { fakeSupportStore } from "../services/support/fakes.js";
import { fakeSentLog, fakeGmailFetch, pretendEmailEnv } from "../services/email/fakes.js";
import { createEmailService } from "../services/email/index.js";
import { memoryWaiting } from "../services/email/waiting.js";
import { blockFor, createBlockList, readBlock } from "../signup/blockList.js";
import { platformAuthUsers } from "../clients/identity.js";
import { peopleRows, personIs } from "./ui/peoplePage.js";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: NOW / 1000, firebase: { sign_in_provider: "google.com" } };
const SHOPS = [
  { shopId: "fern", pressName: "Fern", ownerEmail: "Ada@fern.example", status: "live", createdAt: "2026-11-01T00:00:00Z" },
  { shopId: "lune", pressName: "Lune", ownerEmail: "lou@lune.example", status: "live", createdAt: "2026-12-01T00:00:00Z" },
];
async function world() {
  const now = () => new Date(NOW);
  const [stores, team, doors, state, activity, sentLog, outbox, google, authUsers, recoveries, support] = [fakeSignupStores(), fakeAccountStores(), fakeFrontDoorStores(), fakePlatformState(), fakeActivity(), fakeSentLog(), memoryWaiting(), fakeGmailFetch(), fakeAuthUsers(), fakeRecoveryStore(), fakeSupportStore()];
  const registry = { listShops: async () => structuredClone(SHOPS), getShop: async (id) => SHOPS.find((s) => s.shopId === id) ?? null };
  const email = createEmailService({ env: pretendEmailEnv(), fetch: google.fetch, registry, sentLog, outbox, now, sleep: async () => {} });
  const blockList = createBlockList({ state, supportEmail: "help@example.com", now });
  await stores.accounts.set("u1", { accountId: "u1", email: "ada@fern.example", name: "Ada", createdAt: "2026-10-30T00:00:00Z", shops: { fern: "owner" } });
  await team.memberships.set("lune", "ada@fern.example", { shopId: "lune", email: "ada@fern.example", role: "staff", addedAt: "2026-12-10T00:00:00Z" });
  const made = { ...{ stores, team, doors, state, activity, sentLog, outbox, google, authUsers, recoveries, support, blockList, email } };
  made.with = (more = {}) => createPeopleDesk({
    admins: ["admin@example.com"], registry, accounts: stores.accounts, memberships: team.memberships, teamInvites: team.invites, signups: stores.signups, presses: doors.presses,
    waitlist: { list: async () => [{ email: "sam@new.example", firstSignedUpAt: "2026-12-29T00:00:00Z" }] }, invites: { wasSent: async () => false }, support, recoveries,
    devices: { get: async () => ({ known: { k: { browser: "Chrome on Mac", firstSeenAt: "2026-11-01T00:00:00Z", lastSeenAt: "2026-12-29T00:00:00Z" } } }) },
    emailLog: sentLog, waiting: outbox, email, authUsers, blockList, notes: fakePlatformState(), platformDomain: "platform.example", activity, now, ...more,
  });
  made.desk = made.with();
  return made;
}

test("everybody once, with every shop they're on and what they are", async () => {
  const { desk } = await world();
  const { people } = await desk.list(admin);
  const ada = people.find((one) => one.email === "ada@fern.example");
  assert.deepEqual([ada.is, ada.shops.map((s) => [s.shopId, s.role])], [["owner", "team"], [["fern", "owner"], ["lune", "staff"]]]);
  assert.deepEqual(people.find((one) => one.email === "sam@new.example").is, ["waiting"]);
  assert.equal(people.length, 3);
  await assert.rejects(desk.list({ ...admin, email: "ada@fern.example" }), { status: 403 });
});

test("one person: a part that can't be read says so and never hides the rest", async () => {
  const w = await world();
  const { person } = await w.desk.one(admin, { email: " ADA@fern.example " });
  assert.deepEqual([person.name, person.hasAccount, person.devices[0].browser, person.tickets, person.emails], ["Ada", true, "Chrome on Mac", [], []]);
  const broken = w.with({ support: { listByEmail: async () => { throw new Error("down"); } } });
  const again = (await broken.one(admin, { email: "ada@fern.example" })).person;
  assert.equal(again.tickets, null);
  assert.equal(again.shops.length, 2);
  // Somebody Colophon has never heard of still has a page: a note or a block can be put there.
  assert.deepEqual((await w.desk.one(admin, { email: "who@nowhere.example" })).person.shops, []);
  await assert.rejects(w.desk.one(admin, { email: "nonsense" }), { status: 400 });
});

test("an email goes again as it was, once an hour, and never one that carries a way in", async () => {
  const w = await world();
  await w.email.sendPlatform({ kind: "bill-paid", to: "ada@fern.example", language: "en", idempotencyKey: "billing/1", data: { price: "$7.40", number: "C-1", paidOn: "1 December", from: "1", to: "2", tax: "$1", bill: "https://a.example", link: "https://a.example", planName: "Shop" } });
  await w.email.sendPlatform({ kind: "sign-in-code", to: "ada@fern.example", language: "en", idempotencyKey: "code/1", data: { code: "123456" } });
  const { person } = await w.desk.one(admin, { email: "ada@fern.example" });
  assert.equal(JSON.stringify(person).includes("123456"), false);
  const bill = person.emails.find((e) => e.id === "billing/1");
  assert.equal(bill.again, true);
  assert.equal(person.emails.find((e) => e.id === "code/1").again, undefined);
  await assert.rejects(w.desk.sendAgain(admin, { id: "code/1" }), { status: 404 });
  assert.deepEqual(await w.desk.sendAgain(admin, { id: "billing/1" }), { sentTo: "ada@fern.example" });
  assert.equal(w.google.delivered.at(-1).subject, w.google.delivered[0].subject);
  await assert.rejects(w.desk.sendAgain(admin, { id: "billing/1" }), { status: 409 });
  assert.equal(w.google.delivered.length, 3);
});

test("who can't start a shop: an address or a domain, never everybody's mail company and never you", async () => {
  const w = await world();
  await assert.rejects(w.desk.block(admin, { value: "gmail.com", why: "spam shops" }), { status: 409 });
  await assert.rejects(w.desk.block(admin, { value: "example.com", why: "spam shops" }), { status: 409 }, "your own address is there");
  await assert.rejects(w.desk.block(admin, { value: "platform.example", why: "spam shops" }), { status: 409 });
  await assert.rejects(w.desk.block(admin, { value: "bad@new.example", why: "" }), { status: 400 });
  const { id } = await w.desk.block(admin, { value: "@new.example", why: "Spam shops" });
  await w.desk.block(admin, { value: "new.example", why: "Spam shops" });
  const { blocked, people } = await w.desk.list(admin);
  assert.deepEqual(blocked.map((b) => [b.value, b.shutsOut]), [["new.example", 1]]);
  assert.equal(people.find((one) => one.email === "sam@new.example").blocked, true);
  assert.match(await w.blockList.refusal("x@mail.new.example"), /help@example.com/);
  assert.equal(await w.blockList.refusal("x@brandnew.example"), null);
  await w.desk.unblock(admin, { id });
  assert.equal(await w.blockList.refusal("sam@new.example"), null);
  assert.deepEqual((await w.activity.list()).map((e) => e.what).sort(), ["person-blocked", "person-unblocked"]);
});

test("what was typed, read as an address or a domain", () => {
  assert.deepEqual(readBlock(" A@B.example "), { what: "address", value: "a@b.example" });
  assert.deepEqual(readBlock("@b.example"), { what: "domain", value: "b.example" });
  for (const bad of ["", "b", "a b@c.example", "http://b.example", "a@b@c.example"]) assert.equal(readBlock(bad), null, bad);
  assert.equal(blockFor([{ what: "address", value: "a@b.example" }], "A@b.example").value, "a@b.example");
});

test("signing somebody out everywhere, never yourself", async () => {
  const w = await world();
  assert.deepEqual(await w.desk.signOut(admin, { email: "ada@fern.example" }), { done: true });
  assert.deepEqual(w.authUsers.signedOut, ["u1"]);
  await assert.rejects(w.desk.signOut(admin, { email: "sam@new.example" }), { status: 404 });
  await assert.rejects(w.desk.signOut(admin, { email: "admin@example.com" }), { status: 409 });
  let asked;
  await platformAuthUsers({ token: async () => "t", projectId: "p", fetch: async (url, init) => { asked = [url, JSON.parse(init.body)]; return { ok: true, status: 200, json: async () => ({}), text: async () => "{}", headers: new Headers() }; } }).signOut("u1", new Date(NOW));
  assert.match(asked[0], /projects\/p\/accounts:update$/);
  assert.deepEqual(asked[1], { localId: "u1", validSince: String(NOW / 1000) });
  const looking = (answer) => platformAuthUsers({ token: async () => "t", projectId: "p", fetch: async (url, init) => { asked = [url, JSON.parse(init.body)]; return { ok: true, status: 200, json: async () => answer, text: async () => JSON.stringify(answer), headers: new Headers() }; } });
  assert.deepEqual(await looking({ users: [{ localId: "u1", email: "Ada@fern.example" }] }).find({ email: "ada@fern.example" }), [{ uid: "u1", email: "ada@fern.example" }]);
  assert.match(asked[0], /accounts:lookup$/);
  assert.deepEqual(await looking({ kind: "x" }).find({ uid: "u9" }), []);
  assert.deepEqual(asked[1], { localId: ["u9"] });
});

test("private notes are kept with the person and their words stay out of the history", async () => {
  const w = await world();
  const { person } = await w.desk.note(admin, { email: "ada@fern.example", words: "Call before the fair" });
  assert.equal(person.notes[0].words, "Call before the fair");
  assert.equal(JSON.stringify(await w.activity.list()).includes("fair"), false);
  assert.deepEqual((await w.desk.note(admin, { email: "ada@fern.example", off: person.notes[0].id })).person.notes, []);
});

test("the list's words, and finding somebody", () => {
  const people = [{ email: "ada@fern.example", name: "Ada", is: ["owner", "team"], shops: [{ name: "Fern", role: "owner", open: true }, { name: "Lune", role: "staff", open: true }] }, { email: "sam@new.example", name: "", is: ["waiting"], shops: [] }];
  assert.equal(personIs(people[0]), "Owns Fern, helps at Lune");
  assert.equal(personIs(people[1]), "On the waiting list");
  assert.deepEqual(peopleRows(people, { typed: "fern", show: "all" }).map((p) => p.email), ["ada@fern.example"]);
  assert.deepEqual(peopleRows(people, { typed: "", show: "waiting" }).map((p) => p.email), ["sam@new.example"]);
});

test("sending again never leaves a copy in line, and a copy of a copy counts as the same email", async () => {
  const w = await world();
  const busy = { status: 503, body: {} };
  const google = fakeGmailFetch([busy, busy, busy, busy, busy, busy]);
  const { createEmailService: make } = await import("../services/email/index.js");
  const email = make({ env: pretendEmailEnv(), fetch: google.fetch, registry: { getShop: async () => null }, sentLog: w.sentLog, outbox: w.outbox, now: () => new Date(NOW), sleep: async () => {} });
  const desk = w.with({ email });
  const bill = { kind: "bill-paid", to: "ada@fern.example", language: "en", idempotencyKey: "billing/2", data: { price: "$7.40", number: "C-1", paidOn: "1 December", from: "1", to: "2", tax: "$1", bill: "https://a.example", link: "https://a.example", planName: "Shop" } };
  await assert.rejects(email.sendPlatform(bill));
  await assert.rejects(desk.sendAgain(admin, { id: "billing/2" }), { status: 409 }, "it's in line already");
  await w.outbox.remove("billing/2");
  await assert.rejects(desk.sendAgain(admin, { id: "billing/2" }), { status: 502 });
  assert.equal(w.outbox.items.size, 0);
  await desk.sendAgain(admin, { id: "billing/2" });
  const copy = (await w.sentLog.listByAddress("ada@fern.example")).find((row) => row.againOf === "billing/2" && row.status === "sent");
  await assert.rejects(desk.sendAgain(admin, { id: copy.key }), { status: 409 });
  assert.equal(google.delivered.length, 1);
});

test("one inbox, however it's written, and a link's own key never stays in a copy", async () => {
  const at = (name) => [name, "gmail.com"].join("@");
  assert.equal(blockFor([{ what: "address", value: at("bad") }], at("b.a.d+shop2"))?.value, at("bad"));
  assert.equal(blockFor([{ what: "address", value: "bad@x.example" }], "b.ad@x.example"), null);
  const w = await world();
  await w.email.sendPlatform({ kind: "press-message", to: "ada@fern.example", language: "en", idempotencyKey: "m/1", data: { pressName: "Fern", words: "See https://a.example/keep.html?shop=fern&t=abcdefghijklmnop1234", link: null } });
  const row = await w.sentLog.get("m/1");
  assert.equal(row.text.includes("abcdefghijklmnop1234"), false);
  assert.equal(w.google.delivered.at(-1).text.includes("abcdefghijklmnop1234"), true);
});

test("one inbox is one inbox, and nobody can shut out a mail company or a whole country", async () => {
  const { blockFor, isEverybodys, readBlock } = await import("../signup/blockList.js");
  const at = (name, company = "gmail.com") => [name, company].join("@");
  const items = [{ id: "x", ...readBlock(at("j.oe")) }];
  for (const email of [at("joe"), at("JOE+2"), at("joe", "googlemail.com")]) assert.ok(blockFor(items, email), email);
  assert.equal(blockFor(items, at("joe", "outlook.com")), null);
  for (const domain of ["gmail.com", "hotmail.ca", "outlook.fr", "yahoo.co.uk", "co.uk", "com.au", "org.uk"]) assert.ok(isEverybodys(domain), domain);
  for (const domain of ["moth.example", "bbc.co.uk", "live-music.ca", "yahoos.ca", "aco.uk"]) assert.equal(isEverybodys(domain), false, domain);
});
