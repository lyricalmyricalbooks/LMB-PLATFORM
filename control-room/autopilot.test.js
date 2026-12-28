import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BY_ITSELF, ControlError, adminRoleOf } from "./controlRoom.js";
import { CHOICES, RUNS, actionId, autopilotRoutes, createAutopilot, hourIn } from "./autopilot.js";
import { fakeActivity, fakeAutopilotStore, fakePlatformState } from "./fakes.js";

const HOUR = 3_600_000;
const START = Date.parse("2026-12-28T15:00:00Z");
let clock = START;
/** Signed in a minute ago, whenever that is in the test. */
const claims = (email) => ({ uid: email, email, email_verified: true, get auth_time() { return clock / 1000 - 60; }, firebase: { sign_in_provider: "google.com" } });
const OWNER = claims("owner@example.com");
const HELPER = claims("helper@example.com");
const admins = new Map([["owner@example.com", "super-admin"], ["helper@example.com", "support"]]);

/** One pretend job over a list of things, whose act does what the test says. */
function setup(job = {}, { things = ["a"], act = async () => ({ words: "Did it." }) } = {}) {
  clock = START;
  const world = { things: [...things], acts: [], act };
  const state = fakePlatformState();
  const actions = fakeAutopilotStore();
  const activity = fakeActivity();
  const events = [];
  const registry = { recordEvent: async (shopId, entry) => void events.push({ shopId, ...entry }) };
  const one = {
    id: "tidy", group: "platform", title: "Tidy up", words: "Tidies.", startsOn: true, every: 15, button: "Tidy",
    find: async () => { if (world.blind) throw new Error("the list can't be read"); return world.things.map((key) => ({ key, title: `Thing ${key}`, words: "It is untidy" })); },
    act: async (item, ctx) => { world.acts.push({ key: item.key, ...ctx }); return world.act(item, ctx); },
    ...job,
  };
  const pilot = createAutopilot({ admins, state, actions, jobs: [one, ...(world.more ?? [])], registry, activity, now: () => new Date(clock), log: () => {} });
  return { world, state, actions, activity, events, pilot, later: (n) => { clock += n; }, rowOf: (key) => actions.rows.get(actionId("tidy", key)), run: async () => state.get(RUNS).then((r) => r.tidy) };
}

test("a job that is on does what it finds, once, and writes down what it did", async () => {
  const { pilot, world, rowOf, activity, later } = setup();
  assert.deepEqual(await pilot.run().then(({ looked, did, failed }) => ({ looked, did, failed })), { looked: 1, did: 1, failed: 0 });
  assert.equal(world.acts[0].claims, BY_ITSELF);
  assert.equal(rowOf("a").state, "done");
  assert.equal(rowOf("a").said, "Did it.");
  assert.equal((await activity.list({ limit: 5 }))[0].what, "autopilot");
  // Run again straight away: not its turn. Later: found still, and not done twice.
  assert.equal((await pilot.run()).looked, 0);
  later(16 * 60_000);
  assert.equal((await pilot.run()).did, 0);
  assert.equal(world.acts.length, 1);
});

test("two runs at the same moment, or a run and a press, do a thing once", async () => {
  let free;
  const gate = new Promise((go) => { free = go; });
  const { pilot, world } = setup({}, { act: async () => { await gate; return { words: "Did it." }; } });
  const both = Promise.all([pilot.run(), pilot.run(), pilot.press(OWNER, { id: "tidy", keys: ["a"] }).catch((e) => e)]);
  await new Promise((go) => setTimeout(go, 10));
  free();
  await both;
  assert.equal(world.acts.length, 1);
});

test("switched off, it only looks: what it found waits for a person, who can do it", async () => {
  const { pilot, world, rowOf } = setup({ startsOn: false });
  await pilot.run();
  assert.equal(world.acts.length, 0);
  const seen = await pilot.view(HELPER);
  assert.deepEqual(seen.jobs[0].waiting.map((w) => w.title), ["Thing a"]);
  assert.equal(seen.jobs[0].on, false);
  const done = await pilot.press(OWNER, { id: "tidy", keys: ["a"] });
  assert.equal(done.done, 1);
  assert.equal(world.acts[0].claims, OWNER);
  assert.equal(rowOf("a").by, "owner@example.com");
  assert.deepEqual(done.view.jobs[0].waiting, []);
});

