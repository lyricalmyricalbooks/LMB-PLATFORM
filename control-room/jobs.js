// The Jobs page's door (code plan 19.11): every scheduled job with its last run, and "Run now". Platform admins only
// (adminOf). The jobs and their run log are services/jobs; this only shows them and runs one by hand.
//
// Clients passed in:
//   runner    services/jobs createJobs(...): jobsStatus({ now }), alertLate({ now }), runJob(name, fn, { by, reason })
//   state     optional: the platform's small records, where a paused job is kept
//   jobs      optional: { <job name>: () => result }, the jobs this server can run itself. A job not in it runs only on
//             the server that hosts its schedule, and "Run now" says so.
//   activity  the activity log (activity.js): every "Run now" is logged there, with its reason, before it runs
import { ControlError, adminOf, noteOf, requireRole } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { JOB_SWITCHES, NEVER_PAUSED, jobNamed } from "../services/jobs/index.js";

export const SERVER_ONLY = "This job can only run on the server.";

export function createJobsPage({ admins, runner, jobs = {}, state = null, activity, now = () => new Date() }) {
  return {
    /** Every job and its last run. Looking also sends any late alert not sent yet. */
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      if (!runner) return { jobs: [] };
      await runner.alertLate({ now: now() }).catch(() => null);
      const rows = await runner.jobsStatus({ now: now() });
      return { jobs: rows.map((row) => ({ ...row, canRun: typeof jobs[row.name] === "function", canPause: Boolean(state) && !NEVER_PAUSED.has(row.name) && row.waitsOn !== "switch" })) };
    },

    /** Pauses a job, or starts it again. The owner only: while it is paused nothing calls it, and it is never late. */
    async setRuns(claims, { name, on } = {}) {
      const { email: by } = requireRole(claims, admins, ["super-admin"], now().getTime());
      if (typeof name !== "string" || !jobNamed(name)) throw new ControlError(404, "There's no job with that name.");
      if (typeof on !== "boolean") throw new ControlError(400, "Say on or off.");
      if (!state || NEVER_PAUSED.has(name)) throw new ControlError(409, "Shops or their bills need this one, so it can’t be paused.");
      let changed = false;
      await state.change(JOB_SWITCHES, (was) => {
        changed = Boolean(was?.off?.[name]) === on;
        const at = now().toISOString();
        const { [name]: _gone, ...rest } = was?.off ?? {};
        const { [name]: _before, ...others } = was?.started ?? {};
        return changed ? { ...(was ?? {}), off: on ? rest : { ...rest, [name]: { by, at } }, started: on ? { ...others, [name]: at } : others } : null;
      });
      if (changed && activity) await activity.record(activityEntry({ at: now().toISOString(), by, what: on ? "job-started" : "job-paused", detail: { job: name } }));
      return this.list(claims);
    },

    /** Run now: logged with the reason, then run and recorded like a scheduled run. */
    async runNow(claims, { name, reason } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const why = noteOf(reason);
      if (typeof name !== "string" || !jobNamed(name)) throw new ControlError(404, "There's no job with that name.");
      if (!runner || typeof jobs[name] !== "function") throw new ControlError(409, SERVER_ONLY);
      if (activity) await activity.record(activityEntry({ at: now().toISOString(), by, what: "job-run", detail: { job: name, reason: why.slice(0, 500) } }));
      const run = await runner.runJob(name, jobs[name], { by, reason: why.slice(0, 500) });
      return { run };
    },
  };
}

//   GET  /api/control/jobs      every scheduled job: how often, last run, how long it took, its result, late or not
//   POST /api/control/jobs/runs { name, on }: pause a job, or start it again (the owner; logged)
//   POST /api/control/jobs/run  { name, reason }: run one job now (logged); 409 when only its server can run it
export function jobsRoutes(page) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/jobs": (claims) => page.list(claims),
    "POST /api/control/jobs/runs": (claims, request) => page.setRuns(claims, body(request)),
    "POST /api/control/jobs/run": (claims, request) => page.runNow(claims, body(request)),
  };
}
