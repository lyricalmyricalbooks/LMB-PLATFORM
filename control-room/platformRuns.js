// Behind the scenes › Updates, "Start it from here": the runs that keep Colophon itself going, how the last one of each
// went, and a button for each (docs/decisions/2026-12-28-control-room-runs-everything.md). Until this they lived on
// GitHub only: putting the platform live, the test shops' own update, taking them back a version, and making them again.
//
// Which runs, and how a button is pressed, is services/release-runner/githubRuns.js. Nothing a caller sends chooses a
// workflow: only an id from RUNS and, for the test shops, a version that already ran on them.
//
//   GET  /api/control/platform-runs          { atOnce, keyRanOut, paused, runs: [...], versions: [...] }
//   POST /api/control/platform-runs/start    { id, version? }   version: take the test shops back to it
//   POST /api/control/platform-runs/cancel   { id }             take a waiting one back
import { randomUUID } from "node:crypto";
import { MERGED_VERSION, REQUEST_HOURS, RUNS, RUN_REQUESTS, onTestShops, requestOf, standing, startAskedRuns } from "../services/release-runner/githubRuns.js";
import { activityEntry } from "./activity.js";
import { ControlError, adminOf } from "./controlRoom.js";
import { releasesPaused } from "./runbook.js";
import { refusalWords } from "./sendUpdate.js";

const HOUR = 3_600_000;
/** A pressed button shows as starting until its run appears on GitHub, and no longer than this. */
export const STARTING_MINUTES = 10;
/** A request older than this, still waiting, comes to Today. */
export const SLOW_HOURS = 8;
/** How many earlier versions the test shops can go back to from here. */
export const VERSIONS_SHOWN = 8;
/** Today never waits longer than this for GitHub: the answer is kept for the next look. */
export const TODAY_WAIT_MS = 1_500;

const reached = (project) => project?.status === "shipped" || project?.status === "already-on";

/** The versions that ran well on the test shops, newest first, without the one they wear now. */
export function earlierVersions(releases = []) {
  const seen = new Map();
  let current = null;
  for (const run of onTestShops(releases).sort((a, b) => String(b.startedAt ?? "").localeCompare(String(a.startedAt ?? "")))) {
    const first = run.projects?.[0];
    current ??= run.version;
    if (run.ok !== true || !MERGED_VERSION.test(run.version ?? "") || !reached(first) || run.version === current || seen.has(run.version)) continue;
    seen.set(run.version, { version: run.version, at: run.finishedAt ?? run.startedAt, title: (run.notes ?? [])[0]?.title ?? null });
  }
  return [...seen.values()].slice(0, VERSIONS_SHOWN);
}

/** How one run stands: the request on it, the newest run on GitHub, and the last one that finished. */
export function runView({ id, runs = null, request = null, now = new Date() }) {
  const list = (runs ?? []).filter((run) => run.state !== "replaced");
  const running = list.find((run) => run.state === "running") ?? null;
  const finished = list.find((run) => run.state !== "running") ?? null;
  const worked = list.find((run) => run.state === "worked") ?? null;
  const age = request ? now.getTime() - Date.parse(request.at) : Infinity;
  const waiting = request?.state === "waiting" && age < REQUEST_HOURS * HOUR;
  // Started, and its run isn't on GitHub's list yet.
  const pressed = Date.parse(request?.startedAt ?? "");
  const stands = standing(request, now);
  const starting = ["starting", "started"].includes(stands) && now.getTime() - pressed < STARTING_MINUTES * 60_000 && !list.some((run) => Date.parse(run.startedAt) >= pressed - 60_000);
  // GitHub gave no clear answer: said until its run shows, or for as long as a start is shown.
  const unsure = stands === "unsure" && now.getTime() - pressed < HOUR && !list.some((run) => Date.parse(run.startedAt) >= pressed - 60_000);
  return {
    id, known: runs !== null,
    state: waiting ? "waiting" : starting || running ? "running" : unsure ? "unsure" : finished?.state ?? "none",
    request: waiting ? { at: request.at, by: request.by ?? null, version: request.version ?? null } : null,
    running, last: finished, lastWorked: worked && worked.id !== finished?.id ? worked : null,
  };
}