test("a thing that settled itself since the page was opened is never done", async () => {
  const { pilot, world } = setup({ startsOn: false });
  await pilot.run();
  world.things = [];
  await assert.rejects(pilot.press(OWNER, { id: "tidy", keys: ["a"] }), (e) => e.status === 409 && /sorted itself out/.test(e.message));
  assert.equal(world.acts.length, 0);
  assert.deepEqual((await pilot.view(OWNER)).jobs[0].waiting, []);
});

test("a failure is tried again after a wait, then left for a person, and Today says so once", async () => {
  const { pilot, world, rowOf, later } = setup({ waits: [30, 60] }, { act: async () => { throw new ControlError(503, "It isn't answering."); } });
  await pilot.run();
  assert.equal(rowOf("a").state, "failed");
  later(16 * 60_000); await pilot.run();
  assert.equal(world.acts.length, 1, "not before its wait is over");
  later(16 * 60_000); await pilot.run();
  assert.equal(world.acts.length, 2);
  later(HOUR); await pilot.run();
  assert.equal(rowOf("a").state, "gave-up");
  assert.equal(rowOf("a").said, "It isn't answering.");
  later(5 * HOUR); await pilot.run();
  assert.equal(world.acts.length, 3, "never for ever");
  assert.equal((await pilot.needs()).filter((n) => n.what === "left").length, 1);
});

test("three failures in a row stop the job until a person starts it again", async () => {
  const { pilot, world, later, activity } = setup({}, { things: ["a", "b", "c", "d"], act: async () => { throw new Error("no"); } });
  await pilot.run();
  assert.equal(world.acts.length, 3);
  assert.equal((await pilot.view(OWNER)).jobs[0].stopped.why, "fails");
  assert.equal((await pilot.needs())[0].what, "stopped");
  assert.equal((await activity.list({ limit: 9 })).filter((e) => e.what === "autopilot-stopped").length, 1);
  later(3 * HOUR); await pilot.run();
  assert.equal(world.acts.length, 3, "a stopped job only looks");
  world.act = async () => ({ words: "Did it." });
  await pilot.goOn(OWNER, { id: "tidy" });
  later(HOUR);
  assert.equal((await pilot.run()).did, 4);
  assert.deepEqual(await pilot.needs(), []);
});

test("far more than usual: it does none of them, stops, and may do that many only after a yes", async () => {
  const things = Array.from({ length: 6 }, (_, i) => `t${i}`);
  const { pilot, world, later, run } = setup({ tooMany: 4, most: 10 }, { things });
  await pilot.run();
  assert.equal(world.acts.length, 0);
  assert.deepEqual((({ why, count }) => ({ why, count }))((await run()).stopped), { why: "many", count: 6 });
  await pilot.goOn(OWNER, { id: "tidy" });
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 6);
  // The yes was for that time: the next surprise stops it again.
  later(HOUR); await pilot.run();
  world.things = Array.from({ length: 6 }, (_, i) => `u${i}`);
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 6);
  assert.equal((await run()).stopped.why, "many");
});

