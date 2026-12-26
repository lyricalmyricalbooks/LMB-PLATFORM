// A whole job (shop helper plan, step 6): several of the safe changes, each with its day. The owner says yes once; each
// step is made on its day through shopActions, and only if it still does what was shown. Anything that would now come
// out differently waits for the owner instead. Kept in `helperJobs/{id}` (server only).
//
//   propose({ title, steps: [{ on, request }] })  shows every step, changes nothing
//   apply(id)    the yes: today's steps are made at once       run()      every job's due steps (the 15 minute sweep)
//   stop(id)     nothing further happens                       undo(id)   stop, and put back what was made
//   dismiss(id), list()
//
// With a `goal` (checked by shopGoals.js) the job is the plan to reach it: `goal.active` from the yes until it is
// stopped, undone or long over. A goal may have no steps yet.
"use strict";
const { actions: doing } = require("./shopDo");
const { shopDate } = require("./shared/preorder");
const { Refused, NOTHING } = require("./shopActions");
const { steady } = require("./shopDo/common");
const { kindsOf, metricsOfJob } = require("./shopApprovals");
const { aim } = require("./shopGoals");

const COLLECTION = "helperJobs";
const MAX_STEPS = 10;
const MAX_DAYS_AHEAD = 90;
const DAYS_TO_ANSWER = 7;
const LIST_LIMIT = 20;
const SWEEP_PAGE = LIST_LIMIT;
const MAX_SWEEP_PAGES = 100;
/** A step left "doing" this long was interrupted. */
const STUCK_MS = 10 * 60 * 1000;

const refuse = (message) => { throw new Refused(message); };
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
// By name: the test runner can load shopActions.js twice, and then `instanceof` says no.
const isRefused = (error) => error?.constructor?.name === "Refused";

/** A note carries the moment it was planned: the same note a minute later is still the same note. */
const timeless = (to) => (to?.createdAt ? { ...to, createdAt: "" } : to);
/** What a plan does, whatever the values are now: compared on the day with what was shown. */
const effect = ({ changes, make }) => JSON.stringify(make ? steady(make) : steady(changes.map((c) => [c.path || c.productId, c.variantId, c.field, timeless(c.to)]).sort()));

const settle = (job) => {
  if (job.status !== "running" && job.status !== "needs-you") return;
  if (job.steps.some((s) => s.status === "waiting" || s.status === "doing")) job.status = "running";
  else if (job.steps.some((s) => s.status === "needs-you")) job.status = "needs-you";
  else job.status = "done";
};

const stepIndex = (job, index) => {
  const i = typeof index === "number" ? index : typeof index === "string" && /^\d+$/.test(index.trim()) ? Number(index.trim()) : -1;
  if (!Number.isInteger(i) || i < 0 || i >= job.steps.length) refuse("That step isn't in this job.");
  return i;
};

function checkDay(value, at, label) {
  const today = shopDate(at);
  const last = shopDate(new Date(at.getTime() + MAX_DAYS_AHEAD * 86400000));
  const on = String(value || "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on) || Number.isNaN(Date.parse(on)) || new Date(on).toISOString().slice(0, 10) !== on || on < today || on > last) {
    refuse(`${label} needs a day between today and ${MAX_DAYS_AHEAD} days from now.`);
  }
  return on;
}

