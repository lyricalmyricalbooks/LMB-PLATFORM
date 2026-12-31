// Privacy requests (privacyDesk.js): the 30 days, the copy of what is held, deleting somebody who asked, and the answer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { platformWorld } from "../walkthrough/world.js";
import { answerWords, leftWords } from "./ui/privacyPage.js";
import { copyPage } from "./personCopy.js";
import { dueAfter } from "./privacyDesk.js";

const START = "2026-12-30T12:00:00.000Z";
const claims = (email, uid = email) => ({ uid, email, email_verified: true, auth_time: Math.floor(Date.parse(START) / 1000), firebase: { sign_in_provider: "google.com" } });
const admin = claims("admin@example.com");
const ask = (more = {}) => ({ email: "Noor@Example.com", name: "Noor", what: "copy", how: "email", askedOn: "2026-12-20", note: "", ...more });

async function world(more = {}) {
  const w = platformWorld({ start: START, waitlisted: [{ email: "noor@example.com", name: "Noor", press: "Noor & co", today: "At fairs", firstSignedUpAt: "2026-10-01T00:00:00.000Z", lastSignedUpAt: "2026-10-01T00:00:00.000Z" }], ...more });
  await w.stores.accounts.set("noor", { accountId: "noor", email: "noor@example.com", name: "Noor Haddad", createdAt: "2026-11-01T00:00:00.000Z", shops: {} });
  return w;
}
const press = (more = {}) => ({ pressId: "p1", ownerUid: "noor", ownerEmail: "noor@example.com", status: "setup", pressName: "Noor", lastSeenAt: START, ...more });

test("a request is due 30 days after the day it was made, and only the owner can see it", async () => {
  const w = await world();
  assert.equal(dueAfter("2026-12-20"), "2027-01-19");
  const { id } = await w.privacyDesk.save(admin, ask());
  assert.equal((await w.privacyDesk.save(admin, ask())).id, id, "pressed twice, kept once");
  const { items } = await w.privacyDesk.read(admin);
  assert.deepEqual([items.length, items[0].email, items[0].left, items[0].dueOn], [1, "noor@example.com", 20, "2027-01-19"]);
  await assert.rejects(w.privacyDesk.read(claims("noor@example.com")), { status: 403 });
  for (const bad of [{ email: "noor" }, { what: "constructor" }, { how: "x" }, { askedOn: "2027-01-02" }, { askedOn: "soon" }, { what: "other" }, { what: "shopper" }]) await assert.rejects(w.privacyDesk.save(admin, ask(bad)), { status: 400 });
});

test("Today says it in its last week, and Coming up has its day", async () => {
  const w = await world();
  await w.privacyDesk.save(admin, ask());
  assert.equal((await w.privacyDesk.waiting()).length, 0);
  await w.privacyDesk.save(admin, ask({ askedOn: "2026-12-05" }));
  assert.deepEqual((await w.privacyDesk.waiting()).map((r) => r.left), [5]);
  assert.deepEqual((await w.ahead.list(admin)).items.filter((i) => i.kind === "privacy").map((i) => i.on), ["2027-01-04", "2027-01-19"]);
});

test("the copy holds everything about them, in either language, and nothing in it can run", async () => {
  const w = await world();
  await w.peopleDesk.note(admin, { email: "noor@example.com", words: "<b>Met</b> at the fair" });
  await w.supportStore.saveRevision("T-1", { id: "T-1", email: "noor@example.com", subject: "Labels", status: "open", openedAt: START, updatedAt: START, messages: [{ from: "press", by: "noor@example.com", body: "How do I print <script>?", at: START }] }, null).catch(() => {});
  const { id } = await w.privacyDesk.save(admin, ask());
  const { html } = await w.privacyDesk.copy(admin, { id });
  for (const words of ["Noor Haddad", "2026-11-01", "Noor &amp; co", "At fairs", "&lt;b&gt;Met&lt;/b&gt; at the fair"]) assert.ok(html.includes(words), words);
  assert.ok(!/<script|<b>/.test(html));
  assert.ok((await w.privacyDesk.copy(admin, { id, french: true })).html.includes("La liste d’attente"));
  assert.ok((await w.privacyDesk.read(admin)).items[0].copiedAt);
});

