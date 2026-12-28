// The shop maker, run from sign-up (code plan 2.6). A sign-up is queued (signup.js); `sweep` (a scheduled function in
// the platform project, every minute) picks up queued shops and shops due another try, and runs the setup steps
// (setup/runner.js) for each. The runner already resumes at the failed step, holds a per-shop lock and logs every step
// to the registry and the shop's audit log, so a retry is simply another run.
//
// What the press sees (the sign-up page polls `GET /api/signup`):
//   queued       waiting for its turn
//   making       the steps are running
//   ready        the shop is live; the owner has their welcome email (setup step 14)
//   waiting      a step failed in a way a retry can fix: plain words, a "Try again" button, and an automatic try after
//                1, 5 and then 15 minutes
//   needs-help   a step stopped for a person (setup's "a person decides" stops): no button; it goes on the repair
//                queue (2.11) and the press is told we're on it
//
// Clients passed in:
//   signups    get / set / list (signup/fakes.js)
//   run        (shop, { again }?) -> runSteps result: { ok, ran, failedStep?, error?, locked? } (setup/runner.js with
//              shopSteps; `again` re-runs the plan's steps after an app is added or dropped)
//   registry   getProfile(shopId) -> profile | null (for the shop's address once it's ready); getShop(shopId) -> row
//              | null, whose `plan` billing keeps to the apps that are open (services/billing changePlan)
//
// Adding or dropping an app later (code plan 6.11): billing writes the registry row's `plan` (an added app at once, a
// dropped one when the month already paid for ends). `sweep` then finds each ready shop whose plan differs from the
// one its steps last ran with (`builtPlan` on the sign-up row) and runs the plan's steps again (setup/steps.js
// PLAN_STEPS): the added app's database, pages and link are made, and the profile's `apps` is rewritten, which is what
// both apps, the account page, the tips and the check-up read. A failure goes to the repair queue and is tried again
// after 15, 60 and then 240 minutes; the press's shop keeps working on its old plan meanwhile.
//   repairs    optional: report({ shopId, check, problem, detail }); passed(shopId, check) (control-room/repairs.js)
//   selfCheck  optional: check(shopId, { why }) (control-room/selfChecks.js): run once the shop is ready
//   line       optional: the sign-up (signup.js), whose admitFromLine() lets presses over the daily cap in first
//   billing    optional: { publishPlan(shopId) } (services/billing): once the shop's database exists, its plan is
//              written there (the trial banner) and onto the registry row (the control room); the trial itself began
//              at sign-up, before either place existed (plan 6.14)
//
// A press's own domain (setup guide "Your web address", signup/frontDoor.js saveDomain): once the shop is ready, the
// domain kept on the press's setup record is connected through the domain service in its one step, with www sent on to
// it and the domain made the shop's main address as soon as it is live. The owner's Allow link (or guide) waits in
// their admin under Settings › General, and the domain service emails them when it's live. A snag never holds the shop
// up: it goes on the repair queue and is tried again after 15, 60 and then 240 minutes.
//   presses    optional: get(pressId) -> the setup record (signup/pressRecord.js), read for `domain` and `freeName`
//   domains    optional: connect(shopId, domain, { main, www }) and connectFreeAddress(shopId) (services/domains
//              createDomainService): the shop's free address on the shop domain is connected first, for every shop
import { SignupError, personOf } from "./signup.js";
import { PLANS, PLAN_STEPS } from "../setup/steps.js";
import { latestByStep } from "../setup/runner.js";
import { offerOf } from "./kinds.js";

export const AUTO_TRIES = 3;
export const BACKOFF_MINUTES = Object.freeze([1, 5, 15]);
export const RETRY_GAP_SECONDS = 30;
/** A shop left in "making" this long had its worker crash or restart; sweep() and retry() rescue it. */
export const MAKING_STALE_MS = 10 * 60_000;
/** A step that is waiting on something that passes on its own (setup/runner.js StepWaiting) is looked at this often. */
export const WAIT_MINUTES = 5;
/** And a person is told once it has waited this long. */
export const WAIT_FOR_A_PERSON_MS = 24 * 60 * 60_000;
/** How long a sign-up waits while "Making new shops" is paused in the control room, before it looks again. */
export const PAUSED_MINUTES = 5;