function createShopJobs({ db, actions, now = () => new Date() }) {
  const records = () => db.collection(COLLECTION);
  const view = (id, job) => ({
    id, title: job.title, status: job.status, createdAt: job.createdAt,
    ...(job.goal ? { goal: { aim: aim(job.goal), by: job.goal.by, start: job.goal.start ?? null, active: job.goal.active === true } } : {}),
    kinds: [...new Set(job.steps.flatMap((step) => kindsOf({ action: step.request.action, changes: step.shown.changes })))],
    steps: job.steps.map(({ on, summary, status, note, shown, request }) => ({
      on, summary, status, note: note || "", changes: shown.changes, make: shown.make,
      ...(shown.percentOff ? { percentOff: shown.percentOff } : request?.percentOff ? { percentOff: request.percentOff } : {}),
    })),
  });

  async function propose({ title, steps, goal } = {}, by = "", origin = {}) {
    const list = Array.isArray(steps) ? steps : [];
    if ((!list.length && !goal) || list.length > MAX_STEPS) refuse(`A job has between 1 and ${MAX_STEPS} steps.`);
    const at = now();
    const today = shopDate(at);
    const dated = list.map((step, i) => {
      const on = checkDay(step?.on || today, at, `Step ${i + 1}`);
      return { on, request: step?.request };
    }).sort((a, b) => a.on.localeCompare(b.on));
    const planned = [];
    // Each step is shown as it will be after the steps before it.
    const assume = [];
    for (const [i, { on, request }] of dated.entries()) {
      // A note on a customer is kept in one record only, where an erased customer's details are found and removed (privacyRequests.js).
      if (doing[request?.action]?.inside) refuse(`Step ${i + 1}: ask for a note on a customer on its own.`);
      let shown;
      try { shown = await actions.preview(request || {}, assume); }
      catch (error) {
        if (!isRefused(error)) throw error;
        // The same sale again halfway to a goal is one step too many, not a reason to have no plan.
        if (goal && error.message === NOTHING) continue;
        refuse(`Step ${i + 1}: ${error.message}`);
      }
      planned.push({ on, request, summary: shown.summary, shown, status: "waiting" });
      assume.push(...shown.changes);
    }
    const job = { title: String(title || "").trim().slice(0, 120) || planned[0]?.summary || "Goal", status: "proposed", steps: planned, ...(goal ? { goal } : {}), by, ...origin, createdAt: at.toISOString(), expiresAt: new Date(at.getTime() + DAYS_TO_ANSWER * 86400000).toISOString() };
    const ref = records().doc();
    await ref.set(job);
    return view(ref.id, job);
  }

  /** Reads the job, lets `change` edit it (return false to leave it), and saves it, all at once. */
  async function edit(id, change) {
    if (!isId(id)) refuse("That job isn't there.");
    return db.runTransaction(async (tx) => {
      const ref = records().doc(id);
      const snap = await tx.get(ref);
      if (!snap.exists) refuse("That job isn't there.");
      const job = structuredClone(snap.data());
      if ((await change(job, tx)) !== false) {
        settle(job);
        tx.set(ref, job);
      }
      return job;
    });
  }

  /** Makes one step, if it still does what was shown. */
  async function make(step) {
    const change = await actions.propose(step.request, "Shop helper job");
    if (effect(change) !== effect(step.shown)) {
      await actions.dismiss(change.id);
      return { status: "needs-you", note: "This would now come out differently. Ask again to see it." };
    }
    const done = await actions.apply(change.id, "Shop helper job");
    return { status: "done", changeId: change.id, note: done.status === "partly" ? "Some lines had changed and were left as they were." : "" };
  }

  async function runJob(id) {
    for (;;) {
      let index = -1;
      const job = await edit(id, (j) => {
        if (j.status !== "running") return false;
        const at = now();
        for (const step of j.steps) {
          if (step.status === "doing" && at.getTime() - step.startedAt > STUCK_MS) { step.status = "needs-you"; step.note = "This was interrupted. Check it."; }
        }
        // One at a time, in order.
        if (j.steps.some((s) => s.status === "doing")) index = -1;
        else index = j.steps.findIndex((s) => s.status === "waiting" && s.on <= shopDate(at));
        if (index >= 0) Object.assign(j.steps[index], { status: "doing", startedAt: at.getTime() });
      });
      if (index < 0) return view(id, job);
      let result;
      try { result = await make(job.steps[index]); }
      catch (error) {
        if (!isRefused(error)) console.error("shopJobs step failed", error);
        result = { status: "needs-you", note: isRefused(error) ? error.message : "That didn't work. Ask again." };
      }
      await edit(id, (j) => { Object.assign(j.steps[index], result); });
    }
  }

  async function apply(id, by = "", check = () => {}) {
    await edit(id, async (job, tx) => {
      if (job.status !== "proposed") return false;
      if (now().getTime() - Date.parse(job.createdAt) > DAYS_TO_ANSWER * 86400000) refuse("That plan is more than a week old. Ask again.");
      const kinds = [...new Set(job.steps.flatMap((step) => kindsOf({ action: step.request.action, changes: step.shown.changes })))];
      await check(kinds, metricsOfJob(job), tx);
      Object.assign(job, { status: "running", appliedBy: by, appliedAt: now().toISOString() });
      if (job.goal) job.goal = { ...job.goal, active: true, from: shopDate(now()) };
    });
    return runJob(id);
  }

  /** Re-previews and runs a drifted/failed step under the caller's transactional approval guard. */
  async function retryStep(id, index, by = "", check = () => {}) {
    let i = -1;
    let prevNote = "";
    let stepRequest = null;
    await edit(id, (job) => {
      if (job.status !== "running" && job.status !== "needs-you") {
        refuse(job.status === "proposed" ? "Say yes to the job first." : "That job isn't running any more.");
      }
      i = stepIndex(job, index);
      const step = job.steps[i];
      if (step.status !== "needs-you") {
        refuse(step.status === "done" ? "That step is already done." : step.status === "doing" ? "That step is being made right now. Try again in a minute." : "Only a step that needs you can be tried again.");
      }
      if (job.steps.some((s) => s.status === "doing")) refuse("A step is being made right now. Try again in a minute.");
      prevNote = step.note || "";
      stepRequest = structuredClone(step.request);
      Object.assign(step, { status: "doing", startedAt: now().getTime() });
    });

    let proposed = null;
    let done = null;
    try {
      proposed = await actions.propose(stepRequest, "Shop helper job");
      done = await actions.apply(proposed.id, by || "Shop helper job", check);
    } catch (error) {
      if (proposed?.id) await actions.dismiss(proposed.id).catch(() => {});
      const note = isRefused(error) && !error.message.startsWith("Only the owner") ? error.message : prevNote;
      await edit(id, (j) => {
        if (j.steps[i]?.status !== "doing") return false;
        delete j.steps[i].startedAt;
        Object.assign(j.steps[i], { status: "needs-you", note });
      });
      throw error;
    }

    const updated = await edit(id, (j) => {
      delete j.steps[i].startedAt;
      Object.assign(j.steps[i], {
        status: "done",
        changeId: done.id,
        summary: done.summary,
        shown: { summary: done.summary, changes: done.changes, make: done.make },
        note: done.status === "partly" ? "Some lines had changed and were left as they were." : "",
      });
    });
    return { job: view(id, updated), change: done };
  }

  /** Marks a waiting or needs-you step skipped and advances job status cleanly. */
  async function skipStep(id, index, by = "") {
    const updated = await edit(id, (job) => {
      if (job.status !== "running" && job.status !== "needs-you") {
        refuse(job.status === "proposed" ? "Say yes to the job first." : "That job isn't running any more.");
      }
      const i = stepIndex(job, index);
      const step = job.steps[i];
      if (step.status !== "needs-you" && step.status !== "waiting") {
        refuse("Only a waiting step or one that needs you can be skipped.");
      }
      delete step.startedAt;
      Object.assign(step, { status: "skipped", note: "", skippedBy: by, skippedAt: now().toISOString() });
    });
    return view(id, updated);
  }

  /** Moves a waiting or needs-you step to another day within 90 days. */
  async function rescheduleStep(id, index, on) {
    const day = checkDay(on, now(), "That step");
    const updated = await edit(id, (job) => {
      if (job.status !== "running" && job.status !== "needs-you") {
        refuse(job.status === "proposed" ? "Say yes to the job first." : "That job isn't running any more.");
      }
      const i = stepIndex(job, index);
      const step = job.steps[i];
      if (step.status !== "waiting" && step.status !== "needs-you") {
        refuse("Only a waiting step or one that needs you can be moved to another day.");
      }
      delete step.startedAt;
      Object.assign(step, { on: day, status: "waiting", note: "" });
    });
    return view(id, updated);
  }

  /** `allowed` is only asked when a job is waiting (the helper switched off pauses them all). */
  async function run(allowed = async () => true) {
    let checked = false;
    let afterId = "";
    for (let page = 0; page < MAX_SWEEP_PAGES; page += 1) {
      let query = records().where("status", "==", "running").orderBy("__name__").limit(SWEEP_PAGE);
      if (afterId) query = query.startAfter(afterId);
      const snap = await query.get();
      if (!snap.docs.length) return;
      if (!checked) {
        checked = true;
        if (!(await allowed())) return;
      }
      for (const doc of snap.docs) await runJob(doc.id);
      if (snap.docs.length < SWEEP_PAGE) return;
      const lastId = snap.docs[snap.docs.length - 1].id;
      if (!lastId || lastId === afterId) return;
      afterId = lastId;
    }
  }

  const halt = (job) => {
    for (const step of job.steps) if (step.status === "waiting" || step.status === "needs-you") Object.assign(step, { status: "stopped", note: "" });
    job.status = "stopped";
    if (job.goal) job.goal.active = false;
  };

  async function stop(id) {
    return view(id, await edit(id, (job) => {
      if (job.status !== "running" && job.status !== "needs-you" && !job.goal?.active) return false;
      halt(job);
    }));
  }

  async function undo(id, by = "") {
    const job = await edit(id, (j) => {
      if (j.status === "proposed" || j.status === "dismissed") refuse("There's nothing to undo.");
      if (j.status === "undone") return false;
      if (j.steps.some((s) => s.status === "doing")) refuse("A step is being made right now. Try again in a minute.");
      halt(j);
    });
    if (job.status === "undone") return view(id, job);
    // Newest first, so two changes to one thing come back in order.
    const results = [];
    for (let i = job.steps.length - 1; i >= 0; i -= 1) {
      const step = job.steps[i];
      if (step.status !== "done") continue;
      const change = await actions.undo(step.changeId, by);
      results.push([i, { status: "undone", note: change.skipped.length ? "Some of it had changed since and was left." : "" }]);
    }
    return view(id, await edit(id, (j) => { for (const [i, result] of results) Object.assign(j.steps[i], result); Object.assign(j, { status: "undone", undoneBy: by, undoneAt: now().toISOString() }); }));
  }

  async function dismiss(id) {
    return view(id, await edit(id, (job) => {
      if (job.status !== "proposed") refuse("That job was already answered.");
      job.status = "dismissed";
    }));
  }

  async function list() {
    const snap = await records().orderBy("createdAt", "desc").limit(LIST_LIMIT).get();
    const at = now().getTime();
    return snap.docs.map((d) => ({ id: d.id, job: d.data() }))
      .filter(({ job }) => job.status !== "dismissed" && !(job.status === "proposed" && at - Date.parse(job.createdAt) > DAYS_TO_ANSWER * 86400000))
      .map(({ id, job }) => view(id, job));
  }

  return { propose, apply, run, stop, undo, dismiss, list, retryStep, skipStep, rescheduleStep };
}

module.exports = { createShopJobs };
