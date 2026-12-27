// Get started nudges (code plan 17.14; one a day since the sign-up to open shop plan, move 5, 25 November 2026): while a
// press's shop isn't open, at most one email a day naming the one next step on Home's list ("One step from open: add
// your first book"). Pure: which stage is next (the cards on Home the shop can't open without, apps/shop/src/app/admin/overview/setupCards.ts), and
// whether a nudge is due today. Day 0 is the welcome email (setup step 14), so nudges start on day 1 and stop on day
// 10, before the trial's last days, which belong to the billing emails.
// The daily sweep (index.js) sends these when the platform setting START_NUDGES is `instead` (the default since move 5:
// in place of that day's setup tip, so a press never gets two emails in a day) or `beside`; `hold` sends none.
//
// A nudge is sent at most once per stage (`record.startNudges[stage]`), so a press that finishes a stage is never nudged
// about it again, and a press that is stuck on one stage hears about it once.

import { sellsServices } from "../../shared/sells/sells.js";

/** The days a nudge may go out on: from the day after sign-up to day 10 (from day 11 the billing emails speak). */
export const START_NUDGE_FIRST_DAY = 1;
export const START_NUDGE_LAST_DAY = 10;

/** A services shop that sells no products has no shipping stage (servicesSetup.ts servicesOnly). */
const servicesOnly = (d) => sellsServices(d?.sells || d?.publishes || null) && d?.sellsProducts !== true;

/** A card is done when the shop really has the thing (`progress.done`, saved by the admin) or its page recorded it. */
const has = (d, ...steps) => steps.some((id) => d.progress?.done?.includes(id));
const did = (marker) => !!marker && marker.skipped !== true;

/**
 * What a shop can't open without, in the order Home suggests it, and what says each one is done. `platform` stages only
 * exist for a shop whose cards go through the platform (plan 17.10). Delivery, contact details and policies are not here:
 * they start filled in, and the "Open your shop?" window asks for what is missing. Keep in step with setupCards.ts.
 */
export const START_STAGES = Object.freeze([
  { id: "look", done: (d) => !!d.welcome },
  { id: "bring", done: (d) => did(d.bring) || has(d, "add-books", "bring-books", "import-spreadsheet"), products: true },
  { id: "services", done: (d) => did(d.bring) || has(d, "add-services"), services: true },
  { id: "payments", done: (d) => did(d.payments) || has(d, "payments"), platform: true },
  { id: "hours", done: (d) => has(d, "hours"), services: true },
  { id: "final", done: (d) => d.finalCheck?.opened === true },
]);

/**
 * The words of each stage's nudge, in the same shape as the setup tips (index.js TIPS): the step (the subject reads
 * "One step from open: <step>"), paragraphs, a button. Every button opens Home, where the card is.
 */
export const START_NUDGE_WORDS = Object.freeze({
  look: { subject: "Choose your website", paragraphs: ["Pick the one that feels closest, then add your logo and colours. You see your own shop change as you go.", "You can change it at any time, before or after you open."], action: "Open Home", hash: "overview" },
  bring: { subject: "Add your first book", paragraphs: ["A photo, a name and a price are enough to start. If you sell somewhere else now, bring your books over in one go instead.", "Your shop stays private while you work."], action: "Open Home", hash: "overview" },
  services: { subject: "Add your first service", paragraphs: ["Name it, say how long it takes and what it costs. Clients book it straight from your website.", "You can add more services at any time."], action: "Open Home", hash: "overview" },
  payments: { subject: "Set up getting paid", paragraphs: ["Tell the card company where to send your money. Their own secure page asks for your bank details, and you come straight back.", "Sales go straight to your bank, and Colophon never holds your money."], action: "Open Home", hash: "overview" },
  hours: { subject: "Set when people can book", paragraphs: ["Clients are only offered times inside your hours, so set the days and times you work.", "You can block a day off at any time."], action: "Open Home", hash: "overview" },
  final: { subject: "Open your shop", paragraphs: ["Your shop stays private until you open it. Everything it needs is in place.", "Press Open my shop on Home when you're ready. You can close it again at any time."], action: "Open Home", hash: "overview" },
});

/**
 * The same nudges for a shop with the new way to start (control-room/features.js `newstart`, 27 December 2026): plainer
 * words, and a button that opens the page itself (`#overview/start/<page>`, admin overview/startCards.ts) instead of Home.
 */
