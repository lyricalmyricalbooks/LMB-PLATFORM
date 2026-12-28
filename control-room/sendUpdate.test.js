// Sending the next update from the control room (sendUpdate.js), and the step that starts it
// (services/release-runner/run-send-request.js): only what passed on the test shops, once, and it can be taken back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeRegistry } from "../setup/fakes.js";
import { startAskedUpdate, workflowDispatch } from "../services/release-runner/run-send-request.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { SEND_REQUEST, createSendUpdate, nextUpdate } from "./sendUpdate.js";
import { updateSteps } from "./ui/runUi.js";

const NOW = new Date("2026-12-22T15:00:00Z");
const admin = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) };
const run = (version, at, statuses, more = {}) => ({ kind: "shared-release", version, runId: `${version}-${at}`, startedAt: at, finishedAt: at, ok: true, projects: statuses.map((status) => (typeof status === "string" ? { status } : status)), ...more });
const RUNS = [
  run("1.2.1", "2026-12-01T10:00:00Z", ["shipped", "shipped"]),
  run("1.2.2", "2026-12-08T10:00:00Z", ["shipped", "shipped"], { notes: [{ id: "old", date: "2026-12-07", title: "Old news" }] }),
  run("1.2.3", "2026-12-20T10:00:00Z", ["shipped"], { notes: [{ id: "new", date: "2026-12-19", title: "Something new" }, { id: "old", date: "2026-12-07", title: "Old news" }] }),
];
const at = (more = {}) => nextUpdate({ runs: RUNS, now: NOW, ...more });
async function room({ runs = RUNS, now = () => NOW } = {}) {
  const registry = fakeRegistry();
  for (const r of runs) await registry.recordRelease(r);
  const platformState = fakePlatformState();
  const activity = fakeActivity();
  return { platformState, activity, desk: createSendUpdate({ admins: ["admin@example.com"], registry, platformState, activity, now }) };
}

test("the next update is what the test shops wear, with only the lines shops don't have yet", () => {
  const view = at();
  assert.deepEqual([view.test.version, view.test.passed, view.live.version, view.before.version], ["1.2.3", true, "1.2.2", "1.2.1"]);
  assert.deepEqual(view.notes, [{ id: "new", date: "2026-12-19", title: "Something new" }]);
  assert.deepEqual([view.fresh, view.canSend, view.canGoBack], [true, true, true]);
  assert.deepEqual(updateSteps(view).map(([, state]) => state), ["done", "done", "done", "next"]);
});

test("it can't be sent when it failed, waits for a test purchase, is paused, or everyone has it", () => {
  const with3 = (projects, more) => at({ runs: [...RUNS.slice(0, 2), run("1.2.3", "2026-12-20T10:00:00Z", projects, more)] });
  assert.match(with3([{ status: "kept-check-failed", error: "checkout" }], { ok: false }).why, /didn’t pass/);
  assert.match(with3([{ status: "shipped", waiting: "a card" }]).why, /test purchase/);
  assert.match(at({ paused: { by: "x" } }).why, /paused/);
  assert.match(at({ runs: RUNS.slice(0, 2) }).why, /already has the newest/);
  assert.match(at({ hasShops: false }).why, /no open shops/);
  assert.match(at({ runs: [] }).why, /Nothing has reached/);
});

test("saying yes keeps one request, records who asked, and refuses a second or an older one", async () => {
  const { desk, platformState, activity } = await room();
  await assert.rejects(desk.send({ uid: "x", email: "someone@example.com", email_verified: true }, { version: "1.2.3" }), { status: 403 });
  await assert.rejects(desk.send(admin, { version: "1.2.2" }), /newer update arrived/);
  const view = await desk.send(admin, { version: "1.2.3" });
  assert.deepEqual([view.sending.state, view.sending.version, view.canSend], ["waiting", "1.2.3", false]);
  assert.equal(platformState.docs.get(SEND_REQUEST).by, "admin@example.com");
  await assert.rejects(desk.send(admin, { version: "1.2.3" }), /already on its way/);
  assert.ok([...activity.rows.values()].some((e) => e.what === "update-send-asked"));
});

