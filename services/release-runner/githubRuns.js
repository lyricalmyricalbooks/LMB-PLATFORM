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
import { pressOnce, standing } from "./pressOnce.js";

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
/** How long a press waits for GitHub's answer, well inside the server's own minute. */
export const START_WAIT_MS = 10_000;

/** Every version the runs know by name: "1.2.873-g2034c7b75413", or an older plain "1.2.3". */
export const VERSION = /^\d+\.\d+\.\d+(?:-[a-z0-9.]+)?$/;
/** What the test shops can go back to: a merge's own version, as run-shared.js asks for it. */
export const MERGED_VERSION = /^1\.2\.\d+-g[0-9a-f]{7,40}$/;
/** Whether `a` was made before `b`. False when either can't be placed. */
export function olderVersion(a, b) {
  const parts = (v) => /^(\d+)\.(\d+)\.(\d+)/.exec(v ?? "")?.slice(1).map(Number) ?? null;
  const [one, two] = [parts(a), parts(b)];
  if (!one || !two) return false;
  const at = one.findIndex((n, i) => n !== two[i]);
  return at >= 0 && one[at] < two[at];
}

/** The runs a person may start from here. `input` names the one thing it can be told. */
export const RUNS = Object.freeze({
  platform: { workflow: "deploy.yml" },
  "test-shops": { workflow: "update-test-shop.yml", input: "go_back_to" },
  "make-test-shops": { workflow: "test-shop.yml" },
});
export const RUN_REQUESTS = "runRequests";
/** A request nobody picked up for this long is left alone: whoever asked has moved on. */
export const REQUEST_HOURS = 24;

/**
 * Starts a workflow on main through GitHub's own address. An error GitHub gave on purpose (4xx) has `refused: true`:
 * nothing started. Any other one, or no answer in time, leaves it unknown (pressOnce.js).
 */
export function workflowDispatch({ workflow, fetch = globalThis.fetch, token, repository, api = API, waitMs = START_WAIT_MS }) {
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repository ?? "")) throw new Error("GH_TOKEN and GITHUB_REPOSITORY are needed to start it");
  return async (inputs = {}) => {
    const answer = await inTime(waitMs, (signal) => fetch(`${api}/repos/${repository}/actions/workflows/${workflow}/dispatches`, {
      method: "POST",
      headers: { ...HEADERS, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs }), signal,
    }));
    if (!answer.ok) throw Object.assign(new Error(`GitHub answered ${answer.status} when asked to start ${workflow}`), { status: answer.status, refused: answer.status >= 400 && answer.status < 500 });
  };
}

