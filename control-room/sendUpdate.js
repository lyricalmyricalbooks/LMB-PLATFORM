// Sending an update to every shop from the control room (control-room/README.md "Redesign four", step 3; the way an
// update travels is docs/updating.md). Nothing is sent from this server: it has no way to build or deploy, and no key
// that could. A yes here writes one request and starts the same "Send the update to shops" run a person used to start by
// hand: at once with the start key (`startNow`, services/release-runner/githubRuns.js), otherwise the next time GitHub
// looks (.github/workflows/shop-pages.yml, services/release-runner/run-send-request.js), which is a few times a day. Every safety step is that run's own: the test shops go
// first and must pass a real test purchase again, and a shop system that fails its check goes back by itself.
//
//   platformState/sendRequest { id, version, back, by, at, state: "waiting" | "starting" | "started" | "unsure" | "cancelled",
//                               startedAt? }   (how it moves: services/release-runner/pressOnce.js)
//
// All shops share one system, so "take every shop back one update" is the same request with the version before.
//
//   GET  /api/control/next-update          what is ready, what is in it, where it is now
//   POST /api/control/send-update          { version, back? }: ask for it (the version the page showed, so a newer one
//                                          is never sent by surprise)
//   POST /api/control/send-update-cancel   { id }: take the request back while it still waits
import { randomUUID } from "node:crypto";
import { activityEntry } from "./activity.js";
import { ControlError, adminOf } from "./controlRoom.js";
import { releasesPaused } from "./runbook.js";
import { olderVersion } from "../services/release-runner/githubRuns.js";
import { standing } from "../services/release-runner/pressOnce.js";
import { releaseWindowAt } from "../services/release-runner/releaseWindow.js";

export const SEND_REQUEST = "sendRequest";
/** A started request with no finished run after this long is shown as one to look at. */
export const REPORT_BACK_HOURS = 4;
/** How many lines of what's new the page gets. */
export const NOTES_SHOWN = 60;
const HOUR = 3_600_000;

const usable = (runs) => runs.filter((run) => run.kind === "shared-release" && run.version).sort((a, b) => String(b.startedAt ?? "").localeCompare(String(a.startedAt ?? "")));
const reached = (project) => project?.status === "shipped" || project?.status === "already-on";
const toShops = (run) => (run.projects ?? []).length > 1;
/** A run that put its version on the shops people really have. */
const landed = (run) => run.ok === true && toShops(run) && (run.projects ?? []).slice(1).every(reached);

/** The finished run that answers a request: that version, sent on to every shop, after it was asked for. By hand counts too. */
export const answeredBy = (runs, request) => usable(runs).find((run) => run.version === request.version && toShops(run) && Date.parse(run.startedAt) >= Date.parse(request.at)) ?? null;

