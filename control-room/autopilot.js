// Autopilot (docs/decisions/2026-12-28-autopilot.md): the jobs the control room does by itself, so nobody has to remember
// them. Each one finds what needs doing and does it. Switched on, it presses the button itself; switched off, what it
// found waits on the page with the same button for a person. What each one is stands in autopilotJobs.js; this file
// decides when one may act, and keeps the record.
//
//   GET  /api/control/autopilot            every job, what waits, what needs a look, and what was done
//   POST /api/control/autopilot/turn       { id, on }             the switch
//   POST /api/control/autopilot/pause      { paused }             everything at once
//   POST /api/control/autopilot/choose     { id, number }         a job's own number (days to wait, people a week)
//   POST /api/control/autopilot/do         { id, keys }           do these now, as the person who pressed
//   POST /api/control/autopilot/look       { id }                 look again now (it acts only if it is switched on)
//   POST /api/control/autopilot/go-on      { id }                 start a job that stopped itself
//   POST /api/control/autopilot/seen       { action }             "I've dealt with it"
//
// How it stays safe:
// - Every act is claimed in the records before it starts (autopilotActions/<job>.<thing>), so two servers, two presses or
//   a run that is tried again do it once. One cut short part-way that reaches people or money is never tried again by
//   itself: it says so and waits for a person.
// - A job that finds far more than usual acts on none of it and stops, because then something bigger is wrong. So does
//   one that fails three times in a row. Stopped, it shows on Today until a person starts it again.
// - Something done that didn't help is said once, and not done over and over.
//   `over(row)` on a job says when a thing out of sight is really over, so its tries keep counting until then.
// - A job that charges, writes to people, closes, sends an update or changes a shop starts switched off (`startsOn`).
//
//   platformState/autopilot      { paused, jobs: { <id>: { on, number, by, at } } }              what people choose
//   platformState/autopilotRuns  { <id>: { at, ms, found, did, tried, failed, error, blind, waiting, fails, stopped, allow } }  what it wrote
//
// Clients passed in:
//   state      get(name), change(name, fn) (clients/stores.js firestorePlatformState)
//   actions    get(id), update(id, fn), list({ since, limit }), withState(states) (clients/platformStores.js firestoreAutopilot)
//   jobs       the list (autopilotJobs.js autopilotJobs(...))
//   registry, auditLog, activity   as in controlRoom.js: each act is in the shop's log and the room's history
import { createHash, randomUUID } from "node:crypto";
import { activityEntry } from "./activity.js";
import { BY_ITSELF, ControlError, adminOf, requireRole } from "./controlRoom.js";

export const CHOICES = "autopilot";
export const RUNS = "autopilotRuns";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** An act still marked as being done after this long was cut short. */
export const CUT_SHORT_MS = 20 * MINUTE;
/** This many failures in a row and the job stops itself. */
export const FAILS = 3;
/** A look that takes longer than this is given up on. */
export const LOOK_MS = 3 * MINUTE;
export const DAYS_SHOWN = 14;
const WAITING_SHOWN = 30;
/** Due a little early rather than a whole turn late: the server wakes every five minutes. */
const EARLY_MS = 2 * MINUTE;
/** What a person has to look at. The rest is over or on its way. */
export const TROUBLE = Object.freeze(["unsure", "gave-up", "no-help"]);
const CUT_WORDS = "It was cut short, so it may or may not have gone through.";
const DEFAULTS = { every: 60, most: 10, tooMany: 10, rounds: 1, waits: [30, 120, 720], settle: 24, outward: false, quiet: false, once: false, ownRecord: false, roles: ["super-admin"] };

export const actionId = (job, key) => `${job}.${createHash("sha256").update(String(key)).digest("hex").slice(0, 24)}`;
const plain = (error) => String(error?.message ?? error ?? "it stopped with no reason given").replace(/\s+/g, " ").trim().slice(0, 300);
const settings = (job) => ({ ...DEFAULTS, ...job });
const oneLine = ({ key, shopId = null, name = null, title, words = "" }) => ({ key: String(key), shopId, name, title: String(title).slice(0, 160), words: String(words).slice(0, 300) });

/** Gives up on a look that never ends. */
async function inTime(ms, work) {
  let timer;
  try {
    return await Promise.race([work(), new Promise((_, no) => { timer = setTimeout(() => no(new Error("it took too long to look")), ms); timer.unref?.(); })]);
  } finally { clearTimeout(timer); }
}

