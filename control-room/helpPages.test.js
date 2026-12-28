// Help pages you write yourself (helpPages.js): what shops looked for is counted once a shop and never holds a person,
// a page answers it, each shop hears once, and a shop's Help reads what is there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHelpPages, lookKey } from "./helpPages.js";
import { partsOf } from "./helpText.js";
import { fakeLetters } from "./lettersFakes.js";
import { fakeSupportStore } from "../services/support/fakes.js";
import { askedAs, lookWords } from "./ui/helpPagesPage.js";
import { createDraftAnswers } from "./draftAnswers.js";

const START = Date.parse("2026-12-28T12:00:00Z");
const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: START / 1000, firebase: { sign_in_provider: "google.com" } };
const SHOPS = [
  { shopId: "fern", pressName: "Fern", status: "live" }, { shopId: "lune", pressName: "Lune", status: "live", language: "fr" },
  { shopId: "test-press", pressName: "Test Press", status: "live", testShop: true },
];
function world() {
  const w = { clock: START, on: true, mail: [], fail: null, pages: fakeLetters(), looks: fakeLetters(), votes: fakeLetters(), tickets: fakeSupportStore() };
  const registry = { listShops: async () => SHOPS, getShop: async (id) => SHOPS.find((s) => s.shopId === id) ?? null };
  const inbox = { write: async (_claims, m) => { if (m.shopId === w.fail) throw new Error("no"); w.mail.push(m); } };
  let n = 0;
  w.desk = createHelpPages({ admins: ["admin@example.com"], registry, ...w, inbox, on: async () => w.on, now: () => new Date(w.clock), newId: () => `p${(n += 1)}` });
  w.shop = (op, shopId, args = {}) => w.desk.shopSide[op](shopId, args, SHOPS.find((s) => s.shopId === shopId));
  w.registry = registry;
  w.signed = () => ({ ...admin, auth_time: w.clock / 1000 });
  return w;
}

test("the same thing in other words is one search, and small words alone are none", () => {
  assert.equal(lookKey("How do I gift wrap?"), lookKey("gift wrapping"));
  assert.equal(lookKey("change my email"), lookKey("Changed email"));
  assert.notEqual(lookKey("gift card"), lookKey("gift wrap"));
  assert.equal(lookKey("how do I"), "");
});

test("a search counts once a shop, with who wrote about it, and never holds a person", async () => {
  const w = world();
  assert.deepEqual(await w.shop("help.looked", "fern", { text: "gift wrap" }), { kept: true });
  await w.shop("help.looked", "fern", { text: "gift wrapping" });
  await w.shop("help.looked", "test-press", { text: "Gift wrap?" });
  for (const text of ["mo@reader.example", "order 1048822", "416 555 0199", "", "how"]) assert.deepEqual(await w.shop("help.looked", "fern", { text }), { kept: false }, text);
  await w.tickets.put("t1", { id: "t1", shopId: "lune", subject: "Gift wrapping", status: "open", openedAt: new Date(START).toISOString(), messages: [] });
  const { looks } = await w.desk.read(admin);
  assert.deepEqual(looks.map((l) => [l.words, l.shops, l.reach, l.wrote]), [["gift wrap", 2, 1, 1]]);
  assert.equal(lookWords(looks[0]), "2 shops looked, 1 wrote to you");
  await assert.rejects(w.desk.read({ ...admin, email: "someone@example.com" }), { status: 403 });
});

test("a page answers the search, reaches every shop in its language, and each shop that looked hears once", async () => {
  const w = world();
  for (const id of ["fern", "lune", "test-press"]) await w.shop("help.looked", id, { text: "gift wrap" });
  const look = (await w.desk.read(admin)).looks[0];
  const page = { looks: [look.id], question: "Can I offer gift wrapping?", answer: "Yes, as a product.\n\n1. Open Products.\n2. Press Add.", questionFr: "Emballage cadeau ?", answerFr: "Oui, comme un produit.", place: "catalog" };
  const { id } = await w.desk.save(admin, page);
  assert.equal((await w.desk.save(admin, { ...page, looks: [] })).id, id, "a double press makes one page");
  const view = await w.desk.read(admin);
  assert.equal(view.looks.length, 0);
  assert.deepEqual(view.pages[0].toTell, [{ name: "Fern", french: false }, { name: "Lune", french: true }]);
  assert.deepEqual((await w.shop("help.pages", "fern")).pages, [{ id: `page-${id}`, about: null, question: "Can I offer gift wrapping?", answer: ["Yes, as a product."], steps: ["Open Products.", "Press Add."], also: "gift wrap", open: { page: "catalog", words: "Products" } }]);
  assert.equal((await w.shop("help.pages", "lune")).pages[0].question, "Emballage cadeau ?");

  w.fail = "lune";
  const letter = { id, words: "It is in Help now.", wordsFr: "C’est dans l’aide." };
  assert.deepEqual((await w.desk.tell(admin, letter)).failed.map((f) => f.name), ["Lune"]);
  w.fail = null;
  assert.equal((await w.desk.tell(admin, letter)).told, 1);
  assert.equal((await w.desk.tell(admin, letter)).told, 0);
  assert.deepEqual(w.mail.map((m) => [m.shopId, m.body]), [["fern", "It is in Help now."], ["lune", "C’est dans l’aide."]]);

  w.clock += 60_000;
  await w.shop("help.looked", "fern", { text: "gift wrap" });
  assert.equal((await w.desk.read(admin)).looks[0].shops, 1, "looked again and still not found: it comes back");
  await w.desk.skip(admin, { id: look.id });
  assert.equal((await w.desk.read(admin)).looks.length, 0);
});

