// Starts the update a person asked for in the control room (control-room/sendUpdate.js). Runs as a step of
// .github/workflows/shop-pages.yml, which is already signed in to Google and which GitHub really runs a few times a day.
// With the start key the server presses the button itself, at once, and this finds nothing (githubRuns.js). A look that
// finds nothing asked for reads three records and stops: the update, the monthly restore drill
// (services/health/drillRequest.js) and the other runs the control room can start (githubRuns.js RUNS).
//
// It only presses the button a person used to press: it starts .github/workflows/send-to-shops.yml with the version in
// the request, using that job's own short-lived token (GH_TOKEN). All the checks are that run's own (shared.js).
//
//   GH_TOKEN=… GITHUB_REPOSITORY=owner/name node services/release-runner/run-send-request.js
//
// Safe to run twice, and beside the server: a request is claimed before the button is pressed (pressOnce.js), so it starts
// one run, whoever gets to it first.
import { pathToFileURL } from "node:url";
import { firestoreClient } from "../../clients/firestore.js";
import { firestorePlatformState } from "../../clients/stores.js";
import { SEND_REQUEST, answeredBy } from "../../control-room/sendUpdate.js";
import { releasesPaused } from "../../control-room/runbook.js";
import { DRILL_WORKFLOW, startAskedDrill } from "../health/drillRequest.js";
import { gcloudToken } from "../../release-check/run.js";
import { PLATFORM_PROJECT } from "../../setup/real.js";
import { pressOnce } from "./pressOnce.js";
import { firestoreRegistry } from "../../clients/registry.js";
import { VERSION, startAskedRuns, workflowDispatch } from "./githubRuns.js";

export { workflowDispatch };
export const SEND_WORKFLOW = "send-to-shops.yml";
/** A request nobody picked up for this long is left alone: whoever asked has moved on. */
export const REQUEST_HOURS = 24;

/** Presses the button for a waiting request, once. Returns { started, version?, why?, unsure? }. `releases()`: the recorded runs. */
export async function startAskedUpdate({ state, dispatch, releases = async () => [], now = () => new Date() }) {
  const request = await state.get(SEND_REQUEST);
  if (request?.state !== "waiting") return { started: false, why: "nothing was asked for" };
  const [runs, paused] = await Promise.all([releases(), releasesPaused(state)]);
  const result = await pressOnce({
    change: (fn) => state.change(SEND_REQUEST, fn), now,
    mayStart: (asked) => (!VERSION.test(asked.version ?? "") ? "the request names no version"
      : !(now().getTime() - Date.parse(asked.at) < REQUEST_HOURS * 3_600_000) ? "the request is more than a day old"
        : paused ? "updates are paused"
          // Started by hand on GitHub since it was asked for.
          : answeredBy(runs, asked) ? "it already went out" : null),
    dispatch: (asked) => dispatch({ version: asked.version }),
  });
  return { started: result.started, ...(result.started || result.unsure ? { version: request.version } : {}), ...(result.why ? { why: result.why } : {}), ...(result.unsure ? { unsure: true } : {}) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const firestore = firestoreClient({ fetch: globalThis.fetch, token: gcloudToken, projectId: PLATFORM_PROJECT });
  const state = firestorePlatformState(firestore);
  const releases = () => firestoreRegistry(firestore).listReleases();
  const button = (workflow) => workflowDispatch({ workflow, token: process.env.GH_TOKEN, repository: process.env.GITHUB_REPOSITORY });
  // One that can't be started never holds back the other.
  for (const [name, start] of [
    ["The update", () => startAskedUpdate({ state, releases, dispatch: button(SEND_WORKFLOW) })],
    ["The restore drill", () => startAskedDrill({ state, dispatch: button(DRILL_WORKFLOW) })],
  ]) {
    try {
      const result = await start();
      if (result.unsure) process.exitCode = 1;
      console.log(`${name}: ${result.started ? `started${result.version ? `, ${result.version} to every shop` : ""}` : result.why}.`);
    } catch (error) {
      console.error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
  try {
    const { started, unsure, left, problems } = await startAskedRuns({ state, releases, paused: () => releasesPaused(state), start: (workflow, inputs) => button(workflow)(inputs) });
    console.log(`Other runs asked for: ${started.length ? `started ${started.join(", ")}` : "none started"}.`);
    for (const line of left) console.log(line);
    for (const id of unsure) { console.error(`${id}: GitHub gave no clear answer, so it may have started`); process.exitCode = 1; }
    for (const problem of problems) { console.error(problem); process.exitCode = 1; }
  } catch (error) {
    console.error(`Other runs asked for: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
