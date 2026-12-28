// The buttons a person used to press on GitHub, pressed from the control room (control-room/platformRuns.js): putting the
// platform live, sending the newest work to the test shops or taking them back, making them again, an update to every
// shop, and the restore drill.
//
// A button is pressed in one of two ways:
//   at once    the server asks GitHub itself, with the start key (GITHUB_START_KEY, a GitHub token that may only start
//              and read this repository's runs: server/README.md, "Start updates at once")
//   later      without that key the request waits in the platform's records, and the job that already has GitHub's own
//              short-lived pass (.github/workflows/shop-pages.yml) presses the button the next time it looks. GitHub
//              really runs that look a few times a day, so it can take hours: the page says so.
// Either way only the workflows named here can be started, on main only, and every check is that run's own.
//
//   githubRuns({ fetch, key }) -> { canStart, start(workflow, inputs), latest(workflow) }
export const REPOSITORY = "lyricalmyricalbooks/LMB-PLATFORM";
export const GITHUB_START_SECRETS = Object.freeze([{ env: "GITHUB_START_KEY", secret: "github-start-key", api: true, jobs: false }]);
const API = "https://api.github.com";
const HEADERS = Object.freeze({ Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "colophon-control-room" });
/**
 * How long an answer about past runs is kept, and how long GitHub is waited for: a page never hangs on it. Without the
 * key GitHub answers only 60 questions an hour, so its answers are kept longer.
 */
export const KEEP_MS = 60_000;
export const KEEP_WITHOUT_KEY_MS = 10 * 60_000;
export const WAIT_MS = 4_000;

/** Every version the runs know by name: "1.2.873-g2034c7b75413", or an older plain "1.2.3". */
export const VERSION = /^\d+\.\d+\.\d+(?:-[a-z0-9.]+)?$/;

/** The runs a person may start from here. `input` names the one thing it can be told. */
export const RUNS = Object.freeze({
  platform: { workflow: "deploy.yml" },
  "test-shops": { workflow: "update-test-shop.yml", input: "go_back_to" },
  "make-test-shops": { workflow: "test-shop.yml" },
});
export const RUN_REQUESTS = "runRequests";
/** A request nobody picked up for this long is left alone: whoever asked has moved on. */
export const REQUEST_HOURS = 24;

/** Starts a workflow on main through GitHub's own address. */
export function workflowDispatch({ workflow, fetch = globalThis.fetch, token, repository, api = API }) {
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repository ?? "")) throw new Error("GH_TOKEN and GITHUB_REPOSITORY are needed to start it");
  return async (inputs = {}) => {
    const answer = await fetch(`${api}/repos/${repository}/actions/workflows/${workflow}/dispatches`, {
      method: "POST",
      headers: { ...HEADERS, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs }),
    });
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status} when asked to start ${workflow}`);
  };
}

/** What a workflow is told: nothing, or the one input its row above names. */
export function inputsOf(id, { version = null } = {}) {
  const run = Object.hasOwn(RUNS, id ?? "") ? RUNS[id] : null;
  if (!run) throw new Error("That isn't something this page can start");
  if (!version) return {};
  if (!run.input || !VERSION.test(version)) throw new Error("That version can't be sent this way");
  return { [run.input]: version };
}

const plainRun = (run) => ({
  id: run.id, number: run.run_number ?? null, title: String(run.display_title ?? "").slice(0, 200), url: run.html_url ?? null,
  startedAt: run.run_started_at ?? run.created_at, finishedAt: run.status === "completed" ? run.updated_at : null,
  // A run a newer one replaced says nothing about how things are.
  state: run.status !== "completed" ? "running" : run.conclusion === "success" ? "worked" : run.conclusion === "cancelled" || run.conclusion === "skipped" ? "replaced" : "stopped",
});

export function githubRuns({ fetch = globalThis.fetch, key = null, repository = REPOSITORY, now = () => Date.now() } = {}) {
  const token = String(key ?? "").trim() || null;
  const kept = new Map();
  const keep = token ? KEEP_MS : KEEP_WITHOUT_KEY_MS;
  async function read(workflow) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), WAIT_MS);
    try {
      const answer = await fetch(`${API}/repos/${repository}/actions/workflows/${workflow}/runs?branch=main&per_page=10`, { headers: { ...HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, signal: stop.signal });
      if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
      return ((await answer.json()).workflow_runs ?? []).map(plainRun);
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    canStart: Boolean(token),
    /** The newest runs of one workflow, newest first, or null when GitHub couldn't be read. Never throws. */
    async latest(workflow) {
      const have = kept.get(workflow);
      if (have && now() - have.at < keep) return have.runs;
      const runs = await read(workflow).catch(() => null);
      kept.set(workflow, { at: now(), runs });
      return runs;
    },
    async start(workflow, inputs = {}) {
      if (!token) throw new Error("There is no key to start runs with");
      await workflowDispatch({ workflow, fetch, token, repository })(inputs);
      kept.delete(workflow);
    },
  };
}

/** Presses the button for every waiting request of the control room's (platformRuns.js). `start(workflow, inputs)`. */
export async function startAskedRuns({ state, start, now = () => new Date() }) {
  const asked = (await state.get(RUN_REQUESTS))?.items ?? {};
  const started = [];
  const problems = [];
  for (const [id, request] of Object.entries(asked)) {
    if (request?.state !== "waiting" || !Object.hasOwn(RUNS, id) || !(now().getTime() - Date.parse(request.at) < REQUEST_HOURS * 3_600_000)) continue;
    try {
      await start(RUNS[id].workflow, inputsOf(id, request));
    } catch (error) {
      problems.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    // Marked after the button, on the newest copy: a request taken back or asked again meanwhile keeps its own state.
    const latest = (await state.get(RUN_REQUESTS))?.items ?? {};
    if (latest[id]?.id === request.id) await state.set(RUN_REQUESTS, { items: { ...latest, [id]: { ...request, state: "started", startedAt: now().toISOString() } } });
    started.push(id);
  }
  return { started, problems };
}
