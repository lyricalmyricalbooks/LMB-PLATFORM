import { test } from "node:test";
import assert from "node:assert/strict";
import { createMorningNote, noteOf } from "./morningNote.js";
import { TEMPLATES } from "../services/email/templates.js";
import { DAY, adminClaims, platformWorld } from "../walkthrough/world.js";
import { seedRoom } from "../walkthrough/seedRoom.js";

const NOW = new Date("2026-12-28T12:30:00Z");
const settings = { platformName: "Colophon", platformUrl: "https://colophon.example" };
const setup = ({ needs = [], done = [], to = "admin@example.com" } = {}) => {
  const sent = new Map();
  const asked = [];
  const note = createMorningNote({ today: async () => ({ needs, owners: {} }), shops: async () => [], doneSince: async (since) => { asked.push(since); return done; }, link: "https://colophon.example/control/", to, now: () => NOW,
    email: { sendPlatform: async (mail) => { if (!sent.has(mail.idempotencyKey)) sent.set(mail.idempotencyKey, mail); } } });
  return { note, sent, asked };
};

test("nothing to say, nothing sent; and with nobody to send it to it says so", async () => {
  const { note, sent } = setup();
  assert.equal((await note.run()).sent, false);
  assert.equal(sent.size, 0);
  await assert.rejects(setup({ to: null }).note.run(), /nobody to go to/);
});

test("one email a day, in Today's words, with what was done by itself since yesterday", async () => {
  const done = [["Close questions that are settled", "Sizes"], ["Close questions that are settled", "Hours"], ["Do a job that stopped again", "Nightly backups"]].map(([jobTitle, title]) => ({ jobTitle, title }));
  const { note, sent, asked } = setup({ needs: Array.from({ length: 8 }, (_, i) => ({ kind: "emails", words: `Emails ${i}: trouble ${i}`, go: "#x", pressId: String(i) })), done });
  await note.run();
  await note.run();
  assert.equal(sent.size, 1);
  assert.equal(asked[0], new Date(NOW.getTime() - DAY).toISOString());
  const [mail] = sent.values();
  assert.equal(mail.idempotencyKey, "morning-note-2026-12-28");
  assert.deepEqual(mail.data.did, ["Close questions that are settled: 2", "Do a job that stopped again: Nightly backups"]);
  const { subject, text } = TEMPLATES["morning-note"](mail.data, { settings });
  assert.equal(subject, "8 things need you today");
  assert.match(text, /And 2 more on Today/);
  assert.match(text, /Done by itself since yesterday \(3\)/);
  assert.match(TEMPLATES["morning-note"]({ count: 0, done: 1, did: ["x"] }, { settings }).subject, /Nothing needs you/);
});

test("on the practice platform it is what Today shows", async () => {
  const world = platformWorld({ start: NOW.toISOString() });
  await seedRoom(world);
  await world.autopilot.run();
  const { body } = await world.ask(adminClaims(world.clock), "GET", "/api/control/today");
  const { count, lines } = noteOf({ today: body, shops: await world.registry.listShops(), now: world.clock.date() });
  assert.ok(count > 3 && lines[0].title.length > 5);
  const run = await world.morningNote.run();
  assert.equal(run.sent, true);
  assert.equal(world.email.list().filter((m) => m.kind === "morning-note").length, 1);
});

test("it says so when part of Today couldn't be read, and never that all is well then", async () => {
  const sent = [];
  const make = (over) => createMorningNote({ today: async () => ({ needs: [], owners: {} }), shops: async () => [], doneSince: async () => [], to: "admin@example.com", now: () => NOW, email: { sendPlatform: async (mail) => void sent.push(mail) }, ...over });
  await make({ more: { asks: async () => { throw new Error("away"); } } }).run();
  await make({ today: async () => ({ needs: [], owners: {}, unread: ["errors"] }) }).run();
  assert.equal(sent.length, 2);
  for (const mail of sent) {
    const { subject, text } = TEMPLATES["morning-note"](mail.data, { settings });
    assert.match(subject, /couldn't be read/);
    assert.doesNotMatch(text, /Nothing is waiting/);
  }
});

test("a failed update, stopped emails and a shop asking to sell something new are in it too; a test shop's troubles aren't", () => {
  const more = {
    testShops: [{ lastUpdate: { ok: false, version: "2026.12.28" } }], emails: { stopped: { failed: 3, since: "2026-12-28T02:00:00Z" } },
    asks: [{ shopId: "moth", pressName: "Moth Press", typeId: "candles", name: "Candles", note: "", askedAt: "2026-12-28T02:00:00Z" }],
  };
  const { count, lines } = noteOf({ today: { needs: [{ kind: "approval", shopId: "try", words: "Try asks to sell x" }], owners: {} }, more, shops: [{ shopId: "try", testShop: true }, { shopId: "moth", pressName: "Moth Press" }], now: NOW });
  assert.equal(count, 3);
  assert.match(lines[0].why, /3 emails didn't go out since Dec 27, 9:00/, "in the owner's own time, not the server's");
  assert.deepEqual(lines.map((l) => l.title), ["Emails have stopped going out", "The newest update didn’t pass", "Moth Press asked to sell something new"]);
});

test("days are the owner's: nine at night in Toronto is yesterday by the morning, wherever the server is", () => {
  const needs = [{ kind: "domain", shopId: "moth", domain: "moth.example", main: true, own: "moth.colophon.example", brokeAt: "2026-12-28T02:00:00Z" }];
  const { lines } = noteOf({ today: { needs, owners: {} }, shops: [{ shopId: "moth", pressName: "Moth Press" }], now: NOW });
  assert.match(lines[0].why, /yesterday/);
});