/** Runs one call to GitHub and gives up on it after `ms`, even when the call never notices it was stopped. */
async function inTime(ms, call) {
  const stop = new AbortController();
  let timer;
  try {
    return await Promise.race([call(stop.signal), new Promise((_, reject) => { timer = setTimeout(() => { stop.abort(); reject(new Error("GitHub didn't answer in time")); }, ms); })]);
  } finally {
    clearTimeout(timer);
  }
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

/** How long a refused key is left alone before it is tried again. */
export const REFUSED_MS = 10 * 60_000;

export function githubRuns({ fetch = globalThis.fetch, key = null, repository = REPOSITORY, now = () => Date.now() } = {}) {
  const token = String(key ?? "").trim() || null;
  const kept = new Map();
  let refusedAt = -Infinity;
  const refused = () => now() - refusedAt < REFUSED_MS;
  const good = () => Boolean(token) && !refused();
  async function ask(workflow, withKey) {
    return inTime(WAIT_MS, async (signal) => {
      const answer = await fetch(`${API}/repos/${repository}/actions/workflows/${workflow}/runs?branch=main&per_page=10`, { headers: { ...HEADERS, ...(withKey ? { Authorization: `Bearer ${token}` } : {}) }, signal });
      if (!answer.ok) throw Object.assign(new Error(`GitHub answered ${answer.status}`), { status: answer.status });
      return ((await answer.json()).workflow_runs ?? []).map(plainRun);
    });
  }
  // The runs can be read by anyone, so a key that ran out never hides them.
  async function read(workflow) {
    if (!good()) return ask(workflow, false);
    try {
      return await ask(workflow, true);
    } catch (error) {
      if (error?.status !== 401) throw error;
      refusedAt = now();
      return ask(workflow, false);
    }
  }
  return {
    /** Whether a press starts at once: there is a key, and GitHub takes it. */
    get canStart() { return good(); },
    /** There is a key and GitHub no longer takes it. */
    get keyRanOut() { return Boolean(token) && refused(); },
    /** The newest runs of one workflow, newest first, or null when GitHub couldn't be read. Never throws. */
    async latest(workflow) {
      const have = kept.get(workflow);
      if (have && now() - have.at < (good() ? KEEP_MS : KEEP_WITHOUT_KEY_MS)) return have.runs;
      const runs = await read(workflow).catch(() => null);
      // A look that failed is tried again a minute later.
      kept.set(workflow, { at: runs ? now() : now() - (good() ? KEEP_MS : KEEP_WITHOUT_KEY_MS) + KEEP_MS, runs });
      return runs;
    },
    async start(workflow, inputs = {}) {
      if (!token) throw Object.assign(new Error("There is no key to start runs with"), { refused: true });
      try {
        await workflowDispatch({ workflow, fetch, token, repository })(inputs);
      } catch (error) {
        if (error?.status === 401) refusedAt = now();
        throw error;
      } finally {
        kept.delete(workflow);
      }
    },
  };
}

/** The runs that put a version on the test shops, from the records (clients/registry.js listReleases). */
export const onTestShops = (releases = []) => releases.filter((run) => run.kind === "shared-release" && ["shipped", "already-on", "kept-check-failed"].includes(run.projects?.[0]?.status));

/**
 * Why a waiting request must not start any more, or null. Going back is only for the version that was there when it was
 * asked: once something newer landed, it would undo that.
 */
export function whyNotStart({ id, request, releases = [], paused = false, now = new Date() }) {
  if (!Object.hasOwn(RUNS, id)) return "it isn't on the list";
  if (!(now.getTime() - Date.parse(request.at) < REQUEST_HOURS * 3_600_000)) return "the request is more than a day old";
  if (id === "test-shops" && paused) return "updates are paused";
  if (request.version && onTestShops(releases).some((run) => run.version !== request.version && Date.parse(run.startedAt) > Date.parse(request.at))) return "a newer update reached the test shops since";
  try { inputsOf(id, request); } catch (error) { return error.message; }
  return null;
}

/** One run's request inside the shared record, for pressOnce.js. */
export const requestOf = (state, id) => (fn) => state.change(RUN_REQUESTS, (doc) => {
  const next = fn(doc?.items?.[id] ?? null);
  return next ? { items: { ...(doc?.items ?? {}), [id]: next } } : null;
});

/**
 * Presses the button for one waiting request, or every one (`only` left out). `start(workflow, inputs)`. A refusal is
 * collected, never thrown, so one that can't start doesn't hold back another.
 */
export async function startAskedRuns({ state, start, releases = async () => [], paused = async () => false, only = null, now = () => new Date() }) {
  const asked = (await state.get(RUN_REQUESTS))?.items ?? {};
  const ids = Object.keys(asked).filter((id) => (!only || id === only) && Object.hasOwn(RUNS, id) && asked[id]?.state === "waiting");
  const out = { started: [], unsure: [], problems: [], left: [] };
  if (!ids.length) return out;
  const [runs, stopped] = await Promise.all([releases(), paused()]);
  for (const id of ids) {
    try {
      const result = await pressOnce({
        change: requestOf(state, id), now,
        mayStart: (request) => whyNotStart({ id, request, releases: runs, paused: Boolean(stopped), now: now() }),
        dispatch: (request) => start(RUNS[id].workflow, inputsOf(id, request)),
      });
      if (result.started) out.started.push(id);
      else if (result.unsure) out.unsure.push(id);
      else out.left.push(`${id}: ${result.why}`);
    } catch (error) {
      out.problems.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return out;
}
export { standing };
