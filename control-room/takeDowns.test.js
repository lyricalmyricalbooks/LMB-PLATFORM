// Taking one product off a shop's website (takeDowns.js): the shop's own list, the product, the letter and the way back,
// safe to press twice, and nothing else in the shop touched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TAKEN_DOWN_DOC, createTakeDowns, productSlug, takeDownId, takeDownRoutes } from "./takeDowns.js";
import { REASONS, backWords, downWords, standsAt } from "./ui/takeDownsPage.js";
import { TAKE_DOWN_REASONS } from "./takeDowns.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeLetters } from "./lettersFakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const OTHER = { ...ADMIN, uid: "x", email: "owner@example.com" };

async function world() {
  const w = { taken: [], ms: NOW, sent: [], acts: [], registry: fakeRegistry(), shopData: fakeShopData(), store: fakeLetters(), auditLog: fakeAuditLog(), tickets: new Map(), mailDown: false };
  await w.registry.createShop("moth", { shopId: "moth", status: "live", pressName: "Moth", ownerEmail: "ana@example.com", website: { starter: "a", style: "b" }, shared: true, freeAddress: "moth.shops.example", domains: [{ name: "moth.example", state: "live" }], mainDomain: "moth.example", bannedScan: { at: "x", read: 2, cleared: [], flags: [{ key: "k1", productId: "knife", title: "Knife", found: [{ group: "Weapons", words: ["switchblade"] }] }] } });
  await w.registry.createShop("lune", { shopId: "lune", status: "live", pressName: "Lune", ownerEmail: "luc@example.com", language: "fr", website: { starter: "a" }, shared: true, freeAddress: "lune.shops.example" });
  await w.registry.createShop("testy", { shopId: "testy", status: "live", pressName: "Testy", testShop: true });
  await w.shopData.set("moth", "books/knife", { title: "Switchblade", slug: "red-knife", status: "published", retailPrice: 40, description: "<p>Sharp.</p>" });
  await w.shopData.set("moth", "books/mug", { title: "Red mug", slug: "red-mug", status: "published" });
  await w.shopData.set("moth", "books/old", { title: "Old print" });
  await w.shopData.set("testy", "books/one", { title: "One", status: "published" });
  w.desk = createTakeDowns({
    admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), registry: w.registry, shopData: w.shopData, auditLog: w.auditLog, store: w.store, activity: { record: async (a) => void w.acts.push(a.what) }, now: () => new Date(w.ms),
    tickets: { get: async (id) => w.tickets.get(id) ?? null },
    takeBackEmail: async (id) => void w.taken.push(id),
    inbox: { write: async (claims, note) => { const id = `t-${note.requestId}`; if (!w.tickets.has(id)) { w.sent.push(note); w.tickets.set(id, { id, status: "answered", messages: [{ from: "support", body: note.body }] }); } if (w.mailDown) throw Object.assign(new Error("Email isn't set up yet."), { ticketId: id }); return { ticket: w.tickets.get(id) }; } },
  });
  w.book = (id, shopId = "moth") => w.shopData.get(shopId, `books/${id}`);
  w.list = async (shopId = "moth") => (await w.shopData.get(shopId, TAKEN_DOWN_DOC))?.items ?? {};
  return w;
}
const down = (extra = {}) => ({ shopId: "moth", productId: "knife", reason: "banned", why: "Switchblades can't be sold on Colophon.", tell: true, subject: "We took it down", body: "We took “Switchblade” off your website. Answer to ask us to look again.", ...extra });

test("only the owner of the platform can do any of it", async () => {
  const { desk } = await world();
  const routes = takeDownRoutes(desk);
  for (const route of Object.values(routes)) await assert.rejects(async () => route(OTHER, { body: down() }), { status: 403 });
});