export function createPlatformRuns({ admins, state, github, registry, activity = null, now = () => new Date() }) {
  const record = (by, what, detail) => (activity ? activity.record(activityEntry({ at: now().toISOString(), by, what, detail })) : null);
  const requests = async () => (await state.get(RUN_REQUESTS))?.items ?? {};
  const releases = async () => (registry.listReleases ? registry.listReleases() : []);

  const paused = async () => Boolean(await releasesPaused(state));

  async function view() {
    const [asked, versions, stopped, ...latest] = await Promise.all([requests(), releases().then(earlierVersions), paused(), ...Object.values(RUNS).map((run) => github.latest(run.workflow))]);
    // Asked after the runs were read: that is when a key that ran out is noticed.
    return { atOnce: github.canStart, keyRanOut: github.keyRanOut === true, paused: stopped, versions, runs: Object.keys(RUNS).map((id, i) => runView({ id, runs: latest[i], request: asked[id], now: now() })) };
  }

  return {
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      return view();
    },
    async start(claims, { id, version = null } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!Object.hasOwn(RUNS, id ?? "")) throw new ControlError(400, "That isn’t something this page can start.");
      const seen = await view();
      if (version !== null && !(RUNS[id].input && seen.versions.some((one) => one.version === version))) throw new ControlError(409, "The test shops can’t go back to that version. Refresh and pick again.");
      if (id === "test-shops" && seen.paused) throw new ControlError(409, "Updates are paused. Resume them first, on this page.");
      const busy = "One is already on its way.";
      if (["waiting", "running"].includes(seen.runs.find((run) => run.id === id).state)) throw new ControlError(409, busy);
      const request = { id: randomUUID(), by, at: now().toISOString(), state: "waiting", ...(version ? { version } : {}) };
      // Two presses at the same moment ask once: the second finds the first one's request.
      const mine = await requestOf(state, id)((newest) => (runView({ id, runs: [], request: newest, now: now() }).state === "none" ? request : null));
      if (!mine) throw new ControlError(409, busy);
      await record(by, version ? "run-back-asked" : "run-asked", { run: id, ...(version ? { version } : {}) });
      let slow = null;
      if (github.canStart) {
        let refused = null;
        await startAskedRuns({ state, only: id, releases, paused, now, start: (...press) => github.start(...press).catch((error) => { refused = error; throw error; }) });
        if (refused?.refused === true) slow = refusalWords(refused);
      }
      return { ...(await view()), slow };
    },
    async cancel(claims, { id } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const gone = Object.hasOwn(RUNS, id ?? "") && await requestOf(state, id)((newest) => (newest?.state === "waiting" ? { ...newest, state: "cancelled", cancelledAt: now().toISOString() } : null));
      if (!gone) throw new ControlError(409, "It has already started, so it can’t be taken back here.");
      await record(by, "run-cancelled", { run: id });
      return view();
    },
    /** For Today: the platform's own update that stopped, and a request GitHub has left waiting. Never throws. */
    async needs() {
      try {
        let timer;
        const seen = await Promise.race([view(), new Promise((done) => { timer = setTimeout(done, TODAY_WAIT_MS, null); })]).finally(() => clearTimeout(timer));
        if (!seen) return [];
        const { runs } = seen;
        const platform = runs.find((run) => run.id === "platform");
        const slow = runs.find((run) => run.state === "waiting" && now().getTime() - Date.parse(run.request.at) > SLOW_HOURS * HOUR);
        return [
          platform.last?.state === "stopped" && platform.state === "stopped" ? { what: "stopped", at: platform.last.finishedAt, title: platform.last.title } : null,
          slow ? { what: "waiting", at: slow.request.at, run: slow.id } : null,
        ].filter(Boolean);
      } catch { return []; }
    },
  };
}

export function platformRunRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/platform-runs": (claims) => desk.view(claims),
    "POST /api/control/platform-runs/start": (claims, request) => desk.start(claims, body(request)),
    "POST /api/control/platform-runs/cancel": (claims, request) => desk.cancel(claims, body(request)),
  };
}
