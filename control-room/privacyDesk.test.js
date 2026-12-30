// Privacy requests (privacyDesk.js): the 30 days, the copy of what is held, deleting somebody who asked, and the answer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { platformWorld } from "../walkthrough/world.js";
import { answerWords, leftWords } from "./ui/privacyPage.js";
import { copyPage, dueAfter } from "./privacyDesk.js";

const START = "2026-12-30T12:00:00.000Z";
const claims = (email, uid = email) => ({ uid, email, email_verified: true, auth_time: Math.floor(Date.parse(START) / 1000), firebase: { sign_in_provider: "google.com" } });
const admin = claims("admin@example.com");
const ask = (more = {}) => ({ email: "Noor@Example.com", name: "Noor", what: "copy", how: "email", askedOn: "2026-12-20", note: "", ...more });

async function world(more = {}) {
  const w = platformWorld({ start: START, waitlisted: [{ email: "noor@example.com", name: "Noor", press: "Noor & co", today: "At fairs", firstSignedUpAt: "2026-10-01T00:00:00.000Z", lastSignedUpAt: "2026-10-01T00:00:00.000Z" }], ...more });
  await w.stores.accounts.set("noor", { accountId: "noor", email: "noor@example.com", name: "Noor Haddad", createdAt: "2026-11-01T00:00:00.000Z", shops: {} });
  return w;
}
const mailTo = async (w, address) => (await w.email.emailLog.listByAddress(address)).filter((m) => m.kind === "privacy-answer");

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

test("a part that couldn’t be read says so, instead of looking empty", () => {
  const html = copyPage({ person: { email: "a@example.com", name: "", shops: [], waitingList: null, setups: null, agreements: null, devices: null, talks: null, reports: null, recoveries: null, mail: null, notes: null }, madeOn: "2026-12-30", platform: "Colophon" });
  assert.equal(html.split("couldn’t be read").length - 1, 9);
});

test("the answer carries the copy, once, and closes the request", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask());
  await assert.rejects(w.privacyDesk.close(admin, { id, words: "Hi", withCopy: true }), { status: 400 });
  const words = answerWords({ what: "copy" });
  await w.privacyDesk.close(admin, { id, words, withCopy: true });
  await w.privacyDesk.close(admin, { id, words, withCopy: true });
  const mail = await mailTo(w, "noor@example.com");
  assert.equal(mail.length, 1);
  assert.match(mail[0].text, /It’s all below[\s\S]*Your name: Noor Haddad/);
  const [row] = (await w.privacyDesk.read(admin)).items;
  assert.deepEqual([row.state, row.answer.told, row.answer.copy], ["done", true, true]);
  await assert.rejects(w.privacyDesk.copy(admin, { id }), { status: 409 });
  await w.privacyDesk.open(admin, { id });
  await w.privacyDesk.close(admin, { id, words, withCopy: true });
  assert.equal((await mailTo(w, "noor@example.com")).length, 2, "opened again and answered again is a new email");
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

test("deleting takes the account, the place in line, a half-made shop and the notes, and is safe to press twice", async () => {
  const w = await world();
  await w.peopleDesk.note(admin, { email: "noor@example.com", words: "Met at the fair" });
  await w.frontDoorStores.presses.set("p1", { pressId: "p1", ownerUid: "noor", ownerEmail: "noor@example.com", status: "setup", pressName: "Noor", stagedImportPath: "imports/p1.csv", lastSeenAt: START });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  const plan = await w.privacyDesk.plan(admin, { id });
  assert.deepEqual([plan.hasAccount, plan.onList, plan.setups, plan.notes, plan.blockers.length], [true, true, 1, 1, 0]);
  assert.ok(!("account" in plan));
  await assert.rejects(w.privacyDesk.close(admin, { id, words: "", tell: false }), { status: 409 });
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "other@example.com" }), { status: 400 });
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  await w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" });
  assert.equal(await w.stores.accounts.get("noor"), null);
  assert.deepEqual(await w.frontDoorStores.presses.list(), []);
  const after = await w.peopleDesk.everything("noor@example.com");
  assert.deepEqual([after.hasAccount, after.waitingList, after.notes.length, after.setups.length], [false, false, 0, 0]);
  const [row] = (await w.privacyDesk.read(admin)).items;
  assert.deepEqual([row.erased.account, row.erased.line, row.erased.setups], [true, true, 1]);
  await w.privacyDesk.close(admin, { id, words: answerWords({ what: "delete", erased: row.erased }) });
});

test("the only owner of an open shop isn’t deleted, and nor is whoever runs the control room or somebody who didn’t ask", async () => {
  const w = await world();
  await w.registry.createShop("noors", { shopId: "noors", pressName: "Noor Press", ownerEmail: "noor@example.com", status: "live", createdAt: START });
  const { id } = await w.privacyDesk.save(admin, ask({ what: "delete" }));
  assert.deepEqual((await w.privacyDesk.plan(admin, { id })).blockers.map((b) => b.pressName), ["Noor Press"]);
  await assert.rejects(w.privacyDesk.erase(admin, { id, confirmEmail: "noor@example.com" }), { status: 409 });
  assert.ok(await w.stores.accounts.get("noor"));
  const mine = await w.privacyDesk.save(admin, ask({ what: "delete", email: "admin@example.com" }));
  await assert.rejects(w.privacyDesk.erase(admin, { id: mine.id, confirmEmail: "admin@example.com" }), { status: 409 });
  const copy = await w.privacyDesk.save(admin, ask());
  await assert.rejects(w.privacyDesk.erase(admin, { id: copy.id, confirmEmail: "noor@example.com" }), { status: 409 });
});

test("two years after the answer, who asked is forgotten and what was asked stays", async () => {
  const w = await world();
  const { id } = await w.privacyDesk.save(admin, ask({ note: "Everything please" }));
  await w.privacyDesk.close(admin, { id, words: "", tell: false });
  await w.privacyDesk.forget();
  assert.equal((await w.privacyStore.get(id)).email, "noor@example.com");
  w.clock.days(735);
  await w.privacyDesk.forget();
  const row = await w.privacyStore.get(id);
  assert.deepEqual([row.email, row.name, row.note, row.what, row.askedOn], ["", "", "", "copy", "2026-12-20"]);
});

test("the days left are said plainly", () => {
  assert.deepEqual([leftWords(-1), leftWords(0), leftWords(1), leftWords(20)], [["bad", "Late by 1 day"], ["bad", "Due today"], ["warn", "1 day left"], ["none", "20 days left"]]);
});
