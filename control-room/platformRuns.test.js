import test from "node:test";
import assert from "node:assert/strict";
import { fakePlatformState } from "./fakes.js";
import { RUNS, RUN_REQUESTS, githubRuns, inputsOf, startAskedRuns, workflowDispatch } from "../services/release-runner/githubRuns.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { createPlatformRuns, earlierVersions, platformRunRoutes, runView } from "./platformRuns.js";

const NOW = new Date("2026-12-28T15:00:00Z");
const ADMIN = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: NOW.getTime() / 1000 - 60 };
const STRANGER = { ...ADMIN, email: "someone@example.com" };
const release = (version, hour, extra = {}) => ({ kind: "shared-release", version, ok: true, startedAt: `2026-12-27T${hour}:00:00Z`, finishedAt: `2026-12-27T${hour}:20:00Z`, projects: [{ status: "shipped" }], notes: [], ...extra });
const RELEASES = [release("1.2.13-gccccccc", "18"), release("1.2.12-gbbbbbbb", "12"), release("1.2.11-gaaaaaaa", "10", { ok: false }), release("1.2.10-g0000000", "08")];
const run = (state, startedAt, id = 1) => ({ id, number: id, title: "Merge pull request #1", url: "https://github.com/x", startedAt, finishedAt: state === "running" ? null : startedAt, state });

function desk({ canStart = false, start = async () => {}, latest = {}, now = () => NOW } = {}) {
  const state = fakePlatformState();
  const log = [];
  const started = [];
  const made = createPlatformRuns({
    admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), state, now,
    github: { canStart, start: async (...a) => { started.push(a); await start(...a); }, latest: async (workflow) => (workflow in latest ? latest[workflow] : []) },
    registry: { listReleases: async () => RELEASES }, activity: { record: async (entry) => { log.push(entry); } },
  });
  return { made, state, log, started };
}

test("only an owner may see or start the platform's own runs", async () => {
  const { made, started, state } = desk({ canStart: true });
  const routes = platformRunRoutes(made);
  for (const call of Object.values(routes)) await assert.rejects(async () => call(STRANGER, { body: { id: "platform" } }), { status: 403 });
  assert.deepEqual([started, state.docs.has(RUN_REQUESTS)], [[], false]);
});

test("with the start key a run starts at once, on the workflow its row names, and the log says who", async () => {
  const { made, log, started, state } = desk({ canStart: true });
  const answer = await made.start(ADMIN, { id: "platform" });
  assert.deepEqual(started, [["deploy.yml", {}]]);
  assert.equal(answer.slow, null);
  assert.equal(answer.runs.find((r) => r.id === "platform").state, "running", "it shows as on its way before GitHub lists it");
  assert.equal(state.docs.get(RUN_REQUESTS).items.platform.state, "started");
  assert.deepEqual(log.map((e) => [e.by, e.what]), [["admin@example.com", "run-asked"]]);
  await assert.rejects(made.start(ADMIN, { id: "platform" }), { status: 409 });
  assert.equal(started.length, 1, "a second press starts nothing");
});