test("one vote a shop; adding to our answer starts the count again and keeps our words", async () => {
  const w = world();
  await w.shop("help.voted", "fern", { id: "own-address", helped: true });
  await w.shop("help.voted", "fern", { id: "own-address", helped: false });
  await w.shop("help.voted", "lune", { id: "own-address", helped: true });
  assert.deepEqual(await w.shop("help.voted", "lune", { id: "made-up", helped: false }), { kept: false });
  assert.deepEqual((await w.desk.read(admin)).unhelpful.map((v) => [v.id, v.no, v.of]), [["own-address", 1, 2]]);
  w.clock += 1000;
  await w.desk.save(admin, { about: "own-address", question: "ignored", answer: "It can take a day before it works everywhere." });
  assert.equal((await w.desk.read(admin)).unhelpful.length, 0);
  const [added] = (await w.shop("help.pages", "fern")).pages;
  assert.equal(added.about, "own-address");
  assert.deepEqual(added.answer, ["It can take a day before it works everywhere."]);
});

test("taken out, put back, switched off and removed", async () => {
  const w = world();
  const { id } = await w.desk.save(admin, { question: "Can I print labels?", answer: "Yes, from an order.", place: "https://example.com/labels" });
  assert.deepEqual((await w.shop("help.pages", "fern")).pages[0].open, { url: "https://example.com/labels", words: "" });
  await w.desk.state(admin, { id, on: false });
  assert.deepEqual((await w.shop("help.pages", "fern")).pages, []);
  await assert.rejects(w.desk.tell(admin, { id, words: "It is in Help now." }), { status: 409 });
  await w.desk.state(admin, { id, on: true });
  assert.equal((await w.shop("help.pages", "fern")).pages.length, 1);
  w.on = false;
  assert.deepEqual(await w.shop("help.pages", "fern"), { on: false, pages: [] });
  assert.deepEqual(await w.shop("help.looked", "fern", { text: "gift wrap" }), { kept: false });
  w.on = true;
  await w.desk.remove(admin, { id });
  assert.deepEqual((await w.shop("help.pages", "fern")).pages, []);
  await assert.rejects(w.desk.save(admin, { question: "Can I print labels?", answer: "Yes, from an order.", place: "http://plain.example" }), { status: 400 });
  await assert.rejects(w.desk.save(admin, { question: "Hi", answer: "Yes, from an order." }), { status: 400 });
});

test("a search nobody repeats is gone after 90 days", async () => {
  const w = world();
  await w.shop("help.looked", "fern", { text: "gift wrap" });
  w.clock += 91 * 86_400_000;
  await w.desk.read(w.signed());
  assert.equal(w.looks.rows.size, 0);
});

test("a drafted answer reads your pages too", async () => {
  const w = world();
  await w.desk.save(admin, { question: "Can I offer gift wrapping?", answer: "Yes, add it as a product with a price." });
  await w.tickets.put("ticket-1", { id: "ticket-1", shopId: "fern", subject: "Gift wrapping", status: "open", openedAt: new Date(START).toISOString(), messages: [{ from: "press", body: "Can I offer gift wrapping?" }] });
  const { draft, from } = await createDraftAnswers({ admins: ["admin@example.com"], store: w.tickets, registry: w.registry, helpPages: w.desk, now: () => new Date(w.clock) }).draft(admin, { id: "ticket-1" });
  assert.match(draft, /add it as a product with a price/);
  assert.equal(from[0], "Can I offer gift wrapping?");
});

test("what you add to one of our answers is drafted with it, whichever of the two was asked about", async () => {
  const w = world();
  await w.desk.save(admin, { about: "selling-legally", question: "What do I need to sell within the law?", answer: "Candles need a safety label.\n\n1. Print the label" });
  await w.tickets.put("ticket-1", { id: "ticket-1", shopId: "fern", subject: "What do I need to sell within the law?", status: "open", openedAt: new Date(START).toISOString(), messages: [{ from: "press", body: "What do I need to sell within the law?" }] });
  const { draft, from } = await createDraftAnswers({ admins: ["admin@example.com"], store: w.tickets, registry: w.registry, helpPages: w.desk, now: () => new Date(w.clock) }).draft(admin, { id: "ticket-1" });
  assert.match(draft, /You're the seller[\s\S]*Candles need a safety label\.\n\n1\. Print the label/);
  assert.equal(from.length, 1);
});

test("a French draft keeps the numbered steps of a page that is only steps", async () => {
  const w = world();
  await w.desk.save(admin, { question: "Can I offer gift wrapping?", answer: "Add a product.", questionFr: "Puis-je offrir un emballage cadeau ?", answerFr: "1. Ouvrez Produits\n2. Ajoutez un produit" });
  await w.tickets.put("ticket-1", { id: "ticket-1", shopId: "lune", subject: "emballage cadeau", status: "open", openedAt: new Date(START).toISOString(), messages: [{ from: "press", body: "Puis-je offrir un emballage cadeau ?" }] });
  const { draft } = await createDraftAnswers({ admins: ["admin@example.com"], store: w.tickets, registry: w.registry, helpPages: w.desk, now: () => new Date(w.clock) }).draft(admin, { id: "ticket-1" });
  assert.match(draft, /1\. Ouvrez Produits\n2\. Ajoutez un produit/);
});

test("the words on the page", () => {
  assert.deepEqual(partsOf("One.\nTwo.\n\n1. Open it\n2) Press it\n\nLast."), { answer: ["One. Two.", "Last."], steps: ["Open it", "Press it"] });
  assert.equal(askedAs("gift wrap"), "Gift wrap");
  assert.equal(askedAs("how do i change my email"), "How do i change my email?");
});