test("a product comes off sale, the shop's own list says why, the owner hears once, and nothing else changes", async () => {
  const w = await world();
  const mug = await w.book("mug");
  assert.deepEqual(await w.desk.down(ADMIN, down()), { id: takeDownId("moth", "knife"), state: "down", told: true, waits: false, problem: null });
  assert.deepEqual(await w.book("knife"), { title: "Switchblade", slug: "red-knife", status: "archived", retailPrice: 40, description: "<p>Sharp.</p>" });
  assert.deepEqual(await w.book("mug"), mug);
  assert.deepEqual(await w.list(), { knife: { at: "2026-12-30T12:00:00.000Z", why: "Switchblades can't be sold on Colophon." } });
  assert.deepEqual((await w.registry.getShop("moth")).bannedScan.flags, []);
  // Pressed twice: one decision, one letter.
  w.ms += 5000;
  await w.desk.down(ADMIN, down({ why: "Another reason, typed later." }));
  assert.equal(w.sent.length, 1);
  assert.deepEqual(w.acts, ["product-taken-down"]);
  assert.equal((await w.list()).knife.why, "Switchblades can't be sold on Colophon.");
  const { items, look } = await w.desk.read(ADMIN);
  assert.deepEqual([items.length, items[0].onSale, items[0].answered, look.length], [1, false, false, 0]);
});

test("putting it back returns it as it was, unless the owner has changed or deleted it since", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  const back = await w.desk.back(ADMIN, { id, tell: false });
  assert.deepEqual([back.onSale, (await w.book("knife")).status, await w.list()], [true, "published", {}]);
  assert.equal((await w.desk.back(ADMIN, { id, tell: false })).onSale, true);
  // Down again: a new decision and a new letter.
  w.ms += 60_000;
  await w.desk.down(ADMIN, down({ why: "It came back as a switchblade." }));
  assert.equal(w.sent.length, 2);
  await w.shopData.set("moth", "books/knife", { title: "Letter opener", status: "draft" });
  assert.equal((await w.desk.back(ADMIN, { id, tell: true, subject: "It can go back", body: "We looked again and it can be sold." })).onSale, false);
  assert.equal((await w.book("knife")).status, "draft");
  assert.equal(w.sent.length, 3);
});

test("an old product with no status was on sale, a draft stays a draft, and both are held", async () => {
  const w = await world();
  await w.desk.down(ADMIN, down({ productId: "old" }));
  assert.equal((await w.book("old")).status, "archived");
  await w.desk.back(ADMIN, { id: takeDownId("moth", "old") });
  assert.equal((await w.book("old")).status, "published");
  await w.shopData.set("moth", "books/later", { title: "Later", status: "draft" });
  await w.desk.down(ADMIN, down({ productId: "later" }));
  assert.equal((await w.book("later")).status, "draft");
  assert.deepEqual(Object.keys(await w.list()), ["later"]);
  assert.equal((await w.desk.back(ADMIN, { id: takeDownId("moth", "later") })).onSale, false);
  assert.equal((await w.book("later")).status, "draft");
});

test("a step that failed is finished by pressing again, and the letter that couldn't go still leaves the product down", async () => {
  const w = await world();
  const real = w.shopData.changeField;
  w.shopData.changeField = async () => { throw new Error("busy"); };
  await assert.rejects(w.desk.down(ADMIN, down()));
  assert.equal((await w.book("knife")).status, "published");
  w.shopData.changeField = real;
  w.mailDown = true;
  const first = await w.desk.down(ADMIN, down());
  assert.deepEqual([first.told, first.waits, (await w.book("knife")).status], [false, true, "archived"]);
  assert.deepEqual(w.acts, ["product-taken-down"]);
  assert.deepEqual((await w.registry.getShop("moth")).bannedScan.flags, []);
  // The conversation is linked although its email waits, so an answer shows, and putting the product back takes the letter back.
  const [ticket] = [...w.tickets.values()];
  ticket.messages.push({ from: "press", body: "Why?" });
  assert.equal((await w.desk.read(ADMIN)).items[0].answered, true);
  await w.desk.back(ADMIN, { id: first.id });
  assert.deepEqual(w.taken, [ticket.id]);
  assert.equal(w.sent.length, 1);
});