test("the copy has the plan, the invites, the team, apps and earlier requests, and never why somebody is blocked", async () => {
  const w = await world();
  await w.registry.createShop("noors", { shopId: "noors", pressName: "Noor Press", ownerEmail: "noor@example.com", status: "live", createdAt: START });
  await w.subscriptions.set("noors", { shopId: "noors", accountId: "noor", plan: "grow", status: "active", billingEmail: "bills@example.com", card: { brand: "Visa", last4: "4242", expMonth: 4, expYear: 2029 } });
  await w.accountStores.invites.set("i1", { id: "i1", shopId: "noors", email: "noor@example.com", createdAt: START });
  await w.frontDoorStores.presses.set("p1", press({ design: { font: "Inter" } }));
  await w.platformState.set("blockedPeople", { items: [{ id: "b", what: "address", value: "noor@example.com", why: "Sold fakes", at: START }] });
  await w.privacyDesk.save(admin, ask({ what: "stop" }));
  const { id } = await w.privacyDesk.save(admin, ask());
  const { html } = await w.privacyDesk.copy(admin, { id });
  for (const words of ["Visa 4242, 4/2029", "bills@example.com", "Noor Press’s team", "Inter", "We don’t open a shop for this address", "Privacy requests you made"]) assert.ok(html.includes(words), words);
  assert.ok(!html.includes("Sold fakes"));
  assert.ok(!html.includes("couldn’t be read"));
});

test("a part that couldn’t be read says so in the copy, and stops a delete", async () => {
  const none = { email: "a@example.com", name: "", shops: null, plans: null, waitingList: null, setups: null, agreements: null, devices: null, apps: null, invites: null, requests: null, block: null, role: null, talks: null, reports: null, stories: null, recoveries: null, mail: null, notes: null };
  const html = copyPage({ person: none, madeOn: "2026-12-30", platform: "Colophon" });
  assert.equal(html.split("couldn’t be read").length - 1, 16);
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  w.stores.signups.list = async () => { throw new Error("down"); };
  await assert.rejects(w.privacyDesk.plan(admin, { id }), { status: 502 });
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" }), { status: 502 });
  assert.ok(await w.stores.accounts.get("noor"));
});

test("the answer carries the copy, once, and closes the request", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask());
  await assert.rejects(w.privacyDesk.close(admin, { id, words: "Hi", withCopy: true }), { status: 400 });
  const words = answerWords({ what: "copy" });
  await w.privacyDesk.close(admin, { id, words, withCopy: true });
  await w.privacyDesk.close(admin, { id, words, withCopy: true });
  const sent = () => w.email.list().filter((m) => m.kind === "privacy-answer");
  assert.equal(sent().length, 1);
  assert.ok(sent()[0].data.copy.includes("• Your name: Noor Haddad"));
  assert.ok(!JSON.stringify(await w.email.emailLog.listByAddress("noor@example.com")).includes("Noor Haddad"), "everything about them isn’t copied into the list of sent emails");
  const [row] = (await w.privacyDesk.read(admin)).items;
  assert.deepEqual([row.state, row.answer.told, row.answer.copy], ["done", true, true]);
  await assert.rejects(w.privacyDesk.copy(admin, { id }), { status: 409 });
  await w.privacyDesk.open(admin, { id });
  await w.privacyDesk.close(admin, { id, words, withCopy: true });
  assert.equal(sent().length, 2, "opened again and answered again is a new email");
});

test("an answer that had already left is kept as it was sent, not as it was typed the second time", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask({ what: "correct" }));
  const update = w.privacyStore.update;
  let calls = 0;
  w.privacyStore.update = async (...args) => { calls += 1; if (calls === 2) throw new Error("not saved"); return update(...args); };
  await assert.rejects(w.privacyDesk.close(admin, { id, words: "We changed your name, as you asked." }));
  w.privacyStore.update = update;
  w.email.sendPlatform = async () => ({ alreadySent: true });
  await w.privacyDesk.close(admin, { id, words: "Something else that never went." });
  assert.equal((await w.privacyStore.get(id)).answer.words, "We changed your name, as you asked.");
});

test("an evening in Toronto is still today", async () => {
  const w = await world({ start: "2026-12-31T03:30:00.000Z" });
  const late = { ...admin, auth_time: Math.floor(Date.parse("2026-12-31T03:30:00.000Z") / 1000) };
  assert.equal((await w.privacyDesk.read(late)).today, "2026-12-30");
  await assert.rejects(w.privacyDesk.save(late, ask({ askedOn: "2026-12-31" })), { status: 400 });
});

