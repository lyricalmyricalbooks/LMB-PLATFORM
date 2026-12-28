// "Is it us, or them?": what counts as their trouble, what isn't ours, and a page that can't be read is never "fine".
import assert from "node:assert/strict";
import { test } from "node:test";
import { FEEDS, createNeighbours, firstWords, readIncidents } from "./neighbours.js";

const NOW = new Date("2026-12-28T20:00:00Z");
const ADMIN = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) };
const parts = (components = {}, incidents = []) => ({ components: Object.entries({ "Stripe API": "operational", Actions: "operational", ...components }).map(([name, status]) => ({ name, status, updated_at: "2026-12-28T19:00:00Z" })), incidents });
const open = (name, part, more = {}) => ({ name, status: "investigating", impact: "none", started_at: "2026-12-28T19:12:00Z", components: [{ name: part }], ...more });
const google = (more = {}) => ({ begin: "2026-12-28T18:00:00+00:00", external_desc: "**Title**\nSign-in is slow. We are looking.", status_impact: "SERVICE_DISRUPTION", affected_products: [{ title: "Firebase Authentication" }], currently_affected_locations: [], ...more });

function room({ stripe = parts(), github = parts(), lists = [[], [], []], broken = [] } = {}) {
  const asked = [];
  let ms = NOW.getTime();
  const answers = new Map([[FEEDS.stripe[0], stripe], [FEEDS.github[0], github], ...FEEDS.google.map((url, i) => [url, lists[i]])]);
  const desk = createNeighbours({ admins: ["admin@example.com"], now: () => new Date(ms), fetch: async (url) => {
    asked.push(url);
    if (broken.includes(url)) return { ok: false, status: 503 };
    return { ok: true, json: async () => answers.get(url) };
  } });
  return { desk, asked, later: (minutes) => { ms += minutes * 60_000; } };
}
const levels = async ({ desk }) => Object.fromEntries((await desk.view(ADMIN)).services.map((s) => [s.id, s.level]));

test("all fine, and what shops don't use isn't trouble", async () => {
  assert.deepEqual(await levels(room()), { stripe: "good", google: "good", github: "good" });
  const elsewhere = room({ stripe: parts({}, [open("Elevated Swish errors", "Acquirers and payment methods")]), github: parts({ Copilot: "major_outage" }, [open("Copilot is slow", "Copilot")]),
    lists: [[google({ affected_products: [{ title: "BigQuery" }] }), google({ currently_affected_locations: [{ id: "europe-west2" }] }), google({ end: "2026-12-28T19:00:00Z" }), google({ status_impact: "SERVICE_INFORMATION" })], [], []] });
  assert.deepEqual(await levels(elsewhere), { stripe: "good", google: "good", github: "good" });
});

test("trouble says what they say, and since when", async () => {
  const { services } = await room({ stripe: parts({}, [open("Slow card payments in North America", "Global payments")]), github: parts({ Actions: "major_outage" }), lists: [[google({ currently_affected_locations: [{ id: "northamerica-northeast1" }] })], [], []] }).desk.view(ADMIN);
  assert.deepEqual(services.map((s) => [s.id, s.level, s.says, s.since]), [
    ["stripe", "warn", "Slow card payments in North America", "2026-12-28T19:12:00Z"],
    ["google", "warn", "Sign-in is slow", "2026-12-28T18:00:00+00:00"],
    ["github", "bad", "Trouble with Actions", "2026-12-28T19:00:00Z"],
  ]);
  assert.equal(readIncidents([[google(), google({ status_impact: "SERVICE_OUTAGE", external_desc: "Websites are down." })]]).says, "Websites are down", "the worst one is said");
});

test("one page that can't be read, or changed its shape, is 'none' and never hides the others", async () => {
  assert.deepEqual(await levels(room({ broken: [FEEDS.google[1]], stripe: { hello: 1 } })), { stripe: "none", google: "none", github: "good" });
});

test("their pages are read once in two minutes, and only for a platform admin", async () => {
  const world = room();
  await assert.rejects(world.desk.view({ uid: "x", email: "someone@example.com", email_verified: true }), { status: 403 });
  await Promise.all([world.desk.view(ADMIN), world.desk.view(ADMIN)]);
  world.later(1); await world.desk.view(ADMIN);
  assert.equal(world.asked.length, 5);
  world.later(2); await world.desk.view(ADMIN);
  assert.equal(world.asked.length, 10);
});

test("their words are made short and plain", () => {
  assert.equal(firstWords("**Summary:**\nWe are seeing errors with **Gmail**. More soon."), "We are seeing errors with Gmail");
  assert.equal(firstWords(`${"word ".repeat(60)}`).length <= 141, true);
  assert.equal(firstWords(null), "");
});