export function isStaleMaking(row, nowMs = Date.now()) {
  if (row?.status !== "making") return false;
  const started = Date.parse(row.lastTryAt ?? "");
  return Number.isFinite(started) && nowMs - started >= MAKING_STALE_MS;
}

/** What each setup step is doing, in the press's words (setup/steps.js, later-steps.js, payments.js). */
export const STEP_WORDS = Object.freeze({
  1: "saving your shop's name",
  2: "making your shop's own space",
  3: "setting up your shop's sign-in",
  4: "switching on your shop's services",
  5: "making your shop's database and file storage",
  6: "writing your shop's settings",
  7: "locking your shop's data to you and your team",
  8: "starting your shop's checkout and email",
  9: "putting your shop's pages online",
  10: "setting up nightly backups",
  11: "checking your files are private",
  12: "adding your starter pages",
  13: "connecting your payments",
  14: "emailing you the way in",
  15: "checking everything works",
  16: "linking your shop and stockroom",
  17: "tidying up your shop's running costs",
  18: "setting your shop's spending limit",
  19: "switching on sign-in codes",
  20: "bringing over your look and your books",
});

// Setup steps stop "for a person" when what they find is neither done nor untouched: a retry can't fix those.
const NEEDS_A_PERSON = /a person|another press|outside the shops folder|marked for deletion|abandoned|anyone can read|has problems|choose another shop id|, not [a-z]+-[a-z]+\d/i;

/** Is this failure one a retry can fix? */
export const retryable = (error) => !NEEDS_A_PERSON.test(String(error ?? ""));

/** The shop the setup steps make, from a sign-up row. */
export function shopFromSignup(row, { testMode }) {
  return {
    shopId: row.shopId,
    // Opened from the front door's setup mode (18.8): step 20 hands that setup over (setup/handover.js).
    ...(row.pressId ? { pressId: row.pressId } : {}),
    pressName: row.pressName,
    ownerEmail: row.ownerEmail,
    plan: row.plan,
    country: row.country,
    currency: row.currency,
    ...(row.timeZone ? { timeZone: row.timeZone } : {}),
    // Stripe only (docs/decisions/2026-12-23-stripe-only.md), whatever an older sign-up row picked.
    paymentProvider: "stripe",
    // The sign-up question's answer (form.js QUESTION), or null when skipped: it shapes the first-week list (3.3).
    sellingToday: row.answer ?? null,
    // "What do you sell?" (form.js PUBLISHES, plans 6.2 and 10.1), or null when skipped: it suggests the shop's look (6.3) and starts its products as that kind.
    publishes: row.publishes ?? null,
    // "Anything else you'll sell?" (form.js ALSO_SELLS): the ways to sell (beta) the press asked for, when any.
    ...(Array.isArray(row.alsoSells) && row.alsoSells.length ? { alsoSells: row.alsoSells } : {}),
    // "What do you sell? Pick all that fit." (form.js PRODUCT_GROUPS): the kinds of things a product shop sells.
    ...(Array.isArray(row.productGroups) && row.productGroups.length ? { productGroups: row.productGroups } : {}),
    // Both (form.js SHOP_TYPES): a services shop that sells products too.
    ...(row.sellsProducts === true ? { sellsProducts: true } : {}),
    // The front door's tiles, the owner's own words and which side leads (kinds.js).
    ...offerOf(row),
    // French from a French sign-up browser (form.js): the welcome email goes in French before any plan email does.
    ...(row.language ? { language: row.language } : {}),
    testMode: testMode === true,
  };
}

/**
 * Where the press opens their shop from the sign-up page: the website's admin, or the stockroom for a press with the
 * stockroom alone (its own Hosting site, `<project id>-stockroom`, docs/shop-setup.md).
 */
export function openUrlOf(profile, shopId) {
  if (profile?.apps?.shop === false) return `https://${profile?.firebase?.projectId ?? shopId}-stockroom.web.app`;
  return `${profile?.siteUrl ?? `https://${shopId}.web.app`}/admin`;
}