test("stopping their news reaches each shop of theirs and the waiting list, and the ready answer waits for it", async () => {
  const w = await world();
  await w.registry.createShop("noors", { shopId: "noors", pressName: "Noor Press", ownerEmail: "noor@example.com", status: "live", createdAt: START });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "stop" }));
  assert.equal(answerWords({ what: "stop" }), "");
  await assert.rejects(w.privacyDesk.close(admin, { id, words: "", tell: false }), { status: 409 });
  assert.deepEqual(await w.privacyDesk.stop(admin, { id }), { id, shops: 1, line: true });
  assert.ok((await w.registry.getShop("noors")).newsStoppedAt);
  assert.ok(Object.keys((await w.platformState.get("letterStops")).people)[0].startsWith("w-"));
  const [row] = (await w.privacyDesk.read(admin)).items;
  assert.match(answerWords({ what: "stop", stopped: row.stopped }), /won’t send you news/);
  await w.privacyDesk.close(admin, { id, words: "", tell: false });
});

test("an answer that can’t be sent leaves the request open", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask());
  const send = w.email.sendPlatform;
  w.email.sendPlatform = async () => { throw new Error("no mail"); };
  await assert.rejects(w.privacyDesk.close(admin, { id, words: answerWords({ what: "copy" }) }), { status: 502 });
  w.email.sendPlatform = send;
  assert.equal((await w.privacyDesk.read(admin)).items[0].state, "open");
});

test("deleting takes everything that has no reason to stay, says what stays, and is safe to press twice", async () => {
  const w = await world();
  await w.peopleDesk.note(admin, { email: "noor@example.com", words: "Met at the fair" });
  await w.frontDoorStores.presses.set("p1", press({ stagedImportPath: "imports/p1.csv" }));
  await w.frontDoorStores.presses.set("p2", press({ pressId: "p2", status: "opening", shopId: "never-made" }));
  await w.accountStores.invites.set("i1", { id: "i1", shopId: "elsewhere", email: "noor@example.com", createdAt: START });
  await w.email.sendPlatform({ kind: "account-deleted", to: "noor@example.com", data: { shops: [] }, idempotencyKey: "told" });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  const plan = await w.privacyDesk.plan(admin, { id });
  assert.deepEqual(plan.goes.slice(0, 5), ["Their account and sign-ins", "Their place on the waiting list", "The shop they started and didn’t open", "1 invite to a team", "1 private note"]);
  assert.ok(plan.stays.join() === "answers" && !plan.blockers.length);
  assert.equal(answerWords({ what: "delete", erased: null }), "");
  await assert.rejects(w.privacyDesk.close(admin, { id, words: "", tell: false }), { status: 409 });
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "other@example.com" }), { status: 400 });
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.equal(await w.stores.accounts.get("noor"), null);
  assert.deepEqual(await w.frontDoorStores.presses.list(), []);
  assert.deepEqual(await w.accountStores.invites.listByEmail("noor@example.com"), []);
  const [row] = (await w.privacyDesk.read(admin)).items;
  assert.deepEqual([row.erased.finished, row.erased.account, row.erased.line, row.erased.setups, row.erased.invites, "uids" in row.erased], [true, true, true, true, true, false]);
  assert.deepEqual((await w.privacyDesk.plan(admin, { id })).goes, [], "the email that says it is done isn’t something left to delete");
  await assert.rejects(w.privacyDesk.save(admin, ask({ id, what: "delete", email: "someone@example.com" })), { status: 409 });
  await w.privacyDesk.close(admin, { id, words: answerWords({ what: "delete", erased: row.erased }) });
});

test("somebody who only signed up, with no account of their own, is deleted too", async () => {
  const w = await world({ waitlisted: [] });
  await w.stores.accounts.remove("noor");
  await w.stores.signups.set("noors", { shopId: "noors", accountId: "u-noor", ownerEmail: "Noor@example.com", ownerName: "Noor", pressName: "Noor Press", status: "in-line", createdAt: START });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  assert.deepEqual((await w.privacyDesk.plan(admin, { id })).goes, ["Their account and sign-ins", "The shop they started and didn’t open"]);
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.equal(await w.stores.signups.get("noors"), null);
});

test("a place on a shop's team with no account behind it goes too", async () => {
  const w = await world({ waitlisted: [] });
  await w.stores.accounts.remove("noor");
  await w.registry.createShop("moth", { shopId: "moth", pressName: "Moth Press", ownerEmail: "ana@example.com", status: "live", createdAt: START });
  await w.accountStores.memberships.set("moth", "noor@example.com", { shopId: "moth", email: "noor@example.com", role: "staff" });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  assert.deepEqual((await w.privacyDesk.plan(admin, { id })).goes, ["Their place at Moth Press"]);
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.deepEqual(await w.accountStores.memberships.listByEmail("noor@example.com"), []);
  assert.equal(w.doc("moth", "members/noor@example.com"), null);
});