/** Everything the page says about updates, from the recorded runs and the request. */
export function nextUpdate({ runs = [], request = null, paused = null, window = null, rows = [], hasShops = true, now = new Date() }) {
  const all = usable(runs);
  const liveRun = all.find(landed) ?? null;
  // The update before it: what the shops had when this version first reached them. After going back, that is the one
  // still further back, never the one just left.
  const firstLanding = liveRun ? all.filter((run) => landed(run) && run.version === liveRun.version).at(-1) : null;
  const before = firstLanding ? all.slice(all.indexOf(firstLanding) + 1).find((run) => landed(run) && run.version !== liveRun.version) ?? null : null;
  // What the test shops wear: the newest run that got onto them, sent there alone or on its way to every shop.
  const onTest = all.find((run) => reached(run.projects?.[0]) || run.projects?.[0]?.status === "kept-check-failed") ?? null;
  const first = onTest?.projects?.[0] ?? null;
  const test = onTest ? {
    version: onTest.version, at: onTest.finishedAt ?? onTest.startedAt,
    passed: reached(first) && !first.waiting, waiting: first.waiting ?? null, error: first.status === "kept-check-failed" ? first.error ?? "a check failed" : null,
  } : null;
  const live = liveRun ? { version: liveRun.version, at: liveRun.finishedAt ?? liveRun.startedAt } : null;
  // The test shops were taken back: what they wear is no update for anyone.
  const behind = Boolean(test) && olderVersion(test.version, live?.version);
  const fresh = Boolean(test) && test.version !== live?.version && !behind;
  // Lines the shops already have are left out; a run from before the lines were kept is told apart by its day.
  const known = new Set((liveRun?.notes ?? []).map((note) => note.id));
  const since = liveRun && !liveRun.notes?.length ? String(live.at ?? "").slice(0, 10) : "";
  const notes = fresh ? (onTest.notes ?? []).filter((note) => !known.has(note.id) && (!since || note.date >= since)) : [];

  let sending = null;
  if (request && request.state !== "cancelled") {
    const stands = standing(request, now);
    const run = answeredBy(all, request);
    const lost = stands === "started" && !run && now.getTime() - Date.parse(request.startedAt ?? request.at) > REPORT_BACK_HOURS * HOUR;
    sending = {
      id: request.id, version: request.version, back: request.back === true, by: request.by ?? null, at: request.at, startedAt: request.startedAt ?? null,
      state: run ? (run.ok ? "done" : "failed") : lost ? "lost" : stands === "starting" ? "started" : stands,
      finishedAt: run?.finishedAt ?? null, error: run && !run.ok ? run.error ?? "it stopped" : null,
      untouched: Boolean(run && !run.ok && (run.projects?.[1]?.status === "not-run")),
    };
    // Old news: a request finished before the newest version arrived says nothing about it.
    if (["done", "failed", "lost", "unsure"].includes(sending.state) && request.version !== test?.version && !sending.back) sending = null;
  }
  const busy = sending?.state === "waiting" || sending?.state === "started";
  const why = !hasShops ? "There are no open shops to send it to yet."
    : paused ? "Updates are paused."
      : busy ? "One is already on its way."
        : !test ? "Nothing has reached the test shops yet."
          : test.error ? "It didn’t pass on the test shops."
            : test.waiting ? "It still needs a test purchase on the test shops."
              : behind ? "Your test shops are on an earlier version, so there’s nothing newer to send."
              : !fresh ? "Every shop already has the newest update." : null;
  return {
    test, live, fresh, behind, notes: notes.slice(0, NOTES_SHOWN).map(({ id, date, title }) => ({ id, date, title })), notesKnown: Boolean(onTest?.notes),
    testShops: rows.filter((row) => row.testShop === true && row.status === "live").length,
    shops: rows.filter((row) => row.testShop !== true && row.status === "live" && row.closing?.stage !== "deleted").length,
    // Asked for once already, whatever came of it (sent, taken back, failed): Autopilot leaves that version to a person.
    askedBefore: Boolean(test) && (request?.version === test.version || all.some((run) => run.version === test.version && toShops(run))),
    requestId: request?.id ?? null, sending, canSend: why === null, why,
    before: before ? { version: before.version, at: before.finishedAt ?? before.startedAt } : null,
    canGoBack: Boolean(before) && hasShops && !busy && !paused,
    paused: paused ? { by: paused.by ?? null, at: paused.at ?? null, reason: paused.reason ?? null } : null,
    quiet: window?.closedNow ? { reason: window.reason, until: window.next } : null,
  };
}

/** Why a press didn't start at once, in words. It still waits for GitHub's next look. */
export const refusalWords = (error) => ([401, 403, 404].includes(error?.status) ? "GitHub didn’t take the start key. It may have run out: the Launch page says how to make a new one." : "GitHub turned it away.");

export function createSendUpdate({ admins, registry, platformState, activity = null, hasShops = true, startNow = null, atOnce = () => false, now = () => new Date() }) {
  const view = async () => ({ atOnce: atOnce(), ...nextUpdate({
    runs: registry.listReleases ? await registry.listReleases() : [], request: await platformState.get(SEND_REQUEST), paused: await releasesPaused(platformState),
    window: releaseWindowAt(now()), rows: await registry.listShops(), hasShops, now: now(),
  }) });
  const record = (by, what, detail) => (activity ? activity.record(activityEntry({ at: now().toISOString(), by, what, detail })) : null);
  return {
    async view(claims) {
      adminOf(claims, admins, now().getTime());
      return view();
    },
    async send(claims, { version, back = false } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const seen = await view();
      const wanted = back === true ? seen.before?.version : seen.test?.version;
      if (back === true ? !seen.canGoBack : !seen.canSend) throw new ControlError(409, back === true ? "There’s no earlier update to go back to right now." : seen.why);
      if (version !== wanted) throw new ControlError(409, "A newer update arrived since this page was opened. Refresh and look again.");
      const request = { id: randomUUID(), version: wanted, back: back === true, by, at: now().toISOString(), state: "waiting" };
      // Saved only when nothing else is on its way: two presses at the same moment ask once.
      const mine = await platformState.change(SEND_REQUEST, (newest) => ((newest?.id ?? null) === seen.requestId ? request : null));
      if (!mine) throw new ControlError(409, "One is already on its way.");
      await record(by, back === true ? "update-back-asked" : "update-send-asked", { version: wanted });
      let slow = null;
      if (startNow && atOnce()) {
        try { await startNow(); } catch (error) { slow = refusalWords(error); }
      }
      return { ...(await view()), slow };
    },
    async cancel(claims, { id } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const request = await platformState.change(SEND_REQUEST, (newest) => (newest?.id === id && newest.state === "waiting" ? { ...newest, state: "cancelled", cancelledAt: now().toISOString() } : null));
      if (!request) throw new ControlError(409, "It has already started, so it can’t be taken back here.");
      await record(by, "update-send-cancelled", { version: request.version });
      return view();
    },
  };
}

export function sendUpdateRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/next-update": (claims) => desk.view(claims),
    "POST /api/control/send-update": (claims, request) => desk.send(claims, body(request)),
    "POST /api/control/send-update-cancel": (claims, request) => desk.cancel(claims, body(request)),
  };
}