/** How long a plan change waits before trying again after a failure: 15 minutes, then an hour, then four. */
export const PLAN_SYNC_BACKOFF_MINUTES = Object.freeze([15, 60, 240]);

/**
 * The steps' words, the steps a plan change runs again, and after which step each "Setting up your store" row is done
 * (signup/making.js), for the per-project steps (setup/later-steps.js). The shared system passes its own
 * (setup/sharedSteps.js SHARED_STEP_PLAN) as `steps`.
 */
export const OWN_STEP_PLAN = Object.freeze({ words: STEP_WORDS, planSteps: PLAN_STEPS, marks: Object.freeze({ address: 9, store: 15 }) });

// `paused` (optional): async () => whether the control room's "Making new shops" emergency switch is on. While it is,
// a sign-up waits in line (nothing is counted as a failure) and carries on by itself once it is off.
// `afterMade` (optional): async (shopId) => called once a shop is made, to switch on the features whose control room
// rollout covers it (control-room/featureFlags.js applyToNewShop). Its trouble never holds the press up.
export function createShopMaker({ signups, run, registry, repairs = null, selfCheck = null, line = null, billing = null, presses = null, domains = null, paused = null, afterMade = null, testMode = true, steps = OWN_STEP_PLAN, now = () => new Date() }) {
  const words = steps.words;
  const at = () => now().toISOString();
  const later = (minutes) => new Date(now().getTime() + minutes * 60_000).toISOString();

  /** The plan the shop's apps follow: the registry's (billing keeps it current) once the shop has one, else sign-up's. */
  // Every shop gets the website and the stockroom (10 November 2026): billing's every-app job moves an older shop's
  // plan to "both" in the registry, and the next sweep here builds the app it was missing (syncPlan).
  async function planFor(row) {
    const plan = (await registry.getShop?.(row.shopId))?.plan;
    return plan in PLANS ? plan : row.plan;
  }

  async function make(shopId) {
    let row = await signups.get(shopId);
    if (!row || row.status === "ready" || row.status === "needs-help") return row;
    // Being made this minute by another run (Open my shop starts it at once, while a sweep works down its list): leave
    // it be, or the person would read that their shop hit a snag.
    if (row.status === "making" && !isStaleMaking(row, now().getTime())) return row;
    // No shop is made for anyone who hasn't agreed to the terms, whatever put the row in the queue (24 December 2026).
    // Sign-up already refuses them (signup.js), so this only ever catches a row made some other way.
    if (!row.termsAcceptedAt) {
      row = { ...row, status: "needs-help", canRetry: false, nextTryAt: null, message: "Agree to Colophon's terms first. Write to us and we'll help you finish.", error: "no agreement to the terms on record" };
      await signups.set(shopId, row);
      if (repairs) await repairs.report({ shopId, check: "shop-maker", problem: "nobody has agreed to the terms for this shop, so it wasn't made", detail: row.error });
      return row;
    }
    if (paused && (await paused())) {
      row = { ...row, status: "waiting", nextTryAt: later(PAUSED_MINUTES), canRetry: false, message: "We're a little busy. Your shop is next in line, and we'll carry on in a few minutes. You don't need to do anything." };
      await signups.set(shopId, row);
      return row;
    }
    const plan = await planFor(row);
    const attempts = (row.attempts ?? 0) + 1;
    row = { ...row, status: "making", attempts, lastTryAt: at(), message: null, canRetry: false, nextTryAt: null };
    await signups.set(shopId, row);

    let result;
    try {
      result = await run(shopFromSignup({ ...row, plan }, { testMode }));
    } catch (error) {
      // The steps couldn't even start (a bug or a missing setting): a person looks, and the press can still retry.
      result = { ok: false, error: error?.message ?? String(error) };
    }

    if (result.ok) {
      const profile = await registry.getProfile(shopId);
      row = { ...row, status: "ready", readyAt: at(), siteUrl: profile?.siteUrl ?? `https://${shopId}.web.app`, openUrl: openUrlOf(profile, shopId), builtPlan: plan, failedStep: null, error: null, waitingSince: null, waitReportedAt: null, waitingReason: null };
      // Earlier trouble is over; then the self-checks look at the new shop (2.11). Their problems go to the repair
      // queue, never to the press's page, so they can't hold the press up.
      if (repairs?.passed) await repairs.passed(shopId, "shop-maker");
      await registry.updateShop(shopId, { builtPlan: plan });
      // The shop knows its plan from the first minute (plan 6.6). A snag here never holds the press up: it goes to the
      // repair queue, and the next billing change or the closing sweep writes the plan again.
      if (billing?.publishPlan) {
        try {
          await billing.publishPlan(shopId);
          if (repairs?.passed) await repairs.passed(shopId, "shop-plan");
        } catch (error) {
          if (repairs) await repairs.report({ shopId, check: "shop-plan", problem: "the shop could not be given its plan", detail: error?.message ?? String(error) });
        }
      }
      if (afterMade) {
        try {
          const out = await afterMade(shopId);
          if (out?.problems?.length && repairs) await repairs.report({ shopId, check: "feature-rollout", problem: "a feature the control room rolls out couldn't be switched on", detail: out.problems.map((p) => `${p.id}: ${p.problem}`).join("; ") });
        } catch (error) {
          if (repairs) await repairs.report({ shopId, check: "feature-rollout", problem: "a feature the control room rolls out couldn't be switched on", detail: error?.message ?? String(error) });
        }
      }
      if (selfCheck) {
        try {
          await selfCheck.check(shopId, { why: "the shop maker finished" });
        } catch { /* the daily sweep checks it again */ }
      }
      await signups.set(shopId, row);
      return (await connectAddresses(shopId)) ?? row;
    } else if (result.locked) {
      // Another run holds the shop (only after a crash, until its lock lapses): look again shortly.
      row = { ...row, status: "waiting", attempts: attempts - 1, nextTryAt: later(BACKOFF_MINUTES[0]), message: "Still working on it. We'll carry on in a minute.", canRetry: false };
    } else if (result.waiting) {
      // Something that passes on its own (Google securing the shop's new web address): no failure is counted, the
      // press is told plainly, and the sweep looks again in a few minutes. A person hears only if it lasts past a day.
      const waitingSince = row.waitingSince ?? at();
      const tooLong = now().getTime() - Date.parse(waitingSince) >= WAIT_FOR_A_PERSON_MS;
      row = {
        ...row, status: "waiting", attempts: attempts - 1, waitingSince, waitingReason: "securing-address", failedStep: result.failedStep ?? null, error: result.error ?? null, canRetry: false,
        nextTryAt: later(WAIT_MINUTES),
        message: "Your shop is made. Google is now securing its web address, which usually takes a few minutes and at most a few hours. It opens by itself, and we'll email you when it does.",
      };
      if (tooLong && !row.waitReportedAt && repairs) {
        await repairs.report({ shopId, check: "shop-maker", problem: `step ${result.failedStep} has waited over a day`, detail: result.error });
        row.waitReportedAt = at();
      }
    } else if (retryable(result.error)) {
      const doing = words[result.failedStep] ?? "setting up your shop";
      const auto = attempts < AUTO_TRIES;
      row = {
        ...row, status: "waiting", failedStep: result.failedStep ?? null, error: result.error ?? null, canRetry: true, waitingReason: null,
        nextTryAt: auto ? later(BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)]) : null,
        message: `We couldn't finish ${doing}. Nothing is lost: press Try again and we'll carry on from there${auto ? ", or wait and we'll try again ourselves in a few minutes" : ""}.`,
      };
      if (!auto && repairs) await repairs.report({ shopId, check: "shop-maker", problem: `step ${result.failedStep} keeps failing`, detail: result.error });
    } else {
      row = {
        ...row, status: "needs-help", failedStep: result.failedStep ?? null, error: result.error ?? null, canRetry: false, nextTryAt: null, waitingReason: null,
        message: `We couldn't finish ${words[result.failedStep] ?? "setting up your shop"}, and it needs a hand from us. We've been told, and we'll email you when it's done. You don't need to do anything.`,
      };
      if (repairs) await repairs.report({ shopId, check: "shop-maker", problem: `step ${result.failedStep} stopped for a person`, detail: result.error });
    }
    await signups.set(shopId, row);
    return row;
  }

  /**
   * One address step for a ready shop, tried until it is done (`key` on the sign-up row: { doneAt } or
   * { error, tries, nextTryAt }). `work()` answers what was connected, or null when there is nothing to do.
   */
  async function addressStep(shopId, key, check, work) {
    const row = await signups.get(shopId);
    if (!row || row.status !== "ready" || row[key]?.doneAt) return null;
    if (row[key]?.nextTryAt && row[key].nextTryAt > at()) return null;
    const tries = (row[key]?.tries ?? 0) + 1;
    let next;
    try {
      const answer = await work(row);
      if (!answer) return null;
      next = { ...row, [key]: { name: answer.name ?? null, doneAt: at(), state: answer.state ?? null, way: answer.way ?? null, tries } };
      if (repairs?.passed) await repairs.passed(shopId, check);
    } catch (error) {
      const minutes = PLAN_SYNC_BACKOFF_MINUTES[Math.min(tries - 1, PLAN_SYNC_BACKOFF_MINUTES.length - 1)];
      next = { ...row, [key]: { tries, error: error?.message ?? String(error), nextTryAt: later(minutes) } };
      if (repairs) await repairs.report({ shopId, check, problem: check === "free-address" ? "the shop's free address could not be connected" : "the press's own domain could not be connected", detail: error?.message ?? String(error) });
    }
    await signups.set(shopId, next);
    return next;
  }

  /**
   * The shop's addresses once it is ready: its free address on the shop domain (moth-press.<shop domain>), then the
   * domain the press brought in setup, made main once it works, with www sent on to it. Returns the row as left, or null
   * when there was nothing to do.
   */
  async function connectAddresses(shopId) {
    if (!domains) return null;
    // No shop domain set yet: nothing to give, so no reads for it on every sweep (cloud cost plan, 5 December 2026).
    const free = typeof domains.connectFreeAddress === "function" && domains.freeAddressesOn?.() !== false
      ? await addressStep(shopId, "freeAddress", "free-address", async (row) => {
        // The name the press picked in setup (`freeName`), if any; else its press name.
        const press = presses && row.pressId ? await presses.get(row.pressId) : null;
        const handle = typeof press?.freeName === "string" ? press.freeName : "";
        const answer = await domains.connectFreeAddress(shopId, { handle });
        return answer?.skipped ? null : answer;
      })
      : null;
    const own = presses ? await addressStep(shopId, "ownDomain", "own-domain", async (row) => {
      const press = row.pressId ? await presses.get(row.pressId) : null;
      const domain = typeof press?.domain === "string" ? press.domain : "";
      // None brought: done for good (setup is over, so none can be added there now).
      if (!domain) return { name: null };
      // The control room's "Own web addresses" rollout doesn't cover the shop yet: try again later, untouched.
      if (typeof domains.ownDomainsOpen === "function" && !(await domains.ownDomainsOpen(shopId))) return null;
      return { name: domain, ...(await domains.connect(shopId, domain, { main: true, www: true })) };
    }) : null;
    return own ?? free;
  }

  /**
   * Brings a ready shop's apps in line with its plan after an app was added or dropped. Returns null when there is
   * nothing to do (not ready, already in line, or waiting before another try), else what happened.
   */
  async function syncPlan(shopId) {
    let row = await signups.get(shopId);
    if (!row || row.status !== "ready") return null;
    const plan = await planFor(row);
    const built = row.builtPlan ?? row.plan;
    if (!(plan in PLANS) || plan === built) return null;
    if (row.planSync?.nextTryAt && row.planSync.nextTryAt > at()) return null;
    // Stopped until a person clears planSync, or a shop that is closed or gone: nothing to build.
    if (row.planSync?.plan === plan && row.planSync.needsHelp) return null;
    const shopRow = await registry.getShop?.(shopId);
    if (shopRow?.status === "abandoned" || ["closed", "deleted"].includes(shopRow?.closing?.stage)) return null;
    const tries = (row.planSync?.plan === plan ? row.planSync.tries ?? 0 : 0) + 1;
    let result;
    try {
      result = await run(shopFromSignup({ ...row, plan }, { testMode }), { again: [...steps.planSteps] });
    } catch (error) {
      result = { ok: false, error: error?.message ?? String(error) };
    }
    row = await signups.get(shopId) ?? row;
    if (result.ok) {
      await signups.set(shopId, { ...row, builtPlan: plan, openUrl: openUrlOf(await registry.getProfile(shopId), shopId), planSyncedAt: at(), planSync: null });
      // Billing's copies for the admins say an app is still being added until this matches the plan (shopPlan.js).
      await registry.updateShop(shopId, { builtPlan: plan });
      if (repairs?.passed) await repairs.passed(shopId, "plan-change");
      // The shop and, now, its stockroom (or only what is left) know the plan.
      if (billing?.publishPlan) {
        try { await billing.publishPlan(shopId); } catch (error) {
          if (repairs) await repairs.report({ shopId, check: "shop-plan", problem: "the shop could not be given its plan", detail: error?.message ?? String(error) });
        }
      }
      return { shopId, plan, from: built, status: "done" };
    }
    // Another run holds the shop: look again on the next sweep, without counting a try.
    if (result.locked) return { shopId, plan, from: built, status: "waiting" };
    // An error only a person can settle is not tried again on its own (as with making a shop): reported once.
    const needsHelp = !retryable(result.error);
    const minutes = PLAN_SYNC_BACKOFF_MINUTES[Math.min(tries - 1, PLAN_SYNC_BACKOFF_MINUTES.length - 1)];
    await signups.set(shopId, { ...row, planSync: { plan, tries, failedStep: result.failedStep ?? null, error: result.error ?? null, nextTryAt: needsHelp ? null : later(minutes), needsHelp } });
    if (repairs) await repairs.report({ shopId, check: "plan-change", problem: `the move from ${built} to ${plan} stopped at step ${result.failedStep ?? "?"}${needsHelp ? "; a person decides" : ""}`, detail: result.error });
    return { shopId, plan, from: built, status: needsHelp ? "needs-help" : "failed" };
  }

  /**
   * How far one shop's making has got, for setup mode's timeline (code plan 18.9): the sign-up row's status, how many
   * setup steps are done of how many, and what is happening now in the press's words (STEP_WORDS). Null when there is
   * no such shop. Read only; the step history is the registry's, so a retry picks up where the count stopped.
   */
  async function progress(shopId) {
    const row = typeof shopId === "string" && shopId ? await signups.get(shopId) : null;
    if (!row) return null;
    const numbers = Object.keys(words).map(Number);
    const latest = latestByStep(await Promise.resolve().then(() => registry.readSteps(shopId)).catch(() => []) ?? []);
    const ready = row.status === "ready";
    const next = numbers.find((n) => latest[n]?.status !== "done");
    const stale = isStaleMaking(row, now().getTime());
    // The web address it was really given, once it has one: setup's guess from its name can't know the letters added.
    const address = (await Promise.resolve().then(() => registry.getShop?.(shopId)).catch(() => null))?.freeAddress ?? "";
    return {
      status: row.status,
      done: ready ? numbers.length : numbers.filter((n) => latest[n]?.status === "done").length,
      total: numbers.length,
      ...(address ? { address } : {}),
      now: ready || !next || row.status !== "making" ? "" : words[next],
      message: row.status === "waiting" || row.status === "needs-help" ? row.message ?? "" : "",
      ...(row.waitingReason ? { waitingReason: row.waitingReason } : {}),
      ...(stale ? { staleMaking: true } : {}),
      // A retryable stop whose automatic tries are used up (or a stale crashed making run): Try again carries on.
      canRetry: (row.status === "waiting" && !!row.canRetry) || stale,
      openUrl: ready ? row.openUrl ?? null : null,
      // After which step each row of "Setting up your store" is done (signup/making.js).
      marks: steps.marks,
    };
  }

  return {
    make,
    syncPlan,
    progress,
    connectAddresses,

    /** Runs every queued shop and every shop due its automatic try. Returns what it did, per shop. */
    async sweep() {
      // Presses waiting for the day's room go first, so a shop let in now is made in this same run (plan 6.13).
      if (line) await line.admitFromLine();
      const nowIso = at();
      const nowMs = now().getTime();
      let queued, waiting, makingRows, ready;
      if (typeof signups.listByStatus === "function") {
        [queued, waiting, makingRows, ready] = await Promise.all([
          signups.listByStatus("queued"),
          signups.listByStatus("waiting"),
          signups.listByStatus("making"),
          signups.listByStatus("ready"),
        ]);
      } else {
        const all = await signups.list();
        queued = all.filter((r) => r.status === "queued");
        waiting = all.filter((r) => r.status === "waiting");
        makingRows = all.filter((r) => r.status === "making");
        ready = all.filter((r) => r.status === "ready");
      }
      const staleMaking = makingRows.filter((row) => isStaleMaking(row, nowMs));
      const due = [...queued, ...staleMaking, ...waiting.filter((row) => row.nextTryAt && row.nextTryAt <= nowIso)];
      const done = [];
      for (const row of due) {
        const after = await make(row.shopId);
        done.push({ shopId: row.shopId, status: after?.status });
      }
      // Ready shops whose plan changed since their steps last ran (an app added or dropped), and any own domain from
      // setup still to connect (a try that failed comes round again here). Skip shops with nothing pending so idle
      // sweeps do zero per-shop reads.
      const shopById = ready.length && typeof registry.listShops === "function"
        ? new Map((await registry.listShops()).map((s) => [s.shopId, s]))
        : null;
      for (const row of ready) {
        const regRow = shopById ? shopById.get(row.shopId) : await registry.getShop?.(row.shopId);
        const plan = regRow?.plan in PLANS ? regRow.plan : row.plan;
        const built = row.builtPlan ?? row.plan;
        const planPending = plan !== built && !(row.planSync?.nextTryAt && row.planSync.nextTryAt > nowIso) && !(row.planSync?.plan === plan && row.planSync.needsHelp);
        if (planPending) {
          const synced = await syncPlan(row.shopId);
          if (synced) done.push({ shopId: row.shopId, status: `plan-${synced.status}`, plan: synced.plan });
        }
        const freePending = Boolean(domains && typeof domains.connectFreeAddress === "function" && !row.freeAddress?.doneAt && !(row.freeAddress?.nextTryAt && row.freeAddress.nextTryAt > nowIso));
        const ownPending = Boolean(domains && presses && !row.ownDomain?.doneAt && !(row.ownDomain?.nextTryAt && row.ownDomain.nextTryAt > nowIso));
        if (freePending || ownPending) {
          const addressed = await connectAddresses(row.shopId);
          if (addressed) done.push({ shopId: row.shopId, status: "addresses", free: addressed.freeAddress?.name ?? null, own: addressed.ownDomain?.name ?? null });
        }
      }
      return done;
    },

    /**
     * The press's "Try again": queues the shop for the next sweep (within a minute). Only the shop's owner, only when
     * a retry can help, and not twice within half a minute.
     */
    async retry(claims, shopId) {
      const person = personOf(claims);
      const row = typeof shopId === "string" ? await signups.get(shopId) : null;
      if (!row || row.accountId !== person.accountId) throw new SignupError(404, "We can't find that shop on your account.");
      if (row.status === "ready") return { shopId, status: row.status };
      const nowMs = now().getTime();
      const staleMaking = isStaleMaking(row, nowMs);
      const stalledQueued = row.status === "queued" && row.createdAt && nowMs - Date.parse(row.createdAt) >= 90_000;
      if ((row.status === "queued" && !stalledQueued) || (row.status === "making" && !staleMaking)) {
        return { shopId, status: row.status };
      }
      if (!row.canRetry && !staleMaking && !stalledQueued) {
        throw new SignupError(409, "This one needs a hand from us, and we're on it. You don't need to do anything.");
      }
      if (!staleMaking && !stalledQueued && row.lastTryAt && nowMs - Date.parse(row.lastTryAt) < RETRY_GAP_SECONDS * 1000) {
        throw new SignupError(429, "We're still on it. Give it a moment before trying again.");
      }
      await signups.set(shopId, { ...row, status: "queued", message: null, canRetry: false, nextTryAt: null, waitingReason: null, attempts: 0 });
      return { shopId, status: "queued" };
    },
  };
}