test("a sign-in that now belongs to another address is left alone", async () => {
  const w = await world();
  await w.stores.accounts.set("other", { accountId: "other", email: "other@example.com", shops: {} });
  await w.stores.signups.set("old", { shopId: "old", accountId: "other", ownerEmail: "noor@example.com", pressName: "Old", createdAt: START });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.ok(await w.stores.accounts.get("other"));
  assert.equal(await w.stores.signups.get("old"), null);
});

test("one that stopped partway says so and is finished by pressing again", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  const remove = w.stores.accounts.remove;
  w.stores.accounts.remove = async () => { throw new Error("down"); };
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" }), { status: 502 });
  let [row] = (await w.privacyDesk.read(admin)).items;
  assert.deepEqual([row.erased.finished, row.erased.line], [false, true]);
  assert.equal(answerWords({ what: "delete", erased: row.erased }), "");
  w.stores.accounts.remove = remove;
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  [row] = (await w.privacyDesk.read(admin)).items;
  assert.equal(row.erased.finished, true);
  assert.equal(await w.stores.accounts.get("noor"), null);
});

test("finishing a stopped delete looks at whose sign-in it is again", async () => {
  const w = await world();
  w.authUsers.live.add("noor"); w.authUsers.emails.set("noor", "noor@example.com");
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  const remove = w.stores.accounts.remove;
  w.stores.accounts.remove = async () => { throw new Error("down"); };
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" }), { status: 502 });
  w.stores.accounts.remove = remove;
  await w.stores.accounts.set("noor", { accountId: "noor", email: "somebody@example.com", shops: {} });
  w.authUsers.emails.set("noor", "somebody@example.com");
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.ok(await w.stores.accounts.get("noor"));
  assert.deepEqual([...w.authUsers.live], ["noor"]);
});

test("an owner isn’t deleted while a shop is in their name, nor is somebody who helps here or who didn’t ask", async () => {
  const w = await world();
  await w.registry.createShop("noors", { shopId: "noors", pressName: "Noor Press", ownerEmail: "noor@example.com", status: "live", createdAt: START });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  const why = async () => (await w.privacyDesk.plan(admin, { id })).blockers.map((b) => b.words).join(" ");
  assert.match(await why(), /^They’re the only owner of Noor Press\. They make somebody else an owner, or the shop closes, first\.$/);
  await w.accountStores.memberships.set("noors", "ben@example.com", { shopId: "noors", email: "ben@example.com", role: "owner" });
  assert.match(await why(), /^Noor Press is in their name\. Its other owner asks for it/);
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" }), { status: 409 });
  assert.ok(await w.stores.accounts.get("noor"));
  // As closing really leaves it: the shop's row stays "live" until it is deleted for good (services/billing/closing.js).
  await w.registry.updateShop("noors", { closing: { stage: "closed", closedAt: START, deleteAfter: "2027-03-30T00:00:00.000Z" } });
  assert.match(await why(), /^Noor Press has closed, and they can download what it holds until 2027-03-30\./);
  await w.registry.updateShop("noors", { status: "deleted" });
  await w.stores.signups.set("noors", { shopId: "noors", accountId: "noor", ownerEmail: "noor@example.com", ownerName: "Noor", country: "CA", status: "ready", termsVersion: "2026-11-01", termsAcceptedAt: START, termsAgreedBy: "sign-up" });
  await w.platformState.set("controlTeam", { people: [{ email: "Noor@example.com" }] });
  assert.match(await why(), /^They help run the control room\./);
  await w.platformState.set("controlTeam", { people: [] });
  await w.accountStores.memberships.set("noors", "noor@example.com", { shopId: "noors", email: "noor@example.com", role: "owner" });
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.deepEqual(await w.accountStores.memberships.listByEmail("noor@example.com"), []);
  const kept = await w.stores.signups.get("noors");
  assert.deepEqual([kept.termsAcceptedBy, kept.ownerEmail, kept.ownerName, "country" in kept], ["noor@example.com", "", "", false], "the proof stays, and nothing else about them");
  const letter = answerWords({ what: "delete", erased: (await w.privacyStore.get(id)).erased });
  for (const words of ["bills", "the proof that you agreed", "the record of your shop that closed", "for two years"]) assert.ok(letter.includes(words), words);
  assert.ok(!letter.includes("what you wrote"));
  const mine = await w.privacyDesk.save(admin, ask({ what: "delete", email: "admin@example.com" }));
  await assert.rejects(w.privacyDesk.erase(admin, { id: mine.id, confirmEmail: "admin@example.com" }), { status: 409 });
  const copy = await w.privacyDesk.save(admin, ask());
  await assert.rejects(w.privacyDesk.erase(admin, { id: copy.id, confirmEmail: "noor@example.com" }), { status: 409 });
});

