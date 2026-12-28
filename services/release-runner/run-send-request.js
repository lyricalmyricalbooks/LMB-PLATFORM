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
// Safe to run twice: the button is pressed first and the request marked after, so a request whose mark was lost is sent
// again, and a version every shop already has is left alone (shared.js "already-on").
import { pathToFileURL } from "node:url";
import { firestoreClient } from "../../clients/firestore.js";
import { firestorePlatformState } from "../../clients/stores.js";
import { SEND_REQUEST } from "../../control-room/sendUpdate.js";
import { releasesPaused } from "../../control-room/runbook.js";
import { DRILL_WORKFLOW, startAskedDrill } from "../health/drillRequest.js";
import { gcloudToken } from "../../release-check/run.js";
import { PLATFORM_PROJECT } from "../../setup/real.js";
import { VERSION, startAskedRuns, workflowDispatch } from "./githubRuns.js";

export { workflowDispatch };
export const SEND_WORKFLOW = "send-to-shops.yml";
/** A request nobody picked up for this long is left alone: whoever asked has moved on. */
export const REQUEST_HOURS = 24;

/** Presses the button for a waiting request. Returns { started, version? , why? }. */
export async function startAskedUpdate({ state, dispatch, now = () => new Date() }) {
  const request = await state.get(SEND_REQUEST);
  if (request?.state !== "waiting") return { started: false, why: "nothing was asked for" };
  if (!VERSION.test(request.version ?? "")) return { started: false, why: "the request names no version" };
  if (!(now().getTime() - Date.parse(request.at) < REQUEST_HOURS * 3_600_000)) return { started: false, why: "the request is more than a day old" };
  if (await releasesPaused(state)) return { started: false, why: "updates are paused" };
  await dispatch({ version: request.version });
  const latest = await state.get(SEND_REQUEST);
  if (latest?.id === request.id) await state.set(SEND_REQUEST, { ...request, state: "started", startedAt: now().toISOString() });
  return { started: true, version: request.version };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const state = firestorePlatformState(firestoreClient({ fetch: globalThis.fetch, token: gcloudToken, projectId: PLATFORM_PROJECT }));
  const button = (workflow) => workflowDispatch({ workflow, token: process.env.GH_TOKEN, repository: process.env.GITHUB_REPOSITORY });
  // One that can't be started never holds back the other.
  for (const [name, start] of [
    ["The update", () => startAskedUpdate({ state, dispatch: button(SEND_WORKFLOW) })],
    ["The restore drill", () => startAskedDrill({ state, dispatch: button(DRILL_WORKFLOW) })],
  ]) {
    try {
      const result = await start();
      console.log(`${name}: ${result.started ? `started${result.version ? `, ${result.version} to every shop` : ""}` : result.why}.`);
    } catch (error) {
      console.error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
  try {
    const { started, problems } = await startAskedRuns({ state, start: (workflow, inputs) => button(workflow)(inputs) });
    console.log(`Other runs asked for: ${started.length ? `started ${started.join(", ")}` : "none"}.`);
    for (const problem of problems) { console.error(problem); process.exitCode = 1; }
  } catch (error) {
    console.error(`Other runs asked for: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