test("a product that found its way back is said on Today, and an answer from the owner shows on the list", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  await w.desk.check();
  assert.deepEqual(await w.desk.waiting(), []);
  await w.shopData.set("moth", "books/knife", { title: "Switchblade", status: "published" });
  await w.desk.check();
  assert.deepEqual((await w.desk.waiting()).map((n) => [n.title, n.name]), [["Switchblade", "Moth"]]);
  [...w.tickets.values()][0].messages.push({ from: "press", body: "It's a letter opener." });
  const [item] = (await w.desk.read(ADMIN)).items;
  assert.deepEqual([item.onSale, item.answered, standsAt(item)[1]], [true, true, "On sale again"]);
  await w.desk.again(ADMIN, { id });
  assert.equal((await w.book("knife")).status, "archived");
  assert.deepEqual(await w.desk.waiting(), []);
  assert.equal(standsAt((await w.desk.read(ADMIN)).items[0])[1], "They wrote back");
  await w.desk.back(ADMIN, { id });
  await assert.rejects(w.desk.again(ADMIN, { id }), { status: 409 });
});

test("in a shop with more products than are looked through, a page's address still finds its product, and a name says it didn't look at all", async () => {
  const w = await world();
  const many = Array.from({ length: 2000 }, (_, n) => ({ id: `p${n}`, data: { title: `Print ${n}`, slug: `print-${n}` } }));
  const real = w.shopData.find;
  w.shopData.find = async (shopId, path, query) => (query.where ? [{ id: "last", data: { title: "Last one", slug: "last-one" } }].filter((one) => query.where[0][2] === one.data.slug) : path === "books" ? [...many] : real(shopId, path, query));
  assert.deepEqual((await w.desk.find(ADMIN, { q: "https://www.moth.example/books/last-one" })).products.map((p) => p.productId), ["last"]);
  const none = await w.desk.find(ADMIN, { q: "last", shopId: "moth" });
  assert.deepEqual([none.products.length, none.read], [0, 2000]);
});

test("the product is found by its page's address, by its name inside a shop, or not at all", async () => {
  const w = await world();
  const by = async (body) => w.desk.find(ADMIN, body);
  assert.deepEqual((await by({ q: "https://www.moth.example/books/red-knife?x=1" })).products.map((p) => [p.productId, p.onSale, p.address, p.words]), [["knife", true, "https://moth.example/books/red-knife", "Sharp."]]);
  assert.deepEqual((await by({ q: "red", shopId: "moth" })).products.map((p) => p.productId), ["mug"]);
  assert.equal((await by({ q: "", shopId: "moth" })).products.length, 3);
  assert.equal((await by({ q: "https://moth.shops.example/books/red-knife" })).products[0].productId, "knife");
  // Saved without an address of its own: the storefront makes one from its title.
  assert.deepEqual((await by({ q: "moth.example/books/old-print" })).products.map((p) => [p.productId, p.address]), [["old", "https://moth.example/books/old-print"]]);
  // A pasted address says which shop by itself; the same words in the one picked before are never offered.
  assert.equal((await by({ q: "https://moth.example/books/red-knife", shopId: "testy" })).shop.shopId, "moth");
  assert.equal((await by({ q: "https://elsewhere.example/books/one", shopId: "testy" })).shop, null);
  const lost = await by({ q: "https://elsewhere.example/books/x" });
  assert.deepEqual([lost.shop, lost.products, lost.shops.map((s) => s.name)], [null, [], ["Lune", "Moth", "Testy"]]);
  assert.equal(productSlug("moth.example/fr/books/caf%C3%A9-noir#top"), "café-noir");
  assert.equal(productSlug("https://moth.example/"), "");
  assert.equal(productSlug("https://moth.example/books/%E0%A4%A"), "%E0%A4%A");
});

