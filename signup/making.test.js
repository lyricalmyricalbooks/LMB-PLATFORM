import { test } from "node:test";
import assert from "node:assert/strict";
import { STEP_WORDS } from "./shopMaker.js";
import { MAKING_ROWS, SLOW_QUEUE_MS, SLOW_WORDS, makingView } from "./making.js";

const states = (view) => view.rows.map((r) => r.state);

test("a queued store waits on every row", () => {
  const view = makingView({ status: "opening", shopStatus: "queued", making: { status: "queued", done: 0, total: 20 } });
  assert.deepEqual(states(view), ["waiting", "waiting", "waiting"]);
  assert.equal(view.phase, "queued");
  assert.equal(view.percent, 4);
});

test("the rows follow the shop maker's steps, one working at a time", () => {
  assert.deepEqual(states(makingView({ status: "opening", making: { status: "making", done: 3, total: 20 } })), ["working", "waiting", "waiting"]);
  assert.deepEqual(states(makingView({ status: "opening", making: { status: "making", done: 9, total: 20 } })), ["done", "working", "waiting"]);
  const late = makingView({ status: "opening", making: { status: "making", done: 17, total: 20 } });
  assert.deepEqual(states(late), ["done", "done", "working"]);
  assert.equal(late.percent, 85);
  assert.equal(late.phase, "making");
});

test("ready: every row done, the bar full and the way in", () => {
  const view = makingView({ status: "open", openUrl: "https://moth.example/admin", making: { status: "ready", done: 20, total: 20 } });
  assert.deepEqual(states(view), ["done", "done", "done"]);
  assert.equal(view.percent, 100);
  assert.equal(view.openUrl, "https://moth.example/admin");
});

test("a stop shows the shop maker's own words and Try again only when it can", () => {
  const view = makingView({ status: "opening", making: { status: "waiting", done: 5, total: 20, message: "We couldn't finish it.", canRetry: true } });
  assert.equal(view.phase, "stuck");
  assert.equal(view.message, "We couldn't finish it.");
  assert.ok(view.canRetry);
  assert.deepEqual(states(view), ["waiting", "waiting", "waiting"]);
});

test("the rows' thresholds are real shop maker steps", () => {
  assert.equal(Object.keys(STEP_WORDS).length, 20);
  for (const row of MAKING_ROWS) if (Number.isFinite(row.doneAt)) assert.ok(STEP_WORDS[row.doneAt], row.id);
  assert.match(STEP_WORDS[9], /pages online/);
});

test("a store still in line after a minute and a half says so and offers Try again", () => {
  const openedAt = "2026-12-03T23:00:00.000Z";
  const press = { status: "opening", openedAt, making: { status: "queued", done: 0, total: 11 } };
  const fresh = makingView(press, Date.parse(openedAt) + 10_000);
  assert.equal(fresh.phase, "queued");
  assert.equal(fresh.canRetry, false);
  const slow = makingView(press, Date.parse(openedAt) + SLOW_QUEUE_MS + 1);
  assert.equal(slow.phase, "stuck");
  assert.equal(slow.message, SLOW_WORDS);
  assert.ok(slow.canRetry);
});

test("stores not being made yet: saved, nothing moving, the server's words", () => {
  const view = makingView({ status: "opening", openedAt: "2026-12-01T00:00:00.000Z", making: { status: "soon", done: 0, total: 20, message: "Saved." } }, Date.parse("2026-12-03T00:00:00.000Z"));
  assert.equal(view.phase, "soon");
  assert.equal(view.percent, 0);
  assert.equal(view.message, "Saved.");
  assert.equal(view.canRetry, false);
});

test("the overlay looks often while the store is made, then less, and stops when it is ready or saved for later", async () => {
  const { nextCheckMs } = await import("./making.js");
  assert.equal(nextCheckMs({ phase: "making" }, 0), 2_000);
  assert.equal(nextCheckMs({ phase: "queued" }, 14), 2_000);
  assert.equal(nextCheckMs({ phase: "making" }, 15), 5_000);
  assert.equal(nextCheckMs({ phase: "making" }, 40), 15_000);
  assert.equal(nextCheckMs({ phase: "stuck" }, 0), 30_000);
  assert.equal(nextCheckMs({ phase: "ready" }, 3), null);
  assert.equal(nextCheckMs({ phase: "soon" }, 3), null);
  assert.equal(nextCheckMs({ phase: "securing" }, 0), 15_000);
});

test("securing-address shows calm securing phase and staleMaking triggers retry", () => {
  const securing = makingView({
    status: "opening",
    making: { status: "waiting", waitingReason: "securing-address", done: 8, total: 11, message: "Securing web address." },
  });
  assert.equal(securing.phase, "securing");
  assert.equal(securing.canRetry, false);

  const stale = makingView({
    status: "opening",
    making: { status: "making", staleMaking: true, done: 4, total: 11 },
  });
  assert.equal(stale.phase, "stuck");
  assert.equal(stale.slow, true);
  assert.equal(stale.canRetry, true);
});

test("a store let in from the line no longer says it is next in line", () => {
  const openedAt = "2026-12-01T12:00:00.000Z";
  const press = { status: "opening", openedAt, shopStatus: "in-line", shopMessage: "You're next in line." };
  const nextDay = Date.parse(openedAt) + 86_400_000;
  assert.equal(makingView({ ...press, making: { status: "in-line", done: 0, total: 11 } }, nextDay).message, "You're next in line.");
  assert.equal(makingView({ ...press, making: { status: "making", done: 3, total: 11 } }, nextDay).message, "");
  assert.equal(makingView({ ...press, making: { status: "queued", done: 0, total: 11 } }, nextDay).message, SLOW_WORDS);
  assert.equal(makingView({ ...press, making: { status: "making", staleMaking: true, canRetry: true, done: 3, total: 11 } }, nextDay).message, SLOW_WORDS);
});
