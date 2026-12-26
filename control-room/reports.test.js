// Reports about a shop (reports.js): the public form, who may read them, asking, deciding and telling both sides.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createReports, hostOf, shopMeant } from "./reports.js";
import { fakeLetters } from "./lettersFakes.js";

const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: Math.floor(Date.parse("2026-12-26T12:00:00Z") / 1000), firebase: { sign_in_provider: "google.com" } };
const SHOPS = [
  { shopId: "kestrel", pressName: "Kestrel Books", website: "https://kestrel.example", status: "live", domains: [{ name: "www.kestrelbooks.example" }] },
  { shopId: "moth", pressName: "Moth", website: "https://moth.example", status: "live" }, { shopId: "moth-2", pressName: "Moth", website: "https://moth2.example", status: "live" },
];
const good = { kind: "copied", shop: "https://www.kestrel.example/books/1", words: "That cover is my linocut.", email: "Noor@Example.com", name: "Noor", lang: "en" };

function world({ email = null } = {}) {
  const w = { ms: Date.parse("2026-12-26T12:00:00Z"), mail: [], acts: [], store: fakeLetters() };
  let n = 0;
  w.desk = createReports({
    admins: ["admin@example.com"], registry: { listShops: async () => SHOPS, getShop: async (id) => SHOPS.find((s) => s.shopId === id) ?? null }, store: w.store,
    email: { sendPlatform: async (m) => { if (email) throw email; w.mail.push(m); } }, activity: { record: async (e) => w.acts.push(e.what) }, log: () => {}, now: () => new Date(w.ms), newId: () => `r${(n += 1)}`,
  });
  return w;
}

test("the shop is found by any of its addresses, or by a name only one shop has", () => {
  assert.equal(hostOf("HTTPS://www.Kestrel.example/a?b"), "kestrel.example");
  assert.equal(hostOf("kestrel books"), "");
  assert.equal(shopMeant("kestrelbooks.example/about", SHOPS), "kestrel");
  assert.equal(shopMeant("kestrel books", SHOPS), "kestrel");
  assert.equal(shopMeant("Moth", SHOPS), null);
  assert.equal(shopMeant("other.example", SHOPS), null);
});

test("a report is kept, thanked once, and never kept twice or from a machine", async () => {
  const w = world();
  assert.deepEqual(await w.desk.send(good), { sent: true });
  await w.desk.send(good);
  await w.desk.send({ ...good, words: "Buy my pills today, all of you.", website: "x" });
  const rows = await w.store.list();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].shopId, "kestrel");
  assert.equal(rows[0].email, "noor@example.com");
  assert.deepEqual(w.mail.map((m) => [m.kind, m.to]), [["report-received", "noor@example.com"]]);
  assert.deepEqual(w.mail[0].data, {}, "what a stranger typed is never emailed on");
});

test("what is missing is said for each box, and a flood from one address stops", async () => {
  const w = world();
  await assert.rejects(() => w.desk.send({ kind: "nope", email: "x" }), (e) => e.status === 400 && ["kind", "shop", "words", "email"].every((f) => e.problems[f]));
  for (let i = 0; i < 5; i += 1) await w.desk.send({ ...good, words: `${good.words} ${i}` });
  await assert.rejects(() => w.desk.send({ ...good, words: `${good.words} again` }), (e) => e.status === 429);
});

test("a report is kept when its thank-you can't go out", async () => {
  const w = world({ email: new Error("mail is down") });
  assert.deepEqual(await w.desk.send(good), { sent: true });
  assert.equal((await w.store.list()).length, 1);
});

test("asked, decided and told; opened again; and only the platform's own people", async () => {
  const w = world();
  await w.desk.send(good);
  for (const call of ["read", "asked", "setShop", "close", "open"]) await assert.rejects(() => w.desk[call]({ uid: "x", email: "someone@example.com", email_verified: true }, { id: "r1" }), (e) => [401, 403].includes(e.status), call);
  assert.equal((await w.desk.waiting()).length, 1);
  await w.desk.asked(admin, { id: "r1" });
  assert.equal((await w.desk.waiting()).length, 0);
  await assert.rejects(() => w.desk.close(admin, { id: "r1", decision: "maybe", words: "It is all fine now." }), (e) => e.status === 400);
  await assert.rejects(() => w.desk.close(admin, { id: "r1", decision: "fixed", words: "" }), (e) => e.status === 400);
  assert.deepEqual(await w.desk.close(admin, { id: "r1", decision: "fixed", words: "The shop took the cover down." }), { id: "r1", state: "closed", told: true });
  assert.deepEqual([w.mail.at(-1).kind, w.mail.at(-1).data.words], ["report-decided", "The shop took the cover down."]);
  const told = w.mail.length;
  await w.desk.close(admin, { id: "r1", decision: "fixed", words: "The shop took the cover down." });
  assert.equal(w.mail.length, told, "a second press tells nobody twice");
  await w.desk.open(admin, { id: "r1" });
  await w.desk.close(admin, { id: "r1", decision: "nothing", tell: false });
  assert.equal(w.mail.length, told);
  assert.deepEqual(w.acts, ["report-asked", "report-closed", "report-opened", "report-closed"]);
});

test("a decision that can't be emailed leaves the report open", async () => {
  const w = world({ email: new Error("mail is down") });
  await w.desk.send(good);
  await assert.rejects(() => w.desk.close(admin, { id: "r1", decision: "fixed", words: "It is all fine now." }));
  assert.equal((await w.desk.read(admin)).items[0].state, "new");
});

test("how often a shop was reported before leaves out the ones where nothing was wrong", async () => {
  const w = world();
  for (const [i, decision] of ["fixed", "nothing"].entries()) {
    await w.desk.send({ ...good, words: `${good.words} ${i}` });
    await w.desk.close(admin, { id: `r${i + 1}`, decision, tell: false });
    w.ms += 1000;
  }
  await w.desk.send({ ...good, shop: "a shop I forget" });
  const read = await w.desk.read(admin);
  assert.equal(read.items[0].shopId, null);
  assert.equal(read.shops.length, 3);
  await w.desk.setShop(admin, { id: "r3", shopId: "kestrel" });
  assert.equal((await w.desk.read(admin)).items[0].before, 1);
});

test("who reported is forgotten a year after it was closed; an open one is kept", async () => {
  const w = world();
  await w.desk.send(good);
  await w.desk.send({ ...good, words: "And that one is mine as well." });
  await w.desk.close(admin, { id: "r1", decision: "fixed", tell: false });
  w.ms += 366 * 86_400_000;
  await w.desk.forget();
  const [first, second] = await w.store.list();
  assert.deepEqual([first.email, first.name, first.decision], ["", "", "fixed"]);
  assert.equal(second.email, "noor@example.com");
});
