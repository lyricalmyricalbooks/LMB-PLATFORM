import { expect, test, vi } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { createCardNotes, shopCardNote } = require("./cardNotes");

const NOW = Date.parse("2027-01-10T15:00:00Z"), DAY = 86_400_000, ago = (days) => new Date(NOW - days * DAY).toISOString();
const card = (days, extra = {}) => ({ code: "CARD-X", email: "x@example.com", at: ago(days), google: { at: ago(days) }, scans: 0, ...extra });
function build(rows = {}, { open = true, answer = () => ({ ok: true, reached: null }) } = {}) {
  const clock = { now: NOW }, db = makeDb({
    "settings/website": { shopCard: { on: true }, info: { name: "Fern & Kiln" }, extras: { points: true } }, "settings/bookings": { loyalty: { on: true, rewardPoints: 100 } },
    "shopCards/a": card(90), "shopCards/b": card(90, { lastScanAt: ago(2) }), "shopCards/c": card(5), "shopCards/d": { ...card(90), google: undefined },
    "loyalty/a": { points: 80 }, "loyalty/b": { points: 20 }, "loyalty/d": { points: 90 }, ...rows,
  });
  const say = vi.fn(async (note, keys) => answer(note, keys));
  return { db, say, clock, notes: createCardNotes({ db, wallet: { open: async () => open, say }, setupName: () => "", now: () => clock.now }), last: () => db.store.get("shopCardNotes/last") };
}

test("the page hears who has the card in a wallet, and nothing at all while there is no wallet", async () => {
  expect(await build().notes.look()).toEqual({ all: 3, nearly: 1, away: 1, note: null, nextAt: "" });
  expect(await build({}, { open: false }).notes.look()).toBeNull();
  expect((await build({ "settings/bookings": {} }).notes.look()).nearly).toBeNull();
});

test("one note a week: sent once, then it says when the next may go and who came in since", async () => {
  const { notes, say, clock, db, last } = build();
  expect(await notes.send({ text: "  Open late \n this Friday ", to: "all" })).toEqual({ ok: true, sent: 3 });
  expect(say.mock.calls).toEqual([[{ id: expect.stringMatching(/^note-2027-01-10-/), title: "Fern & Kiln", text: "Open late this Friday" }]]);
  expect(last()).toMatchObject({ state: "sent", sent: 3, to: "all" });
  await expect(notes.send({ text: "Again", to: "all" })).rejects.toThrow(/already gone out/);
  clock.now += DAY;
  db.store.set("shopCards/c", card(5, { lastScanAt: new Date(NOW + 3600_000).toISOString() }));
  expect(await notes.look()).toMatchObject({ note: { text: "Open late this Friday", cameIn: 1 }, nextAt: "2027-01-17T15:00:00.000Z" });
  clock.now = NOW + 7 * DAY;
  expect(await notes.send({ text: "Again", to: "all" })).toMatchObject({ ok: true });
});

test("a smaller group gets it by name, and only the ones reached are counted", async () => {
  const { notes, say } = build({}, { answer: (_, keys) => ({ ok: true, reached: keys.length }) });
  expect(await notes.send({ text: "Nearly there", to: "nearly" })).toEqual({ ok: true, sent: 1 });
  expect(say.mock.calls[0][1]).toEqual(["a"]);
});

test("a note that didn't go out leaves the week free, with the last one still there", async () => {
  let up = false;
  const old = { id: "note-1", at: ago(20), text: "Old", to: "all", sent: 2, state: "sent" };
  const { notes, last, say } = build({ "shopCardNotes/last": old }, { answer: () => (up ? { ok: true, reached: null } : { ok: false }) });
  await expect(notes.send({ text: "New", to: "all" })).rejects.toThrow(/didn't go out/);
  expect(last()).toEqual(old);
  up = true;
  await notes.send({ text: "New", to: "all" });
  expect(say.mock.calls[0][0].id).toBe(say.mock.calls[1][0].id);
});

test("no empty note, no long one, no unknown group, nothing while the card is off", async () => {
  const { notes, say } = build();
  for (const ask of [{ text: " ", to: "all" }, { text: "x".repeat(121), to: "all" }, { text: "Hi", to: "vip" }]) await expect(notes.send(ask)).rejects.toThrow();
  await expect(build({ "settings/website": { shopCard: { on: false } } }).notes.send({ text: "Hi", to: "all" })).rejects.toThrow(/off/);
  expect(say).not.toHaveBeenCalled();
});

test("only the owner and staff can send", async () => {
  const { notes, say } = build(), res = { status: vi.fn(() => res), json: vi.fn() };
  await shopCardNote({ notes, requireAdmin: async () => null, publicErrorMessage: String })({ body: { text: "Hi", to: "all" } }, res);
  expect(say).not.toHaveBeenCalled();
});
