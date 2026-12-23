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
const { kindsOf } = require("./shopApprovals");
const { aim } = require("./shopGoals");

const COLLECTION = "helperJobs";
const MAX_STEPS = 10;
const MAX_DAYS_AHEAD = 90;
const DAYS_TO_ANSWER = 7;
const LIST_LIMIT = 20;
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

function createShopJobs({ db, actions, now = () => new Date() }) {
  const records = () => db.collection(COLLECTION);
  const view = (id, job) => ({
    id, title: job.title, status: job.status, createdAt: job.createdAt,
    ...(job.goal ? { goal: { aim: aim(job.goal), by: job.goal.by, start: job.goal.start ?? null, active: job.goal.active === true } } : {}),
    kinds: [...new Set(job.steps.flatMap((step) => kindsOf({ action: step.request.action, changes: step.shown.changes })))],
    steps: job.steps.map(({ on, summary, status, note, shown }) => ({ on, summary, status, note: note || "", changes: shown.changes, make: shown.make })),
  });

  async function propose({ title, steps, goal } = {}, by = "", origin = {}) {
    const list = Array.isArray(steps) ? steps : [];
    if ((!list.length && !goal) || list.length > MAX_STEPS) refuse(`A job has between 1 and ${MAX_STEPS} steps.`);
    const at = now();
    const today = shopDate(at);
    const last = shopDate(new Date(at.getTime() + MAX_DAYS_AHEAD * 86400000));
    const dated = list.map((step, i) => {
      const on = String(step?.on || today).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(on) || Number.isNaN(Date.parse(on)) || on < today || on > last) refuse(`Step ${i + 1} needs a day between today and ${MAX_DAYS_AHEAD} days from now.`);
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
      if (change(job) !== false) {
        if (job.status === "running" && !job.steps.some((s) => s.status === "waiting" || s.status === "doing")) job.status = "done";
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
    await edit(id, (job) => {
      if (job.status !== "proposed") return false;
      if (now().getTime() - Date.parse(job.createdAt) > DAYS_TO_ANSWER * 86400000) refuse("That plan is more than a week old. Ask again.");
      check([...new Set(job.steps.flatMap((step) => kindsOf({ action: step.request.action, changes: step.shown.changes })))]);
      Object.assign(job, { status: "running", appliedBy: by, appliedAt: now().toISOString() });
      if (job.goal) job.goal = { ...job.goal, active: true, from: shopDate(now()) };
    });
    return runJob(id);
  }

  /** `allowed` is only asked when a job is waiting (the helper switched off pauses them all). */
  async function run(allowed = async () => true) {
    const snap = await records().where("status", "==", "running").limit(LIST_LIMIT).get();
    if (!snap.docs.length || !(await allowed())) return;
    for (const doc of snap.docs) await runJob(doc.id);
  }

  const halt = (job) => {
    for (const step of job.steps) if (step.status === "waiting") Object.assign(step, { status: "stopped", note: "" });
    job.status = "stopped";
    if (job.goal) job.goal.active = false;
  };

  async function stop(id) {
    return view(id, await edit(id, (job) => { if (job.status !== "running" && !job.goal?.active) return false; halt(job); }));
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

  return { propose, apply, run, stop, undo, dismiss, list };
}

module.exports = { createShopJobs };
