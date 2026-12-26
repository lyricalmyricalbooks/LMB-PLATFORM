// What shops ask for (ideas.js): counting each shop once, and telling everyone who asked, once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createIdeas } from "./ideas.js";
import { fakeLetters } from "./lettersFakes.js";
import { fakeSupportStore } from "../services/support/fakes.js";
import { createSupportInbox } from "../services/support/inbox.js";
import { answerSpeed } from "../services/support/speed.js";
import { speedWords } from "./ui/inboxUi.js";
import { askersWords } from "./ui/ideasPage.js";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: NOW / 1000, firebase: { sign_in_provider: "google.com" } };
const SHOPS = [
  { shopId: "fern", pressName: "Fern", ownerEmail: "fern@press.example", status: "live" }, { shopId: "lune", pressName: "Lune", ownerEmail: "lune@press.example", status: "live", language: "fr" },
  { shopId: "test-press", pressName: "Test Press", status: "live", testShop: true },
];
function world() {
  const w = { mail: [], fail: null, store: fakeLetters(), support: fakeSupportStore() };
  const registry = { listShops: async () => SHOPS, getShop: async (id) => SHOPS.find((s) => s.shopId === id) ?? null };
  const now = () => new Date(NOW);
  const email = { sendPlatform: async (m) => { if (m.to === w.fail) throw new Error("no"); w.mail.push(m); } };
  const inbox = createSupportInbox({ store: w.support, email, registry, settings: { supportEmail: "help@example.com" }, admins: ["admin@example.com"], roleIn: async () => "owner", now });
  let n = 0;
  w.ideas = createIdeas({ admins: ["admin@example.com"], registry, store: w.store, ticketOf: (id) => w.support.get(id), inbox, now, newId: () => `i${(n += 1)}` });
  return w;
}
const ticket = (id, shopId, extra = {}) => ({ id, shopId, email: `${shopId ?? "new"}@press.example`, pressName: shopId, subject: "Gift wrap?", status: "answered", openedAt: "2026-12-20T10:00:00.000Z", updatedAt: "2026-12-20T10:00:00.000Z", messages: [{ from: "press", by: "x", body: "Can I?", at: "2026-12-20T10:00:00.000Z" }], ...extra });

test("one shop asking twice counts once, and the same words are the same idea", async () => {
  const w = world();
  await w.support.put("ticket-1", ticket("ticket-1", "fern"));
  const { id } = await w.ideas.save(admin, { title: "Gift wrapping", ticketId: "ticket-1" });
  assert.equal((await w.ideas.save(admin, { title: "gift  wrapping", shopId: "fern" })).id, id);
  assert.equal((await w.ideas.ask(admin, { id, shopId: "lune" })).count, 2);
  const { items } = await w.ideas.read(admin);
  assert.deepEqual(items[0].asks.map((a) => [a.name, a.french]), [["Fern", false], ["Lune", true]]);
  assert.equal((await w.ideas.unask(admin, { id, who: "lune" })).count, 1);
  await assert.rejects(w.ideas.read({ ...admin, email: "someone@example.com" }), { status: 403 });
  await assert.rejects(w.ideas.setState(admin, { id, state: "maybe" }), { status: 400 });
});

test("telling answers the question they asked, writes to the rest in their language, and never tells anyone twice", async () => {
  const w = world();
  await w.support.put("ticket-1", ticket("ticket-1", "fern"));
  const { id } = await w.ideas.save(admin, { title: "Gift wrapping", ticketId: "ticket-1" });
  await w.ideas.ask(admin, { id, shopId: "lune" });
  await w.ideas.ask(admin, { id, shopId: "test-press" });
  w.fail = "lune@press.example";
  const words = { id, words: "It is in your shop now.", wordsFr: "C’est dans votre boutique." };
  assert.deepEqual((({ told, failed }) => [told, failed.map((f) => f.name)])(await w.ideas.tell(admin, words)), [1, ["Lune"]]);
  w.fail = null;
  assert.equal((await w.ideas.tell(admin, words)).told, 1);
  assert.equal((await w.ideas.tell(admin, words)).told, 0);
  assert.deepEqual(w.mail.map((m) => m.to), ["fern@press.example", "lune@press.example"]);
  assert.equal((await w.support.get("ticket-1")).messages.length, 2);
  const lune = [...w.support.tickets.values()].find((t) => t.shopId === "lune");
  assert.match(lune.subject, /^Vous l’aviez demandé/);
  assert.equal(lune.messages[0].body, "C’est dans votre boutique.");
});

test("the usual answer time is the middle one, and your own notes don't count", () => {
  const answered = (hours, extra = {}) => { const t = ticket("t", "fern", { openedAt: "2026-12-20T10:00:00.000Z", ...extra }); t.messages.push({ from: "support", at: new Date(Date.parse(t.openedAt) + hours * 3_600_000).toISOString() }); return t; };
  assert.deepEqual(answerSpeed([answered(1), answered(3), answered(40), answered(0, { startedBy: "me" }), ticket("w", "fern")], NOW), { minutes: 180, answered: 3 });
  assert.equal(answerSpeed([answered(1, { openedAt: "2026-10-01T10:00:00.000Z" })], NOW), null);
  assert.equal(speedWords({ minutes: 180 }), ". You usually answer in 3 hours");
  assert.equal(speedWords(null), "");
  assert.equal(askersWords([{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }]), "A, B and 2 more");
});