test("a list that can't be read acts on nothing, keeps what was there and says so on Today after three times", async () => {
  const { pilot, world, later } = setup({ startsOn: true });
  world.blind = true;
  const first = await pilot.run();
  assert.equal(first.ok, false);
  assert.match(first.error, /can't be read/);
  assert.deepEqual(await pilot.needs(), []);
  for (let i = 0; i < 2; i += 1) { later(HOUR); await pilot.run(); }
  assert.equal((await pilot.needs())[0].what, "blind");
  world.blind = false;
  later(HOUR);
  assert.equal((await pilot.run()).did, 1);
  assert.deepEqual(await pilot.needs(), []);
});

test("one bad thing, failing again and again, never stops the job for the others", async () => {
  const { pilot, world, later, rowOf } = setup({ waits: [30, 60, 90] }, { things: ["bad"], act: async (item) => { if (item.key === "bad") throw new Error("no"); return { words: "Did it." }; } });
  for (let i = 0; i < 6; i += 1) { await pilot.run(); later(2 * HOUR); }
  assert.equal(rowOf("bad").state, "gave-up");
  world.things = ["bad", "good"];
  await pilot.run();
  assert.equal(rowOf("good").state, "done");
  assert.equal((await pilot.view(OWNER)).jobs[0].stopped, null);
});

test("something that never finishes is given up on, and Today hears of it", async () => {
  const { pilot, actions, later, rowOf } = setup({ waits: [30] });
  let starts = 0;
  // Each start is cut short: the row stays as it was when the server went away.
  for (let i = 0; i < 8; i += 1) {
    const update = actions.update;
    actions.update = async (id, fn) => update(id, (was) => { const next = fn(was); if (next?.state === "doing") starts += 1; return next && was?.state === "doing" && next.state !== "doing" && next.state !== "unsure" ? null : next; });
    await pilot.run();
    actions.update = update;
    later(HOUR);
  }
  assert.equal(starts, 2);
  assert.equal(rowOf("a").state, "unsure");
  assert.equal((await pilot.needs())[0].what, "left");
});

test("one job that breaks never stops the next", async () => {
  const { state, actions } = setup();
  const did = [];
  const pilot = createAutopilot({ admins, state, actions, registry: {}, now: () => new Date(START), log: () => {}, jobs: [
    { id: "first", title: "First", startsOn: true, find: async () => { throw new Error("broken"); } },
    { id: "second", title: "Second", startsOn: true, find: async () => [{ key: "x", title: "X" }], act: async () => { did.push("x"); return { words: "Done." }; } },
  ] });
  const run = await pilot.run();
  assert.deepEqual(did, ["x"]);
  assert.equal(run.did, 1);
  assert.equal(run.ok, false);
});

test("no clear answer about something that reaches people is never tried again by itself", async () => {
  const { pilot, world, rowOf, later } = setup({ outward: true }, { act: async () => { throw new Error("the line dropped"); } });
  await pilot.run();
  assert.equal(rowOf("a").state, "unsure");
  for (let i = 0; i < 4; i += 1) { later(24 * HOUR); await pilot.run(); }
  assert.equal(world.acts.length, 1);
  assert.equal((await pilot.view(OWNER)).trouble[0].state, "unsure");
  // A person looked: it leaves the list, and still isn't done again.
  await pilot.seen(OWNER, { action: rowOf("a").id });
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 1);
  assert.deepEqual((await pilot.view(OWNER)).trouble, []);
});

test("not knowing whether it went out stays said though the thing is gone, and it is never done again when it's back", async () => {
  const { pilot, world, rowOf, later } = setup({ outward: true, once: true }, { act: async () => { throw new Error("the line dropped"); } });
  await pilot.run();
  world.things = [];
  later(HOUR); await pilot.run();
  assert.equal(rowOf("a").state, "unsure");
  world.things = ["a"];
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 1);
});

test("the same trouble, back after it was put right, is put right again", async () => {
  const { pilot, world, rowOf, later } = setup();
  await pilot.run();
  world.things = [];
  later(HOUR); await pilot.run();
  world.things = ["a"];
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 2);
  assert.equal(rowOf("a").state, "done");
  assert.equal(rowOf("a").tries, 1);
});

test("an act cut short after its list let go of it is still said when it reaches people, and settled when it doesn't", async () => {
  for (const [outward, state, needs] of [[true, "unsure", 1], [false, "settled", 0]]) {
    const { pilot, world, actions, rowOf, later } = setup({ outward });
    // The act went through, and the server stopped before it could write that down.
    await actions.update(actionId("tidy", "a"), () => ({ id: actionId("tidy", "a"), job: "tidy", key: "a", title: "Thing a", state: "doing", tries: 1, at: new Date(clock).toISOString(), startedAt: new Date(clock).toISOString(), nonce: "x" }));
    world.things = [];
    await pilot.run();
    assert.equal(rowOf("a").state, "doing", "it may still be on its way");
    later(HOUR);
    await pilot.run();
    assert.equal(rowOf("a").state, state);
    assert.equal((await pilot.needs()).length, needs);
    assert.equal(world.acts.length, 0);
  }
});

