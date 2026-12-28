import { test } from "node:test";
import assert from "node:assert/strict";
import { fakePlatformState } from "../../control-room/fakes.js";
import { DRILL_REQUEST, DRILL_WORKFLOW, askForDrill, startAskedDrill } from "./drillRequest.js";
import { workflowDispatch } from "../release-runner/run-send-request.js";

const at = (iso) => () => new Date(iso);

test("asked for once, started once, by pressing the restore-drill button", async () => {
  const state = fakePlatformState();
  const pressed = [];
  const dispatch = workflowDispatch({ workflow: DRILL_WORKFLOW, token: "t", repository: "o/r", fetch: async (url, init) => { pressed.push([url, JSON.parse(init.body)]); return { ok: true }; } });
  assert.equal((await startAskedDrill({ state, dispatch })).started, false);
  await askForDrill({ state, now: at("2027-01-01T09:00:00Z") });
  const { id } = state.docs.get(DRILL_REQUEST);
  await askForDrill({ state, now: at("2027-01-01T10:00:00Z") });
  assert.equal(state.docs.get(DRILL_REQUEST).id, id, "a second ask changes nothing");
  const now = at("2027-01-01T15:00:00Z");
  assert.equal((await startAskedDrill({ state, dispatch, now })).started, true);
  assert.equal((await startAskedDrill({ state, dispatch, now })).started, false);
  assert.deepEqual(pressed, [["https://api.github.com/repos/o/r/actions/workflows/shared-system.yml/dispatches", { ref: "main", inputs: { job: "restore-drill" } }]]);
});

test("a button that can't be pressed leaves it waiting, and an old request is left alone", async () => {
  const state = fakePlatformState();
  await askForDrill({ state, now: at("2027-01-01T09:00:00Z") });
  await assert.rejects(startAskedDrill({ state, now: at("2027-01-01T10:00:00Z"), dispatch: async () => { throw Object.assign(new Error("403"), { refused: true }); } }), /403/);
  assert.equal(state.docs.get(DRILL_REQUEST).state, "waiting");
  assert.equal((await startAskedDrill({ state, now: at("2027-01-20T10:00:00Z"), dispatch: async () => assert.fail("not pressed") })).started, false);
});