test("nothing outside the list can be started, and a version only when it ran well on the test shops", async () => {
  const { made, started } = desk({ canStart: true });
  for (const id of ["send-to-shops.yml", "constructor", "", null]) await assert.rejects(made.start(ADMIN, { id }), { status: 400 });
  for (const version of ["1.2.11-gaaaaaaa", "1.2.13-gccccccc", "9.9.9", "1; rm -rf /"]) await assert.rejects(made.start(ADMIN, { id: "test-shops", version }), { status: 409 });
  await assert.rejects(made.start(ADMIN, { id: "platform", version: "1.2.12-gbbbbbbb" }), { status: 409 });
  assert.deepEqual(started, []);
  await made.start(ADMIN, { id: "test-shops", version: "1.2.12-gbbbbbbb" });
  assert.deepEqual(started, [["update-test-shop.yml", { go_back_to: "1.2.12-gbbbbbbb" }]]);
  assert.throws(() => inputsOf("platform", { version: "1.2.3" }), /can't be sent/);
});

test("the versions to go back to leave out the one worn now, a failed one and anything else", () => {
  assert.deepEqual(earlierVersions(RELEASES).map((v) => v.version), ["1.2.12-gbbbbbbb", "1.2.10-g0000000"]);
  assert.deepEqual(earlierVersions([{ kind: "other", version: "1.0.0", ok: true }]), []);
});

test("without the key it waits, can be taken back once, and the job that looks presses the button", async () => {
  const { made, state, log, started } = desk();
  const answer = await made.start(ADMIN, { id: "make-test-shops" });
  assert.deepEqual([answer.atOnce, answer.slow, answer.runs.find((r) => r.id === "make-test-shops").state, started], [false, null, "waiting", []]);
  await made.cancel(ADMIN, { id: "make-test-shops" });
  await assert.rejects(made.cancel(ADMIN, { id: "make-test-shops" }), { status: 409 });
  const pressed = [];
  const look = () => startAskedRuns({ state, now: () => NOW, start: async (...a) => { pressed.push(a); } });
  assert.deepEqual((await look()).started, []);
  await made.start(ADMIN, { id: "test-shops", version: "1.2.10-g0000000" });
  assert.deepEqual((await look()).started, ["test-shops"]);
  assert.deepEqual((await look()).started, [], "a second look starts nothing");
  assert.deepEqual(pressed, [["update-test-shop.yml", { go_back_to: "1.2.10-g0000000" }]]);
  assert.deepEqual(log.map((e) => e.what), ["run-asked", "run-cancelled", "run-back-asked"]);
});

test("a request nobody picked up for a day, a run that isn't on the list and a version that isn't one are left alone", async () => {
  const state = fakePlatformState();
  const waiting = { id: "r", at: "2026-12-28T14:00:00Z", state: "waiting" };
  await state.set(RUN_REQUESTS, { items: { platform: { ...waiting, at: "2026-12-27T14:00:00Z" }, "send-to-shops": waiting, "test-shops": { ...waiting, version: "$(rm)" }, "make-test-shops": waiting } });
  const pressed = [];
  const { started, problems, left } = await startAskedRuns({ state, now: () => NOW, start: async (w) => { pressed.push(w); } });
  assert.deepEqual([started, pressed, problems, left.length], [["make-test-shops"], ["test-shop.yml"], [], 2], "one that can't start never holds back another");
});

test("when GitHub refuses the key the request still waits, and the page says why", async () => {
  const refused = desk({ canStart: true, start: async () => { throw Object.assign(new Error("GitHub answered 401"), { status: 401, refused: true }); } });
  const answer = await refused.made.start(ADMIN, { id: "platform" });
  assert.match(answer.slow, /start key/);
  assert.equal(answer.runs.find((r) => r.id === "platform").state, "waiting");
  const down = desk({ canStart: true, start: async () => { throw new Error("fetch failed"); } });
  const unclear = await down.made.start(ADMIN, { id: "platform" });
  assert.deepEqual([unclear.slow, unclear.runs.find((r) => r.id === "platform").state], [null, "unsure"]);
  assert.deepEqual((await startAskedRuns({ state: down.state, now: () => NOW, start: async () => assert.fail("not pressed again") })).started, [], "it may have started, so nothing presses it again");
});

test("how a run stands: replaced ones don't count, a stopped one keeps the last that worked, unread is never called fine", () => {
  const at = (h) => `2026-12-28T${h}:00:00Z`;
  assert.equal(runView({ id: "platform", runs: null, now: NOW }).known, false);
  const seen = runView({ id: "platform", runs: [run("replaced", at("14"), 3), run("stopped", at("13"), 2), run("worked", at("12"), 1)], now: NOW });
  assert.deepEqual([seen.state, seen.last.id, seen.lastWorked.id], ["stopped", 2, 1]);
  const running = runView({ id: "platform", runs: [run("running", at("14"), 4), run("worked", at("12"), 1)], now: NOW });
  assert.deepEqual([running.state, running.running.id, running.lastWorked], ["running", 4, null]);
  const stale = runView({ id: "platform", runs: [run("worked", at("12"))], request: { state: "started", at: at("13"), startedAt: at("13") }, now: NOW });
  assert.equal(stale.state, "worked", "a start GitHub never listed doesn't show as running for ever");
});

test("Today hears of a stopped platform update and a request left waiting, and never waits or breaks on GitHub", async () => {
  const stopped = desk({ latest: { "deploy.yml": [run("stopped", "2026-12-28T13:00:00Z")] } });
  assert.deepEqual((await stopped.made.needs()).map((n) => n.what), ["stopped"]);
  await stopped.state.set(RUN_REQUESTS, { items: { "test-shops": { id: "r", state: "waiting", at: "2026-12-28T04:00:00Z" } } });
  assert.deepEqual((await stopped.made.needs()).map((n) => n.what), ["stopped", "waiting"]);
  const slow = createPlatformRuns({ admins: { has: () => true }, state: fakePlatformState(), registry: {}, now: () => NOW, github: { canStart: false, latest: () => new Promise((done) => setTimeout(done, 3000, []).unref()) } });
  const before = Date.now();
  assert.deepEqual(await slow.needs(), []);
  assert.ok(Date.now() - before < 2500);
  assert.deepEqual(await createPlatformRuns({ admins: {}, state: { get: async () => { throw new Error("down"); } }, registry: {}, github: { latest: async () => [] } }).needs(), []);
});

test("GitHub is asked with the key only when there is one, its answers are kept, and the key never shows", async () => {
  const asked = [];
  let clock = 0;
  const fetch = async (url, init) => { asked.push([url, init.headers.Authorization ?? null, init.method ?? "GET"]); return { ok: true, json: async () => ({ workflow_runs: [{ id: 5, run_number: 9, display_title: "x", html_url: "u", status: "completed", conclusion: "failure", run_started_at: "a", updated_at: "b" }] }) }; };
  const open = githubRuns({ fetch, now: () => clock });
  assert.equal((await open.latest("deploy.yml"))[0].state, "stopped");
  clock = 5 * 60_000;
  await open.latest("deploy.yml");
  assert.deepEqual([asked.length, asked[0][1], open.canStart], [1, null, false]);
  await assert.rejects(open.start("deploy.yml"), /no key/);
  const keyed = githubRuns({ fetch, key: " made-up \n", now: () => clock });
  await keyed.latest("deploy.yml");
  await keyed.start("deploy.yml", {});
  await keyed.latest("deploy.yml");
  assert.deepEqual(asked.slice(1).map((a) => [a[1], a[2]]), [["Bearer made-up", "GET"], ["Bearer made-up", "POST"], ["Bearer made-up", "GET"]], "a start makes the next look a fresh one");
  assert.ok(!JSON.stringify(keyed).includes("made-up"));
  const broken = githubRuns({ fetch: async () => ({ ok: false, status: 500 }) });
  assert.equal(await broken.latest("deploy.yml"), null);
  assert.deepEqual(Object.values(RUNS).map((r) => r.workflow), ["deploy.yml", "update-test-shop.yml", "test-shop.yml"], "an update to real shops keeps its own page and rules");
});

test("two presses, or a press and the scheduled look, start one run; two different ones both keep theirs", async () => {
  const slowStart = () => new Promise((done) => setTimeout(done, 5));
  const keyed = desk({ canStart: true, start: slowStart });
  const presses = await Promise.allSettled([keyed.made.start(ADMIN, { id: "platform" }), keyed.made.start(ADMIN, { id: "platform" }), startAskedRuns({ state: keyed.state, now: () => NOW, start: async (...a) => { keyed.started.push(a); } })]);
  assert.equal(keyed.started.length, 1);
  assert.equal(presses.filter((p) => p.status === "rejected").length, 1);
  const { made, state } = desk();
  await Promise.all([made.start(ADMIN, { id: "platform" }), made.start(ADMIN, { id: "make-test-shops" })]);
  assert.deepEqual(Object.keys(state.docs.get(RUN_REQUESTS).items).sort(), ["make-test-shops", "platform"]);
  const pressed = [];
  const look = () => startAskedRuns({ state, now: () => NOW, start: async (w) => { await slowStart(); pressed.push(w); } });
  await Promise.all([look(), look()]);
  assert.deepEqual(pressed.sort(), ["deploy.yml", "test-shop.yml"]);
});

test("going back is dropped once something newer reached the test shops, and waits while updates are paused", async () => {
  const { made, state } = desk();
  await made.start(ADMIN, { id: "test-shops", version: "1.2.12-gbbbbbbb" });
  const press = (more) => startAskedRuns({ state, now: () => NOW, start: async () => assert.fail("not pressed"), ...more });
  assert.match((await press({ releases: async () => [{ ...release("1.2.14-gddddddd", "20"), startedAt: "2026-12-28T15:30:00Z" }] })).left[0], /newer update/);
  assert.match((await press({ paused: async () => true })).left[0], /paused/);
  await made.cancel(ADMIN, { id: "test-shops" });
  await state.set("releasePause", { paused: true });
  await assert.rejects(made.start(ADMIN, { id: "test-shops" }), /paused/);
  assert.equal((await made.view(ADMIN)).paused, true);
});

test("a key that ran out is noticed, the runs are read without it, and the page stops promising seconds", async () => {
  let clock = 0;
  const fetch = async (url, init) => (init.headers.Authorization ? { ok: false, status: 401 } : { ok: true, json: async () => ({ workflow_runs: [] }) });
  const github = githubRuns({ fetch, key: "made-up", now: () => clock });
  assert.deepEqual([github.canStart, await github.latest("deploy.yml"), github.canStart, github.keyRanOut], [true, [], false, true]);
  clock = 11 * 60_000;
  assert.equal(github.canStart, true, "it is tried again later: he may have made a new one");
  await assert.rejects(github.start("deploy.yml"), { refused: true });
  assert.equal(github.canStart, false);
});

test("a start that hangs is given up on, and is not called refused", async () => {
  await assert.rejects(workflowDispatch({ workflow: "deploy.yml", token: "t", repository: "o/r", waitMs: 20, fetch: () => new Promise(() => {}) })(), (error) => /in time/.test(error.message) && error.refused !== true);
});