test("something out of sight but not over keeps its count of tries, so it isn't tried for ever", async () => {
  let over = false;
  const { pilot, world, rowOf, later } = setup({ rounds: 2, settle: 1, over: async () => over });
  const round = async (things) => { world.things = things; later(2 * HOUR); await pilot.run(); };
  await pilot.run();
  await round([]);
  await round(["a"]);
  assert.equal(world.acts.length, 2);
  await round([]);
  await round(["a"]);
  assert.equal(world.acts.length, 2, "two rounds are all it gets");
  assert.equal(rowOf("a").state, "no-help");
  // It did work out that time: the same trouble months later is a new one.
  const well = setup({ rounds: 1, settle: 1, over: async () => over });
  over = true;
  await well.pilot.run();
  for (const things of [[], ["a"]]) { well.world.things = things; well.later(2 * HOUR); await well.pilot.run(); }
  assert.equal(well.world.acts.length, 2);
});

test("an act cut short by a restart: tried again when that is harmless, left for a person when it isn't", async () => {
  for (const outward of [false, true]) {
    const { pilot, world, actions, later, rowOf } = setup({ outward });
    const id = actionId("tidy", "a");
    actions.rows.set(id, { id, job: "tidy", key: "a", title: "Thing a", state: "doing", at: new Date(START).toISOString(), startedAt: new Date(START).toISOString(), tries: 1, nonce: "gone" });
    later(10 * 60_000); await pilot.run();
    assert.equal(world.acts.length, 0, "somebody may still be on it");
    later(16 * 60_000); await pilot.run();
    assert.equal(world.acts.length, outward ? 0 : 1);
    assert.equal(rowOf("a").state, outward ? "unsure" : "done");
  }
});

test("done and still there: said once as not helped, and cleared by itself when it goes away", async () => {
  const { pilot, world, rowOf, later } = setup({ settle: 24 });
  await pilot.run();
  later(23 * HOUR); await pilot.run();
  assert.equal(rowOf("a").state, "done");
  later(2 * HOUR); await pilot.run();
  assert.equal(rowOf("a").state, "no-help");
  assert.equal(world.acts.length, 1);
  world.things = [];
  later(HOUR); await pilot.run();
  assert.equal(rowOf("a").state, "settled");
  assert.deepEqual((await pilot.view(OWNER)).trouble, []);
  // Back months later: a new start.
  world.things = ["a"];
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 2);
  assert.equal(rowOf("a").tries, 1);
});

test("done once is done, for a job that sends something", async () => {
  const { pilot, world, rowOf, later } = setup({ once: true });
  await pilot.run();
  for (let i = 0; i < 5; i += 1) { later(30 * HOUR); await pilot.run(); }
  assert.equal(world.acts.length, 1);
  assert.equal(rowOf("a").state, "done");
  assert.deepEqual((await pilot.view(OWNER)).jobs[0].waiting, []);
});

test("something that waits for the daytime is shown and not done", async () => {
  const { pilot, world, later } = setup({ find: async () => [{ key: "a", title: "A", notNow: world.night }] });
  world.night = true;
  await pilot.run();
  assert.equal(world.acts.length, 0);
  assert.equal((await pilot.view(OWNER)).jobs[0].waiting.length, 1);
  world.night = false;
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 1);
});

test("the switch, the pause and the number: the owner's only, written down, and obeyed at once", async () => {
  const { pilot, world, activity, later, state } = setup({ number: { start: 5, min: 1, max: 9, words: "days" } }, { things: ["a", "b"] });
  for (const [name, ask] of [["turnSwitch", { id: "tidy", on: false }], ["pause", { paused: true }], ["choose", { id: "tidy", number: 3 }], ["goOn", { id: "tidy" }], ["look", { id: "tidy" }], ["press", { id: "tidy", keys: ["a"] }]]) {
    await assert.rejects(pilot[name](HELPER, ask), (e) => e.status === 403, name);
    await assert.rejects(pilot[name](claims("someone@example.com"), ask), (e) => e.status === 403, name);
  }
  await assert.rejects(pilot.choose(OWNER, { id: "tidy", number: 10 }), (e) => e.status === 400);
  await pilot.choose(OWNER, { id: "tidy", number: 3 });
  await pilot.pause(OWNER, { paused: true });
  await pilot.run();
  assert.equal(world.acts.length, 0);
  await pilot.pause(OWNER, { paused: false });
  // Paused half-way through a run: the second thing isn't started.
  world.act = async () => { await state.change(CHOICES, (was) => ({ ...was, paused: { by: "owner@example.com", at: "" } })); return { words: "Did it." }; };
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 1);
  assert.equal(world.acts[0].number, 3);
  await pilot.turnSwitch(OWNER, { id: "tidy", on: false });
  await pilot.turnSwitch(OWNER, { id: "tidy", on: false });
  const said = (await activity.list({ limit: 20 })).map((e) => e.what);
  assert.equal(said.filter((w) => w === "autopilot-off").length, 1);
  for (const what of ["autopilot-number", "autopilot-paused", "autopilot-resumed"]) assert.ok(said.includes(what), what);
  const { jobs: [job], paused } = await pilot.view(OWNER);
  assert.equal(job.on, false);
  assert.equal(job.number.now, 3);
  assert.equal(paused.by, "owner@example.com");
});