test("the sign-in deleted is the one at their address, never one an old record names", async () => {
  const w = await world({ waitlisted: [] });
  await w.stores.accounts.remove("noor");
  // Taken off every team long ago: only Google still knows the sign-in.
  w.authUsers.live.add("u-noor"); w.authUsers.emails.set("u-noor", "noor@example.com");
  w.authUsers.live.add("u-old"); w.authUsers.emails.set("u-old", "old@example.com");
  await w.registry.createShop("moth", { shopId: "moth", pressName: "Moth Press", ownerEmail: "ana@example.com", status: "live", createdAt: START });
  await w.accountStores.memberships.set("moth", "noor@example.com", { shopId: "moth", email: "noor@example.com", role: "staff", accountId: "u-old", termsAgreedAt: START, termsVersion: "2026-11-01" });
  const about = await w.everything("noor@example.com");
  assert.deepEqual(about.agreements.map((one) => one.version), ["2026-11-01"]);
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  assert.deepEqual((await w.privacyDesk.plan(admin, { id })).goes, ["Their account and sign-ins", "Their place at Moth Press"]);
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.deepEqual([...w.authUsers.live], ["u-old"]);
});

test("an app in the store stops a delete; one that isn’t only loses their name", async () => {
  const w = await world();
  const app = { appId: "a1", name: "Labels", makerEmail: "noor@example.com", makerName: "Noor", makerAccountId: "noor", status: "listed", onStore: true };
  await w.appStore.put("a1", app);
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  assert.match((await w.privacyDesk.plan(admin, { id })).blockers[0].words, /^They made an app in the app store/);
  await w.appStore.put("a1", { ...app, status: "unlisted", onStore: false });
  assert.ok((await w.privacyDesk.plan(admin, { id })).goes.includes("Their name on the apps they made"));
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  const left = await w.appStore.get("a1");
  assert.deepEqual([left.makerEmail, left.makerName, left.name], ["", "", "Labels"]);
});

test("two years after the answer, who asked is forgotten and what was asked stays", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask({ note: "Everything please" }));
  await w.privacyDesk.close(admin, { id, words: answerWords({ what: "copy" }) });
  await w.privacyDesk.forget();
  assert.equal((await w.privacyStore.get(id)).email, "noor@example.com");
  w.clock.days(735);
  await w.privacyDesk.forget();
  assert.deepEqual(await w.email.emailLog.listByAddress("noor@example.com"), [], "the email that told them goes too");
  const row = await w.privacyStore.get(id);
  assert.deepEqual([row.email, row.name, row.note, row.what, row.askedOn], ["", "", "", "copy", "2026-12-20"]);
});

test("the days left are said plainly", () => {
  assert.deepEqual([leftWords(-1), leftWords(0), leftWords(1), leftWords(20)], [["bad", "Late by 1 day"], ["bad", "Due today"], ["warn", "1 day left"], ["none", "20 days left"]]);
});

test("what somebody said about their shop leaves Colophon’s website when they go, or when the shop isn’t theirs any more", async () => {
  const w = await world();
  await w.registry.createShop("noors", { shopId: "noors", pressName: "Kiln & Co", ownerEmail: "noor@example.com", status: "live", plan: "both", createdAt: START });
  await w.registry.saveProfile("noors", { siteUrl: "https://kiln.example" });
  const post = (path, body) => w.ask(admin, "POST", `/api/control/${path}`, body);
  await post("stories/ask", { shopId: "noors" });
  const { key } = await w.marketingStores.stories.get("noors");
  await w.marketing.answerStory({ s: "noors", k: key }, new URLSearchParams({ answer: "yes", words: "I sold my first bowl.", person: "Noor", place: "Hamilton" }));
  await post("stories/site", { shopId: "noors", on: true });
  const shown = async () => (await w.marketing.onWebsite()).stories.map((s) => s.person);
  assert.deepEqual(await shown(), ["Noor"]);
  const copy = await w.privacyDesk.save(admin, ask());
  assert.ok((await w.privacyDesk.copy(admin, { id: copy.id })).html.includes("Hamilton"), "it is in the copy of what is held");
  await w.registry.updateShop("noors", { ownerEmail: "ben@example.com" });
  assert.deepEqual(await shown(), [], "Ben never said it");
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  assert.ok((await w.privacyDesk.plan(admin, { id })).goes.includes("What they said about their shop, on your website"));
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.equal(await w.marketingStores.stories.get("noors"), null);
});
