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