test("what is missing is asked for in plain words, and a test shop is never written to", async () => {
  const w = await world();
  await assert.rejects(w.desk.down(ADMIN, down({ reason: "constructor" })), { status: 400 });
  await assert.rejects(w.desk.down(ADMIN, down({ why: "no" })), { status: 400 });
  await assert.rejects(w.desk.down(ADMIN, down({ body: "short" })), { status: 400 });
  await assert.rejects(w.desk.down(ADMIN, down({ productId: "a/b" })), { status: 400 });
  await assert.rejects(w.desk.down(ADMIN, down({ productId: "nothing" })), { status: 404 });
  await assert.rejects(w.desk.down(ADMIN, down({ shopId: "nope" })), { status: 404 });
  assert.equal((await w.book("knife")).status, "published");
  await assert.rejects(w.desk.down(ADMIN, down({ shopId: "testy", productId: "one" })), { status: 409 });
  assert.equal((await w.desk.down(ADMIN, down({ shopId: "testy", productId: "one", tell: false }))).state, "down");
  assert.equal((await w.book("one", "testy")).status, "archived");
  assert.equal(w.sent.length, 0);
});

test("the letters say what, why and how to ask again, in both languages, and never who told us", () => {
  assert.deepEqual(Object.keys(REASONS), [...TAKE_DOWN_REASONS]);
  for (const french of [false, true]) {
    const made = downWords({ title: "Knife", shop: "Moth", why: "It can’t be sold.", owner: "Ana", me: "Sam", french });
    assert.match(made.body, french ? /Bonjour Ana,[\s\S]*Pourquoi : It can’t be sold\.[\s\S]*répondez à ce message[\s\S]*Sam$/ : /^Hi Ana,[\s\S]*Why: It can’t be sold\.[\s\S]*answer this message[\s\S]*Sam$/);
    assert.match(backWords({ title: "Knife", shop: "Moth", me: "Sam", french }).subject, /Knife/);
  }
});

test("putting back that stopped halfway is finished by pressing again", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  const real = w.shopData.changeField;
  w.shopData.changeField = async () => { throw new Error("busy"); };
  await assert.rejects(w.desk.back(ADMIN, { id }));
  w.shopData.changeField = real;
  assert.equal((await w.desk.back(ADMIN, { id })).onSale, true);
  assert.deepEqual([await w.list(), (await w.book("knife")).status], [{}, "published"]);
  assert.deepEqual(w.acts, ["product-taken-down", "product-put-back"]);
  assert.equal((await w.desk.down(ADMIN, down({ why: "It is a switchblade after all." }))).state, "down");
  assert.equal((await w.store.get(id)).was, "published");
});

test("two products taken down at the same moment are both on the shop's list, and the daily look puts a lost line right", async () => {
  const w = await world();
  await Promise.all([w.desk.down(ADMIN, down()), w.desk.down(ADMIN, down({ productId: "mug" }))]);
  assert.deepEqual(Object.keys(await w.list()).sort(), ["knife", "mug"]);
  await w.shopData.set("moth", TAKEN_DOWN_DOC, { items: {} });
  await w.desk.check();
  assert.deepEqual(Object.keys(await w.list()).sort(), ["knife", "mug"]);
});

test("a copy of it on sale is said on Today, and a deleted shop leaves nothing behind", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  await w.shopData.set("moth", "books/again", { title: "Switchblade (copy)", status: "draft" });
  await w.desk.check();
  assert.deepEqual(await w.desk.waiting(), []);
  await w.shopData.set("moth", "books/again", { title: "Switchblade (copy)", status: "published" });
  await w.desk.check();
  assert.deepEqual((await w.desk.waiting()).map((n) => [n.title, n.copy]), [["Switchblade", "Switchblade (copy)"]]);
  assert.equal(standsAt((await w.desk.read(ADMIN)).items[0])[1], "A copy is on sale");
  await w.registry.updateShop("moth", { status: "deleted" });
  assert.deepEqual(await w.desk.waiting(), []);
  await w.desk.check();
  assert.equal(await w.store.get(id), null);
});