export function createAutopilot({ admins, state, actions, jobs: list, registry, auditLog = null, activity = null, now = () => new Date(), log = () => {} }) {
  const all = list.map(settings);
  const byId = new Map(all.map((job) => [job.id, job]));
  const nowMs = () => now().getTime();
  const iso = () => now().toISOString();
  const jobOr404 = (id) => byId.get(id) ?? (() => { throw new ControlError(404, "Autopilot has no job like that."); })();
  const choices = async () => (await state.get(CHOICES)) ?? {};
  const runsNow = async () => (await state.get(RUNS)) ?? {};
  const isOn = (chosen, job) => chosen.jobs?.[job.id]?.on ?? job.startsOn;
  const numberOf = (chosen, job) => (job.number ? chosen.jobs?.[job.id]?.number ?? job.number.start : null);
  const saveRun = (id, fields) => state.change(RUNS, (was) => ({ ...(was ?? {}), [id]: { ...(was?.[id] ?? {}), ...fields } }));
  const record = (by, what, detail, shopId = null) => (activity ? activity.record(activityEntry({ at: iso(), by, what, shopId, detail })) : null);

  /** What the row on record says about doing this thing again: "go", or why not. */
  function standing(job, was) {
    if (!was) return "go";
    const age = nowMs() - Date.parse(was.at);
    if (was.state === "doing") return nowMs() - Date.parse(was.startedAt) < CUT_SHORT_MS ? "busy" : job.outward || (was.tries ?? 1) > job.waits.length ? "cut-short" : "go";
    if (was.state === "settled") return "go";
    if (was.state === "failed" || was.state === "tried") return Date.parse(was.nextAt ?? "") <= nowMs() ? "go" : "later";
    if (was.state === "done" && job.once) return "over";
    // It helped, and the same trouble is back: a new one.
    if (was.state === "done" && was.goneAt) return "go";
    if (was.state === "done") return age < job.settle * HOUR ? "done" : (was.tries ?? 1) < job.rounds ? "go" : "no-help";
    return "over";
  }

  /** Marks the thing as being done, unless somebody is on it. Returns the claimed row, or null. */
  async function claim(job, item, { by, person }) {
    const nonce = randomUUID();
    const next = await actions.update(actionId(job.id, item.key), (was) => {
      const stands = standing(job, was);
      if (stands === "busy" || (!person && stands !== "go")) return null;
      return {
        ...oneLine(item), id: actionId(job.id, item.key), job: job.id, state: "doing", at: iso(), startedAt: iso(), firstAt: isNew(was) ? iso() : was.firstAt ?? iso(),
        tries: isNew(was) ? 1 : (was.tries ?? 0) + 1, by, nonce,
      };
    });
    return next?.nonce === nonce ? next : null;
  }

  const isNew = (was) => !was || was.state === "settled" || Boolean(was.goneAt);
  const finish = (row, fields) => actions.update(row.id, (was) => (was?.nonce === row.nonce ? { ...was, ...fields, at: iso() } : null));

  async function note(job, row, by, words) {
    if (job.ownRecord && row.state === "done") return;
    await record(by, "autopilot", { job: job.id, title: job.title, words, thing: row.title }, row.shopId);
    if (!row.shopId) return;
    const entry = { id: `autopilot-${iso()}-${row.id}`, source: "control-room", at: iso(), what: "autopilot", by, job: job.id, words };
    await registry.recordEvent(row.shopId, entry);
    if (auditLog && await auditLog.ready(row.shopId)) await auditLog.write(row.shopId, entry.id, entry);
  }

  /** Does one thing, once. -> { state, words } where state is "done", "tried", "failed", "gave-up" or "busy". */
  async function act(job, item, { claims = BY_ITSELF, by, person = false, number }) {
    const row = await claim(job, item, { by, person });
    if (!row) return { state: "busy", words: "" };
    let result;
    try {
      const said = (await job.act(item, { claims, by, number, now: now() })) ?? {};
      result = said.helped === false ? { state: "tried", words: said.words ?? "It didn’t help yet." } : { state: "done", words: said.words ?? "Done." };
    } catch (failure) {
      // A refusal the control room gives on purpose is for people to read. No clear answer about something that reaches
      // people or money is not a "no": it is never pressed again by itself.
      const unclear = job.outward && !(failure?.status >= 400 && failure.status < 500);
      result = { state: unclear ? "unsure" : "failed", words: plain(failure) };
    }
    const last = row.tries >= job.waits.length + 1 || (result.state === "tried" && row.tries >= job.rounds);
    if (result.state === "failed" && last) result.state = "gave-up";
    if (result.state === "tried" && last) result.state = "no-help";
    const wait = job.waits[Math.min(row.tries - 1, job.waits.length - 1)];
    result.tries = row.tries;
    if (result.state === "done" && !job.once) await state.change(RUNS, (was) => ({ ...(was ?? {}), [job.id]: { ...(was?.[job.id] ?? {}), open: [...new Set([...(was?.[job.id]?.open ?? []), row.id])].slice(-300) } }));
    await finish(row, { state: result.state, said: result.words, ...(["failed", "tried"].includes(result.state) ? { nextAt: new Date(nowMs() + wait * MINUTE).toISOString() } : { nextAt: null }), ...(result.state === "done" ? { doneAt: iso() } : {}) });
    // The record is kept whatever the log does: a log that can't be written never makes the act happen twice.
    try { if (result.state !== "failed") await note(job, { ...row, state: result.state }, by, result.words); } catch (failure) { log(`autopilot: couldn't log ${row.id}: ${plain(failure)}`); }
    return result;
  }

  /** One job's turn: look, and do what it may. */
  async function turn(job, chosen, before, trouble, doing) {
    const began = nowMs();
    const number = numberOf(chosen, job);
    const on = isOn(chosen, job) && !chosen.paused && !before.stopped;
    let found;
    try {
      const seen = new Set();
      found = (await inTime(LOOK_MS, () => job.find({ number, now: now() }))).filter((item) => !seen.has(String(item.key)) && seen.add(String(item.key)));
    } catch (failure) {
      const blind = (before.blind ?? 0) + 1;
      await saveRun(job.id, { at: iso(), ms: nowMs() - began, error: plain(failure), blind });
      return { id: job.id, error: plain(failure) };
    }
    const rows = new Map((await Promise.all(found.map(async (item) => [String(item.key), await actions.get(actionId(job.id, item.key))]))));
    const stands = (item) => standing(job, rows.get(String(item.key)));
    // What was left for a person and isn't found any more has sorted itself out. Not so for something that may have gone
    // out: that nobody knows stays said until a person has looked, and it is never done again by itself.
    const here = new Set(found.map((item) => actionId(job.id, item.key)));
    for (const row of trouble.filter((r) => r.job === job.id && !here.has(r.id) && !(job.outward && r.state === "unsure"))) await actions.update(row.id, (was) => (was && TROUBLE.includes(was.state) ? { ...was, state: "settled", at: iso() } : null));
    // What it did last time and isn't found now helped: if the same thing is found again one day, it is new.
    // `over(row)`: some things go out of sight while they are still being worked on, and only the job knows (a new shop
    // back in line). Those keep their count of tries. When it can't be asked, the thing counts as not over yet.
    const gone = [];
    for (const id of (before.open ?? []).filter((one) => !here.has(one))) {
      const row = job.over ? await actions.get(id) : null;
      if (!row || await job.over(row).catch(() => false)) gone.push(id);
    }
    // Cut short, and not found any more: it may have been done in full. A harmless one is settled; one that reaches people
    // or starts something is said, because its own list will never bring it up again.
    for (const row of doing.filter((r) => r.job === job.id && !here.has(r.id))) {
      await actions.update(row.id, (was) => (was?.state === "doing" && nowMs() - Date.parse(was.startedAt) >= CUT_SHORT_MS
        ? { ...was, state: job.outward ? "unsure" : "settled", at: iso(), said: job.outward ? CUT_WORDS : was.said ?? "" } : null));
    }
    for (const id of gone) await actions.update(id, (was) => (was?.state === "done" && !was.goneAt ? { ...was, goneAt: iso() } : null));
    // Said once: done, and still there. Or cut short part-way, about something that reaches people.
    for (const item of found) {
      const now_ = stands(item);
      if (now_ === "no-help" || now_ === "cut-short") await actions.update(actionId(job.id, item.key), (was) => (was && standing(job, was) === now_ ? { ...was, state: now_ === "no-help" ? "no-help" : "unsure", at: iso(), said: now_ === "no-help" ? "It was done, and it is still the same." : CUT_WORDS } : null));
    }
    const fresh = found.filter((item) => stands(item) === "go" && !item.notNow);
    const waiting = found.filter((item) => !["done", "busy", "over"].includes(stands(item)));
    const run = { at: iso(), found: found.length, did: 0, tried: 0, failed: 0, error: null, blind: 0, fails: before.fails ?? 0, waiting: waiting.slice(0, WAITING_SHOWN).map(oneLine), more: Math.max(0, waiting.length - WAITING_SHOWN) };
    if (on && fresh.length > Math.max(job.tooMany, before.allow ?? 0)) {
      run.stopped = { at: iso(), title: job.title, why: "many", count: fresh.length, usual: job.tooMany };
    } else if (on) {
      for (const item of fresh.slice(0, job.most)) {
        // Somebody may have turned it off, or paused everything, since this turn began.
        const latest = await choices();
        if (latest.paused || !isOn(latest, job)) break;
        const { state: how, tries } = await act(job, item, { by: BY_ITSELF.email, number });
        if (how === "busy") continue;
        if (how === "done") { run.did += 1; run.fails = 0; } else if (how === "tried" || how === "no-help") { run.tried += 1; run.fails = 0; } else {
          run.failed += 1;
          // Three different things in a row, not one thing's own three tries: one bad shop never stops the others.
          if (tries === 1) run.fails += 1;
        }
        if (how === "done" || how === "gave-up" || how === "unsure" || how === "no-help") run.waiting = run.waiting.filter((one) => one.key !== String(item.key));
        if (run.fails >= FAILS) { run.stopped = { at: iso(), title: job.title, why: "fails", count: run.fails, last: (await actions.get(actionId(job.id, item.key)))?.said ?? null }; break; }
      }
    }
    if (run.stopped) await record(BY_ITSELF.email, "autopilot-stopped", { job: job.id, title: job.title, why: run.stopped.why, count: run.stopped.count });
    if (!run.stopped && fresh.length <= job.tooMany) run.allow = 0;
    run.ms = nowMs() - began;
    await state.change(RUNS, (was) => ({ ...(was ?? {}), [job.id]: { ...(was?.[job.id] ?? {}), ...run, open: (was?.[job.id]?.open ?? []).filter((id) => !gone.includes(id)) } }));
    return { id: job.id, found: run.found, did: run.did, tried: run.tried, failed: run.failed, stopped: Boolean(run.stopped) };
  }

  /** For the page: what a person sees of one thing that was done or needs a look. */
  const forPage = ({ nonce: _nonce, ...row }) => ({ ...row, jobTitle: byId.get(row.job)?.title ?? row.job });

  async function view() {
    const since = new Date(nowMs() - DAYS_SHOWN * DAY).toISOString();
    const [chosen, runs, recent, trouble] = await Promise.all([choices(), runsNow(), actions.list({ since, limit: 500 }), actions.withState(TROUBLE)]);
    const did = recent.filter((row) => row.state === "done");
    const days = [...Array(DAYS_SHOWN)].map((_, i) => new Date(nowMs() - (DAYS_SHOWN - 1 - i) * DAY).toISOString().slice(0, 10));
    return {
      paused: chosen.paused ?? null,
      jobs: all.map((job) => {
        const run = runs[job.id] ?? null;
        const mine = did.filter((row) => row.job === job.id);
        return {
          id: job.id, group: job.group, title: job.title, words: job.words, touches: job.touches ?? null, button: job.button, ask: job.ask ?? null, icon: job.icon ?? "spark",
          on: isOn(chosen, job), startsOn: job.startsOn, changedBy: chosen.jobs?.[job.id]?.by ?? null, changedAt: chosen.jobs?.[job.id]?.at ?? null,
          number: job.number ? { ...job.number, now: numberOf(chosen, job) } : null, every: job.every,
          lastLook: run?.at ?? null, lookError: run?.error ?? null, stopped: run?.stopped ?? null,
          waiting: run?.waiting ?? [], more: run?.more ?? 0, week: mine.filter((row) => row.at >= new Date(nowMs() - 7 * DAY).toISOString()).length, lastDid: mine[0]?.at ?? null,
        };
      }),
      trouble: trouble.filter((row) => byId.has(row.job)).sort((a, b) => (a.at < b.at ? 1 : -1)).map(forPage),
      did: did.slice(0, 60).map(forPage),
      days: days.map((day) => ({ day, n: did.filter((row) => row.at.slice(0, 10) === day).length })),
      week: did.filter((row) => row.at >= new Date(nowMs() - 7 * DAY).toISOString()).length,
    };
  }

  /** Troubles worth a line on Today: a job that stopped or can't look, and things left for a person. */
  async function needs() {
    try {
      const [chosen, runs, trouble] = await Promise.all([choices(), runsNow(), actions.withState(TROUBLE)]);
      const stopped = all.filter((job) => runs[job.id]?.stopped && isOn(chosen, job)).map((job) => ({ what: "stopped", id: job.id, title: job.title, at: runs[job.id].stopped.at, why: runs[job.id].stopped.why }));
      const blind = all.filter((job) => (runs[job.id]?.blind ?? 0) >= FAILS && isOn(chosen, job)).map((job) => ({ what: "blind", id: job.id, title: job.title, at: runs[job.id].at }));
      const left = trouble.filter((row) => byId.has(row.job) && !byId.get(row.job).quiet);
      return [...stopped, ...blind, ...(left.length ? [{ what: "left", count: left.length, title: left[0].title, at: left[0].at }] : [])];
    } catch { return []; }
  }

  /** Every job whose turn it is. Safe to run twice, and two at once. One job's trouble never stops the others. */
  async function run({ only = null } = {}) {
    const [chosen, runs, trouble, doing] = await Promise.all([choices(), runsNow(), actions.withState(TROUBLE), actions.withState(["doing"])]);
    const due = all.filter((job) => (only ? job.id === only : !runs[job.id]?.at || nowMs() - Date.parse(runs[job.id].at) >= job.every * MINUTE - EARLY_MS));
    const out = [];
    for (const job of due) {
      try { out.push(await turn(job, chosen, runs[job.id] ?? {}, trouble, doing)); } catch (failure) { log(`autopilot: ${job.id}: ${plain(failure)}`); out.push({ id: job.id, error: plain(failure) }); }
    }
    const sum = (field) => out.reduce((n, one) => n + (one[field] ?? 0), 0);
    const broken = out.filter((one) => one.error);
    return {
      looked: out.length, did: sum("did"), failed: sum("failed"), stopped: out.filter((one) => one.stopped).length, jobs: out,
      summary: `${out.length} looked at, ${sum("did")} done${sum("failed") ? `, ${sum("failed")} failed` : ""}${broken.length ? `, ${broken.length} couldn't look` : ""}`,
      ...(broken.length ? { ok: false, error: broken.map((one) => `${one.id}: ${one.error}`).join("; ") } : {}),
    };
  }

  return {
    run,
    view: async (claims) => { adminOf(claims, admins, nowMs()); return view(); },
    needs,

    /** What it did since then, for the morning note. */
    async doneSince(since) { return (await actions.list({ since, limit: 500 })).filter((row) => row.state === "done" && row.by === BY_ITSELF.email).map(forPage); },

    async turnSwitch(claims, { id, on } = {}) {
      const { email: by } = requireRole(claims, admins, ["super-admin"], nowMs());
      const job = jobOr404(id);
      if (typeof on !== "boolean") throw new ControlError(400, "Say on or off.");
      const was = isOn(await choices(), job);
      if (was !== on) {
        await state.change(CHOICES, (now_) => ({ ...(now_ ?? {}), jobs: { ...(now_?.jobs ?? {}), [id]: { ...(now_?.jobs?.[id] ?? {}), on, by, at: iso() } } }));
        // Off and on again is a fresh start: what stopped it is behind it.
        await saveRun(id, { stopped: null, fails: 0, allow: 0 });
        await record(by, on ? "autopilot-on" : "autopilot-off", { job: id, title: job.title });
      }
      return view();
    },

    async pause(claims, { paused } = {}) {
      const { email: by } = requireRole(claims, admins, ["super-admin"], nowMs());
      if (typeof paused !== "boolean") throw new ControlError(400, "Say paused or not.");
      const was = Boolean((await choices()).paused);
      if (was !== paused) {
        await state.change(CHOICES, (now_) => ({ ...(now_ ?? {}), paused: paused ? { by, at: iso() } : null }));
        await record(by, paused ? "autopilot-paused" : "autopilot-resumed", {});
      }
      return view();
    },

    async choose(claims, { id, number } = {}) {
      const { email: by } = requireRole(claims, admins, ["super-admin"], nowMs());
      const job = jobOr404(id);
      if (!job.number || !Number.isInteger(number) || number < job.number.min || number > job.number.max) throw new ControlError(400, job.number ? `Pick a number from ${job.number.min} to ${job.number.max}.` : "There’s nothing to choose here.");
      const from = numberOf(await choices(), job);
      if (from !== number) {
        await state.change(CHOICES, (now_) => ({ ...(now_ ?? {}), jobs: { ...(now_?.jobs ?? {}), [id]: { ...(now_?.jobs?.[id] ?? {}), number, by, at: iso() } } }));
        await record(by, "autopilot-number", { job: id, title: job.title, from, to: number });
      }
      return view();
    },

    /** A person does it. It is looked for again first, so something settled since the page was opened is never done. */
    async press(claims, { id, keys } = {}) {
      const job = jobOr404(id);
      const { email: by } = requireRole(claims, admins, job.roles, nowMs());
      if (!Array.isArray(keys) || !keys.length || keys.length > WAITING_SHOWN || keys.some((key) => typeof key !== "string")) throw new ControlError(400, "Pick what to do first.");
      const chosen = await choices();
      const number = numberOf(chosen, job);
      const found = new Map((await job.find({ number, now: now() })).map((item) => [String(item.key), item]));
      const mine = [...new Set(keys)].filter((key) => found.has(key)).map((key) => found.get(key));
      if (!mine.length) { await saveRun(id, { waiting: [...found.values()].slice(0, WAITING_SHOWN).map(oneLine) }); throw new ControlError(409, "That has sorted itself out already."); }
      const results = [];
      for (const item of mine) results.push({ key: String(item.key), title: item.title, ...(await act(job, item, { claims, by, person: true, number })) });
      const over = new Set(results.filter((one) => !["failed", "tried"].includes(one.state)).map((one) => one.key));
      await state.change(RUNS, (was) => ({ ...(was ?? {}), [id]: { ...(was?.[id] ?? {}), waiting: (was?.[id]?.waiting ?? []).filter((one) => !over.has(one.key)) } }));
      const good = results.filter((one) => one.state === "done");
      const bad = results.find((one) => ["failed", "gave-up", "unsure", "tried", "no-help"].includes(one.state));
      if (!good.length && results.every((one) => one.state === "busy")) throw new ControlError(409, "Somebody is doing that already.");
      if (!good.length && results.length === 1) throw new ControlError(bad.state === "unsure" ? 502 : 409, bad.state === "unsure" ? `There was no clear answer, so it may or may not have gone through. ${bad.words}` : bad.words);
      return { results, done: good.length, view: await view() };
    },

    async look(claims, { id } = {}) {
      requireRole(claims, admins, ["super-admin"], nowMs());
      jobOr404(id);
      const result = await run({ only: id });
      if (result.error) throw new ControlError(502, `It couldn’t look: ${result.jobs[0].error}`);
      return view();
    },

    /** Starts a stopped job again. After "far more than usual" it may do that many this once; the next surprise stops it again. */
    async goOn(claims, { id } = {}) {
      const { email: by } = requireRole(claims, admins, ["super-admin"], nowMs());
      const job = jobOr404(id);
      const run = (await runsNow())[id];
      if (!run?.stopped) return view();
      await saveRun(id, { stopped: null, fails: 0, allow: run.stopped.why === "many" ? run.stopped.count : 0 });
      await record(by, "autopilot-again", { job: id, title: job.title, ...(run.stopped.why === "many" ? { count: run.stopped.count } : {}) });
      return view();
    },

    async seen(claims, { action } = {}) {
      const { email: by } = requireRole(claims, admins, ["super-admin", "support", "billing"], nowMs());
      const row = typeof action === "string" && /^[a-z-]+\.[0-9a-f]{24}$/.test(action) ? await actions.update(action, (was) => (was && TROUBLE.includes(was.state) ? { ...was, state: "left", at: iso(), seenBy: by } : null)) : null;
      if (!row) throw new ControlError(404, "That isn’t waiting for you any more.");
      await record(by, "autopilot-seen", { job: row.job, thing: row.title }, row.shopId);
      return view();
    },
  };
}

/** The hour there, 0 to 23. Toronto when the shop never said. */
export function hourIn(at, timeZone) {
  const say = (zone) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }).format(at));
  try { return say(timeZone || "America/Toronto"); } catch { return say("America/Toronto"); }
}

export function autopilotRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  const post = (path, name) => [`POST /api/control/autopilot/${path}`, (claims, request) => desk[name](claims, body(request))];
  return {
    "GET /api/control/autopilot": (claims) => desk.view(claims),
    ...Object.fromEntries([post("turn", "turnSwitch"), post("pause", "pause"), post("choose", "choose"), post("do", "press"), post("look", "look"), post("go-on", "goOn"), post("seen", "seen")]),
  };
}