test("going back asks for the version before, by its number", async () => {
  const { desk, platformState } = await room();
  const { before } = await desk.view(admin);
  await assert.rejects(desk.send(admin, { version: "1.2.3", back: true }), { status: 409 });
  await desk.send(admin, { version: before.version, back: true });
  assert.deepEqual([platformState.docs.get(SEND_REQUEST).version, platformState.docs.get(SEND_REQUEST).back], ["1.2.1", true]);
});

test("after going back, 'back' never points at the one just left", () => {
  const view = at({ runs: [...RUNS, run("1.2.1", "2026-12-21T10:00:00Z", ["shipped", "shipped"])] });
  assert.equal(view.live.version, "1.2.1");
  assert.equal(view.before, null);
});

test("it can be taken back until it starts", async () => {
  const { desk, platformState } = await room();
  const { sending } = await desk.send(admin, { version: "1.2.3" });
  await assert.rejects(desk.cancel(admin, { id: "another" }), { status: 409 });
  assert.equal((await desk.cancel(admin, { id: sending.id })).sending, null);
  const again = await desk.send(admin, { version: "1.2.3" });
  await startAskedUpdate({ state: platformState, dispatch: async () => {}, now: () => NOW });
  await assert.rejects(desk.cancel(admin, { id: again.sending.id }), /already started/);
});

test("a started update ends as done, failed or, when nothing reports back, lost", () => {
  const request = { id: "r", version: "1.2.3", at: "2026-12-22T09:00:00Z", startedAt: "2026-12-22T09:10:00Z", state: "started" };
  const after = (projects, more) => [...RUNS, run("1.2.3", "2026-12-22T09:15:00Z", projects, more)];
  assert.equal(at({ runs: after(["already-on", "shipped"]), request }).sending.state, "done");
  const failed = at({ runs: after(["rolled-back", "not-run"], { ok: false, error: "a check failed" }), request }).sending;
  assert.deepEqual([failed.state, failed.untouched, failed.error], ["failed", true, "a check failed"]);
  assert.equal(at({ request }).sending.state, "lost");
  assert.equal(at({ request: { ...request, at: "2026-12-22T14:50:00Z", startedAt: "2026-12-22T14:55:00Z" } }).sending.state, "started");
});

test("the step presses the button once, for a real version, and not when paused or a day late", async () => {
  const pressed = [];
  const dispatch = async (input) => void pressed.push(input);
  const start = async (request, docs = {}) => {
    const state = fakePlatformState();
    if (request) await state.set(SEND_REQUEST, request);
    for (const [name, value] of Object.entries(docs)) await state.set(name, value);
    return { result: await startAskedUpdate({ state, dispatch, now: () => NOW }), state };
  };
  const waiting = { id: "r", version: "1.2.3-gabc", at: "2026-12-22T14:55:00Z", state: "waiting" };
  assert.equal((await start(null)).result.started, false);
  assert.equal((await start({ ...waiting, version: "1.2.3; rm -rf /" })).result.started, false);
  assert.equal((await start({ ...waiting, at: "2026-12-20T14:55:00Z" })).result.started, false);
  assert.deepEqual(pressed, []);
  const { result, state } = await start(waiting);
  assert.deepEqual([result, pressed], [{ started: true, version: "1.2.3-gabc" }, [{ version: "1.2.3-gabc" }]]);
  assert.equal((await startAskedUpdate({ state, dispatch, now: () => NOW })).started, false, "a second look finds it started");
  assert.equal(pressed.length, 1);
});

test("a button that can't be pressed leaves the request waiting for the next look", async () => {
  const state = fakePlatformState();
  await state.set(SEND_REQUEST, { id: "r", version: "1.2.3", at: "2026-12-22T14:55:00Z", state: "waiting" });
  await assert.rejects(startAskedUpdate({ state, now: () => NOW, dispatch: workflowDispatch({ workflow: "send-to-shops.yml", token: "t", repository: "o/r", fetch: async () => ({ ok: false, status: 403 }) }) }), /403/);
  assert.equal(state.docs.get(SEND_REQUEST).state, "waiting");
  let sent = null;
  await workflowDispatch({ workflow: "send-to-shops.yml", token: "t", repository: "o/r", fetch: async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return { ok: true }; } })({ version: "1.2.3" });
  assert.deepEqual(sent, { url: "https://api.github.com/repos/o/r/actions/workflows/send-to-shops.yml/dispatches", body: { ref: "main", inputs: { version: "1.2.3" } } });
  assert.throws(() => workflowDispatch({ workflow: "send-to-shops.yml", token: "", repository: "o/r" }), /needed/);
});