export const NEW_START_WORDS = Object.freeze({
  look: { subject: "Choose a website", paragraphs: ["Pick the one that feels closest. Your name goes on it straight away, and you can change it at any time."], action: "Choose a website", hash: "overview/start/look" },
  bring: { subject: "Add a product", paragraphs: ["A photo, a name and a price are enough to start. No photo yet? Use a drawing for now.", "Everything you've done so far is saved, and your shop stays private until you open it."], action: "Add a product", hash: "overview/start/product" },
  services: { subject: "Add a service", paragraphs: ["A name, a length and a price are enough to start.", "Everything you've done so far is saved, and your shop stays private until you open it."], action: "Add a service", hash: "overview/start/service" },
  payments: { subject: "Get paid", paragraphs: ["About 5 minutes on Stripe's own page, with your bank details and an ID. You come straight back.", "If you stopped halfway, it opens where you left off."], action: "Get paid", hash: "overview/start/pay" },
  hours: { subject: "Set when people can book", paragraphs: ["Your days, your hours and the place. People are only offered times inside them."], action: "Set my hours", hash: "overview/start/hours" },
  final: { subject: "Open your shop", paragraphs: ["Everything your shop needs is in place. Have a last look, then let people in.", "You can close it again at any time."], action: "Open Home", hash: "overview" },
});
const HOW_MANY = ["", "One thing", "Two things", "Three things", "Four things"];
/** "Two things left before you can open: add a product". `left` counts opening as one unless Stripe is still checking (stagesLeft); it is what the rest is for, so it isn't said. */
export function newStartSubject(step, stage, left, checking = false) {
  if (stage === "final") return "Your shop is ready to open";
  const things = checking ? left : left - 1;
  return `${HOW_MANY[things] ?? `${things} things`} left before you can open: ${step[0].toLowerCase()}${step.slice(1)}`;
}

/** The stages still to do for this press, in order: empty when the run is finished, not in use, or a stockroom-only plan. */
export function stagesLeft(doc, { platformCards = false, open = false, checking = false } = {}) {
  if (!doc || doc.plan === "stockroom" || open) return [];
  // Older shops chose a look before the run existed (no `firstRun`, nothing else done): they never had a run.
  if (doc.welcome && !doc.welcome.firstRun && !doc.details && !doc.bring) return [];
  const services = servicesOnly(doc);
  return START_STAGES.filter((stage) => {
    if (stage.platform && !platformCards) return false;
    // Stripe has everything and is looking at it: nothing for the owner to do.
    if (stage.id === "payments" && checking) return false;
    if (stage.products && services) return false;
    if (stage.services && !services) return false;
    return !stage.done(doc);
  }).map((stage) => stage.id)
    // With Stripe still looking, the shop can't open yet, so "open it" would be wrong.
    .filter((id) => !(id === "final" && checking));
}

/** The first stage of the run that is not done yet, or null. */
export function nextStartStage(doc, opts = {}) {
  return stagesLeft(doc, opts)[0] ?? null;
}

/** The email's subject: how close the press is, and the one next step. */
export function nudgeSubject(step, left) {
  const next = step[0].toLowerCase() + step.slice(1);
  return left <= 1 ? `One step from open: ${next}` : `${left} steps from open. Next: ${next}`;
}

/** Today, when it is a day a nudge may go out on; null otherwise. */
export function nudgeDayOf(day) {
  if (day === null || day === undefined) return null;
  return day >= START_NUDGE_FIRST_DAY && day <= START_NUDGE_LAST_DAY ? day : null;
}

/**
 * Whether a nudge is due today, and for which stage. `record` is the sweep's own row for the shop (`startNudges`, `off`).
 * Returns { nudge: { day, stage, left } } (`left`: stages still to do, this one included) or { nudge: null, why }.
 */
export function startNudgeDue({ day, doc, platformCards = false, open = false, checking = false, record }) {
  if (record?.off) return { nudge: null, why: "tips-off" };
  const nudgeDay = nudgeDayOf(day);
  if (nudgeDay === null) return { nudge: null, why: "not-a-nudge-day" };
  const left = stagesLeft(doc, { platformCards, open, checking });
  if (!left.length) return { nudge: null, why: "nothing-to-nudge" };
  const stage = left[0];
  if (record?.startNudges?.[stage]) return { nudge: null, why: "already-sent" };
  // One a day at most: a press that finishes a stage after today's nudge hears about the next one tomorrow.
  if (Object.values(record?.startNudges ?? {}).some((sent) => sent?.day === nudgeDay)) return { nudge: null, why: "already-sent" };
  return { nudge: { day: nudgeDay, stage, left: left.length }, why: "due" };
}
