import { test } from "node:test";
import assert from "node:assert/strict";
import { JOBS, NEVER_PAUSED } from "../services/jobs/index.js";
import { renderAutomatic } from "./ui/runUi.js";
import { DAY, adminClaims, person, platformWorld } from "../walkthrough/world.js";
import { jobsHandler } from "../server/jobs.js";
import { hostedWorld } from "../server/world.js";
import { TEST_ENV, fakeOutside } from "../server/fakes.js";

test("a job is paused and started again by the owner, written down once, and is never late meanwhile", async () => {
  const world = platformWorld({ start: "2026-12-28T15:00:00Z" });
  const claims = () => adminClaims(world.clock);
  const flip = (name, on, who = claims()) => world.ask(who, "POST", "/api/control/jobs/runs", { name, on });
  await world.jobs.runJob("search-watch", async () => ({}));
  world.clock.tick(5 * DAY);
  const row = async () => (await world.ask(claims(), "GET", "/api/control/jobs")).body.jobs.find((j) => j.name === "search-watch");
  assert.equal((await row()).late, true);
  assert.equal((await flip("search-watch", false)).status, 200);
  await flip("search-watch", false);
  const paused = await row();
  assert.deepEqual([paused.late, paused.waitsOn, paused.pausedBy], [false, "you", "admin@example.com"]);
  assert.equal((await flip("search-watch", true)).status, 200);
  assert.equal((await row()).late, false, "started just now: it gets its usual time to run");
  const mails = () => world.email.list().filter((m) => m.kind === "job-late").length;
  const before = mails();
  await world.jobs.alertLate({ now: world.clock.date() });
  assert.equal(mails(), before, "nobody is told a job is late because it was paused");
  world.clock.tick(3 * DAY);
  assert.equal((await row()).late, true, "and is late when it doesn't come");
  const { body } = await world.ask(claims(), "POST", "/api/control/activity", {});
  assert.deepEqual(body.entries.map((e) => e.what).filter((w) => w.startsWith("job-")).sort(), ["job-paused", "job-started"]);
  assert.equal((await flip("search-watch", "yes")).status, 400);
  assert.equal((await flip("nope", false)).status, 404);
  assert.ok([401, 403].includes((await flip("search-watch", false, person("uid-lou", "lou@example.com", "Lou"))).status));
});

test("the jobs shops need can't be paused, and every name on that list is a job", async () => {
  const world = platformWorld();
  for (const name of NEVER_PAUSED) {
    assert.ok(JOBS.some((j) => j.name === name), name);
    assert.equal((await world.ask(adminClaims(world.clock), "POST", "/api/control/jobs/runs", { name, on: false })).status, 409, name);
  }
  // Written into the records some other way: still not paused.
  await world.platformState.set("jobSwitches", { off: { "health-checks": { by: "x", at: "2026-12-01T00:00:00Z" } } });
  const { jobs } = (await world.ask(adminClaims(world.clock), "GET", "/api/control/jobs")).body;
  assert.equal(jobs.find((j) => j.name === "health-checks").waitsOn, null);
  assert.equal(jobs.find((j) => j.name === "health-checks").canPause, false);
});

test("the server never runs a paused job, and runs it again once it is started", async () => {
  const outside = fakeOutside();
  const world = hostedWorld({ env: TEST_ENV, fetch: outside.fetch, token: outside.token, log: () => {} });
  const handle = jobsHandler(world, { log: () => {} });
  const tick = async () => (await handle({ method: "POST", path: "/jobs/_tick", headers: {} })).body.ran.map((r) => r.name);
  await world.parts.platformState.set("jobSwitches", { off: { "app-alerts": { by: "admin@example.com", at: "2026-12-28T00:00:00Z" } } });
  const first = await tick();
  assert.ok(first.includes("press-messages") && !first.includes("app-alerts"), first.join());
  await world.parts.platformState.set("jobSwitches", { off: {} });
  assert.ok((await tick()).includes("app-alerts"));
});

test("the page puts paused jobs together and offers the way back", () => {
  const nodes = [];
  const el = (tag, props = {}, ...kids) => { const n = { tag, ...props, kids: kids.flat().filter(Boolean), style: { setProperty() {} }, dataset: props.dataset ?? {}, append(...more) { this.kids.push(...more); }, addEventListener() {}, setAttribute() {} }; nodes.push(n); return n; };
  globalThis.document ??= { createElementNS: (_, tag) => el(tag), createElement: (tag) => el(tag) };
  const job = (name, more = {}) => ({ name, words: name, every: 1440, never: false, late: false, waitsOn: null, lastRun: { startedAt: new Date().toISOString(), ok: true }, canRun: false, canPause: true, ...more });
  renderAutomatic({ el, jobs: [job("search-watch", { waitsOn: "you", pausedAt: new Date().toISOString() }), job("phone-speed"), job("health-checks", { canPause: false })], onRun() {}, onPause() {} });
  const said = nodes.map((n) => n.textContent).filter(Boolean);
  assert.ok(said.includes("Paused by you"));
  assert.equal(said.filter((w) => w === "Start it again").length, 1);
  assert.equal(said.filter((w) => w === "Pause it").length, 1);
});