test("two presses at the same moment, or a press and the scheduled look, send one update", async () => {
  const { platformState } = await room();
  const registry = fakeRegistry();
  for (const r of RUNS) await registry.recordRelease(r);
  const pressed = [];
  const dispatch = async (inputs) => { await new Promise((done) => setTimeout(done, 5)); pressed.push(inputs.version); };
  const look = () => startAskedUpdate({ state: platformState, dispatch, now: () => NOW });
  const desk = createSendUpdate({ admins: ["admin@example.com"], registry, platformState, now: () => NOW, atOnce: () => true, startNow: look });
  const presses = await Promise.allSettled([desk.send(admin, { version: "1.2.3" }), desk.send(admin, { version: "1.2.3" }), look()]);
  assert.deepEqual(pressed, ["1.2.3"]);
  assert.equal(presses.filter((p) => p.status === "rejected").length, 1);
  assert.equal(platformState.docs.get(SEND_REQUEST).state, "started");
});

test("a refused start waits and says why; no clear answer is never pressed again", async () => {
  const start = async (error) => {
    const { platformState } = await room();
    const registry = fakeRegistry();
    for (const r of RUNS) await registry.recordRelease(r);
    const press = () => startAskedUpdate({ state: platformState, dispatch: async () => { throw error; }, now: () => NOW });
    const desk = createSendUpdate({ admins: ["admin@example.com"], registry, platformState, now: () => NOW, atOnce: () => true, startNow: press });
    return { answer: await desk.send(admin, { version: "1.2.3" }), again: () => startAskedUpdate({ state: platformState, dispatch: async () => "pressed", now: () => NOW }) };
  };
  const refused = await start(Object.assign(new Error("401"), { status: 401, refused: true }));
  assert.match(refused.answer.slow, /start key/);
  assert.equal(refused.answer.sending.state, "waiting");
  assert.equal((await refused.again()).started, true);
  const unclear = await start(new Error("fetch failed"));
  assert.deepEqual([unclear.answer.slow, unclear.answer.sending.state], [null, "unsure"]);
  assert.equal((await unclear.again()).started, false);
});

test("started by hand on GitHub meanwhile: the request is answered, and never goes out again", async () => {
  const request = { id: "r", version: "1.2.3", at: "2026-12-22T14:00:00Z", state: "waiting" };
  const byHand = run("1.2.3", "2026-12-22T14:20:00Z", ["shipped", "shipped"]);
  assert.equal(at({ runs: [...RUNS, byHand], request }).sending.state, "done");
  const state = fakePlatformState();
  await state.set(SEND_REQUEST, request);
  const result = await startAskedUpdate({ state, releases: async () => [byHand], now: () => NOW, dispatch: async () => assert.fail("not sent twice") });
  assert.match(result.why, /already went out/);
});

test("test shops that were taken back are never offered to every shop", () => {
  const back = at({ runs: [...RUNS, run("1.2.3", "2026-12-21T10:00:00Z", ["shipped", "shipped"]), run("1.2.2", "2026-12-22T10:00:00Z", ["shipped"])] });
  assert.deepEqual([back.test.version, back.live.version, back.behind, back.fresh, back.canSend], ["1.2.2", "1.2.3", true, false, false]);
});

test("an update that was asked for once is marked, taken back or failed on the shops alike, so nothing sends it again by itself", () => {
  assert.equal(at().askedBefore, false);
  assert.equal(at({ request: { id: "r", version: "1.2.3", state: "cancelled", at: "2026-12-21T10:00:00Z" } }).askedBefore, true);
  assert.equal(at({ request: { id: "r", version: "1.2.2", state: "cancelled", at: "2026-12-08T10:00:00Z" } }).askedBefore, false);
  const failed = at({ runs: [...RUNS, run("1.2.3", "2026-12-21T10:00:00Z", ["already-on", "failed"], { ok: false })] });
  assert.deepEqual([failed.canSend, failed.askedBefore], [true, true], "a person still may");
});