test("the sets a product is part of are named before it comes down", async () => {
  const w = await world();
  await w.shopData.set("moth", "books/pair", { title: "Pair", status: "published", bundleItems: [{ bookId: "mug" }] });
  assert.deepEqual((await w.desk.find(ADMIN, { q: "red mug", shopId: "moth" })).products.map((p) => p.sets), [["Pair"]]);
});

test("a product put back while the daily look is going on stays put back", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  await w.shopData.set("moth", TAKEN_DOWN_DOC, { items: {} });
  for (const when of ["before", "after"]) {
    await w.store.update(id, (row) => ({ ...row, state: "down", back: null }));
    await w.shopData.set("moth", TAKEN_DOWN_DOC, { items: {} });
    const real = w.store.get;
    let asked = 0;
    // The put-back lands just before the look reads the decision, or just after.
    w.store.get = async (key) => {
      asked += 1;
      if (asked === (when === "before" ? 1 : 2)) await w.store.update(id, (row) => ({ ...row, state: "back" }));
      return real(key);
    };
    await w.desk.check();
    w.store.get = real;
    assert.deepEqual(Object.keys(await w.list()), [], when);
  }
});

test("with more taken down than one day's look can hold, every one still gets its turn", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  const row = await w.store.get(id);
  await w.store.remove(id);
  for (let i = 0; i < 205; i += 1) await w.store.create(`moth_${i}`, { ...row, id: `moth_${i}`, productId: `p${i}`, title: `Thing ${i}` });
  await w.store.create(id, row);
  await w.shopData.set("moth", "books/knife", { title: "Switchblade", status: "published" });
  await w.desk.check();
  w.ms += 86_400_000;
  await w.desk.check();
  assert.ok((await w.store.list()).every((one) => one.lookedAt));
  assert.deepEqual((await w.desk.waiting()).map((n) => n.id), [id]);
});

test("a put-back always wins over a press on Take it off again, and one that stopped halfway can be finished", async () => {
  const w = await world();
  const { id } = await w.desk.down(ADMIN, down());
  await w.shopData.set("moth", "books/knife", { title: "Switchblade", status: "published" });
  const real = w.registry.getShop;
  let once = true;
  // The put-back lands while the other press looks the shop up.
  w.registry.getShop = async (shopId) => { if (once) { once = false; await w.desk.back(ADMIN, { id }); } return real(shopId); };
  await assert.rejects(w.desk.again(ADMIN, { id }), { status: 409 });
  w.registry.getShop = real;
  assert.deepEqual([(await w.book("knife")).status, Object.keys(await w.list())], ["published", []]);

  // And while it is archiving.
  await w.desk.down(ADMIN, down());
  await w.shopData.set("moth", "books/knife", { title: "Switchblade", status: "published" });
  const change = w.shopData.changeField;
  w.shopData.changeField = async (...args) => { w.shopData.changeField = change; await w.desk.back(ADMIN, { id }); return change(...args); };
  await assert.rejects(w.desk.again(ADMIN, { id }), { status: 409 });
  assert.deepEqual([(await w.book("knife")).status, Object.keys(await w.list())], ["published", []]);

  await w.desk.down(ADMIN, down());
  w.shopData.changeField = async () => { throw new Error("busy"); };
  await assert.rejects(w.desk.back(ADMIN, { id }));
  w.shopData.changeField = change;
  const view = await w.desk.read(ADMIN);
  assert.deepEqual([standsAt(view.items[0])[1], view.waiting], ["Not back yet", 1]);
  await w.desk.back(ADMIN, { id });
  assert.deepEqual([standsAt((await w.desk.read(ADMIN)).items[0])[1], (await w.book("knife")).status], ["Put back", "published"]);
});