test("an act is in the shop's own log too, and a log that can't be written never makes it happen twice", async () => {
  const { pilot, events, later, world } = setup({ find: async () => [{ key: "a", shopId: "kestrel", title: "Kestrel" }] });
  await pilot.run();
  assert.equal(events[0].shopId, "kestrel");
  assert.equal(events[0].by, "autopilot");
  later(HOUR); await pilot.run();
  assert.equal(world.acts.length, 1);
  const broken = setup({ find: async () => [{ key: "a", shopId: "kestrel", title: "Kestrel" }] });
  broken.activity.record = async () => { throw new Error("the log is full"); };
  await broken.pilot.run();
  broken.later(HOUR); await broken.pilot.run();
  assert.equal(broken.world.acts.length, 1);
});

test("a press that goes wrong says why, and a press asks for real keys", async () => {
  const { pilot } = setup({ startsOn: false }, { act: async () => { throw new ControlError(409, "They were paid today."); } });
  await assert.rejects(pilot.press(OWNER, { id: "tidy", keys: ["a"] }), (e) => e.status === 409 && e.message === "They were paid today.");
  for (const keys of [undefined, [], [1], "a"]) await assert.rejects(pilot.press(OWNER, { id: "tidy", keys }), (e) => e.status === 400);
  await assert.rejects(pilot.press(OWNER, { id: "nope", keys: ["a"] }), (e) => e.status === 404);
  await assert.rejects(pilot.seen(OWNER, { action: "../x" }), (e) => e.status === 404);
});

test("who autopilot acts as can never come from a browser, and only autopilot's own files use it", () => {
  assert.equal(adminRoleOf(BY_ITSELF, admins).role, "super-admin");
  for (const copy of [{ ...BY_ITSELF }, JSON.parse(JSON.stringify(BY_ITSELF)), { email: "autopilot", email_verified: true }]) assert.throws(() => adminRoleOf(copy, admins), (e) => e.status === 403 || e.status === 401);
  const root = new URL("../", import.meta.url);
  const may = new Set(["control-room/controlRoom.js", "control-room/autopilot.js", "server/world.js", "walkthrough/world.js"]);
  for (const dir of ["control-room", "server", "walkthrough", "signup", "services/billing", "services/support"]) for (const file of readdirSync(new URL(`${dir}/`, root)).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))) {
    if (readFileSync(new URL(`${dir}/${file}`, root), "utf8").includes("BY_ITSELF")) assert.ok(may.has(`${dir}/${file}`), `${dir}/${file} uses autopilot's own pass`);
  }
});

test("its addresses pass only what was sent on, and the hour is the shop's own", async () => {
  const { pilot } = setup();
  const routes = autopilotRoutes(pilot);
  assert.equal(Object.keys(routes).length, 8);
  assert.equal((await routes["POST /api/control/autopilot/turn"](OWNER, { body: { id: "tidy", on: false } })).jobs[0].on, false);
  await assert.rejects(routes["POST /api/control/autopilot/turn"](OWNER, { body: "x" }), (e) => e.status === 404);
  assert.equal(hourIn(new Date("2026-12-28T15:00:00Z"), "America/Los_Angeles"), 7);
  assert.equal(hourIn(new Date("2026-12-28T15:00:00Z"), "Not/AZone"), 10);
});
