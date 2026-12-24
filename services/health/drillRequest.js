// Asking for the monthly restore drill (restoreDrill.js). The platform's server can't run it: its Google account may
// copy a shop's data but not make or remove a database, on purpose. So the server only writes one request, on the 1st of
// each month (server/schedules.js) or when someone presses the button on the control room's Backups page, and the job
// that already looks for work with the deploy sign-in (.github/workflows/shop-pages.yml, a few times a day) starts
// .github/workflows/shared-system.yml's restore-drill, which does the work and writes the result on the shop's row.
//
//   platformState/drillRequest { id, at, state: "waiting" | "started", startedAt? }
import { randomUUID } from "node:crypto";

export const DRILL_REQUEST = "drillRequest";
export const DRILL_WORKFLOW = "shared-system.yml";
/** A request nobody picked up for this long is left alone; the next month asks again. */
export const REQUEST_DAYS = 7;
/** A started drill with no result after this long is no longer shown as on its way. */
export const REPORT_BACK_HOURS = 4;
const HOUR = 3_600_000;

const fresh = (request, now) => now.getTime() - Date.parse(request.at) < REQUEST_DAYS * 24 * HOUR;

/** Asks for one drill. Asking twice while one waits changes nothing. */
export async function askForDrill({ state, now = () => new Date() }) {
  const at = now();
  const request = await state.get(DRILL_REQUEST);
  if (request?.state === "waiting" && fresh(request, at)) return { summary: "Already asked for" };
  await state.set(DRILL_REQUEST, { id: randomUUID(), at: at.toISOString(), state: "waiting" });
  return { summary: "Asked for · the result shows on Backups" };
}

/** Whether a drill asked for is still to come: waiting, or started with no result yet. `lastAt`: the newest result. */
export function drillOnItsWay(request, { lastAt = null, now = new Date() } = {}) {
  if (!request || (lastAt && Date.parse(lastAt) >= Date.parse(request.at))) return false;
  if (request.state === "waiting") return fresh(request, now);
  return request.state === "started" && now.getTime() - Date.parse(request.startedAt) < REPORT_BACK_HOURS * HOUR;
}

/** Starts a waiting drill. The button is pressed first and the request marked after: a second drill in a month that already passed does nothing. */
export async function startAskedDrill({ state, dispatch, now = () => new Date() }) {
  const request = await state.get(DRILL_REQUEST);
  if (request?.state !== "waiting") return { started: false, why: "nothing was asked for" };
  if (!fresh(request, now())) return { started: false, why: "the request is too old" };
  await dispatch({ job: "restore-drill" });
  const latest = await state.get(DRILL_REQUEST);
  if (latest?.id === request.id) await state.set(DRILL_REQUEST, { ...request, state: "started", startedAt: now().toISOString() });
  return { started: true };
}
