// Pay what you use (Julian, 10 November 2026): each shop pays what it cost to run that month, at Google's own prices
// and with no markup, plus a flat platform fee ($5, the plan price in services/settings.js). This file is the pure
// money maths, so it is tested without Google or Stripe:
//
// - meterCost(meters): a shop's month of use priced line by line. `meters` is the per-shop month record the shared
//   system writes (usage/{shopId}_{YYYY-MM} in the platform project): counts (reads, writes, deletes, invocations,
//   computeGbSeconds, emails) and sizes averaged over the month (firestoreGb, storageGb) and the month's web traffic
//   (egressGb). Unknown or negative values count as 0.
// - runningCostCents({ meters, exportCents }): the meters when there are any, else the shop's own project's net cost
//   from Google's billing export (services/costs `costPerShop`), which is what a shop costs while each shop still has
//   its own project.
// - paidShare(...): the part of a month the plan was paid for. Time in the free trial, or paused for not paying
//   (stoppedTimes), costs nothing.
// - EXAMPLE_SHOPS / examples(settings): a quiet, a typical and a busy shop, priced the same way, for the pricing page.
//   The page's numbers come from here, so they move with the prices.
// - projectedCents(...): where a month is heading from its cost so far (a straight line), when only cents are known.
// - trialMonthCents(...): what a month would cost going by a free trial, for the email three days before it ends.
// - monthPace(...): so far and month end from a meter record, sizes kept apart from counts: the tracker and the email.
//
// Prices are in millionths of a dollar in the plan currency (CAD) per unit: Google's list prices for Montréal, where the
// shops run, and a per-email share of the Google Workspace mailbox that sends the platform's email
// (services/email/gmail.js). They, the exchange rate and the formula behind the examples live in waitlist/bill.js, so the
// pricing page's calculator and these examples can never disagree. Check them against Google's current price list
// before going live (docs/start-real-accounts.md).
import { MICROS, MONTHS, monthUse } from "../../waitlist/bill.js";

const DAY = 86_400_000;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** What each kind of use costs, in millionths of a dollar per unit, with the words a press sees. */
export const UNIT_PRICES = Object.freeze({
  reads: Object.freeze({ micros: MICROS.CAD.reads, words: "Database reads" }),
  writes: Object.freeze({ micros: MICROS.CAD.writes, words: "Database saves" }),
  deletes: Object.freeze({ micros: MICROS.CAD.deletes, words: "Database deletes" }),
  firestoreGb: Object.freeze({ micros: MICROS.CAD.firestoreGb, words: "Database storage" }),
  storageGb: Object.freeze({ micros: MICROS.CAD.storageGb, words: "Photo and file storage" }),
  egressGb: Object.freeze({ micros: MICROS.CAD.egressGb, words: "Web traffic" }),
  invocations: Object.freeze({ micros: MICROS.CAD.invocations, words: "Background jobs" }),
  computeGbSeconds: Object.freeze({ micros: MICROS.CAD.computeGbSeconds, words: "Background job time" }),
  emails: Object.freeze({ micros: MICROS.CAD.emails, words: "Emails sent" }),
});
export const METER_KEYS = Object.freeze(Object.keys(UNIT_PRICES));

const amountOf = (value) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

/** A month of use priced: { cents, lines: [{ kind, words, amount, cents }] } (lines rounded for show, cents summed exactly). */
export function meterCost(meters = {}) {
  let totalMicros = 0;
  const lines = METER_KEYS.map((kind) => {
    const amount = amountOf(meters?.[kind]);
    const micros = amount * UNIT_PRICES[kind].micros;
    totalMicros += micros;
    return { kind, words: UNIT_PRICES[kind].words, amount, cents: Math.round(micros / 10_000) };
  });
  return { cents: Math.round(totalMicros / 10_000), lines };
}

const hasMeters = (meters) => Boolean(meters) && METER_KEYS.some((kind) => amountOf(meters[kind]) > 0);

/**
 * A shop's running cost for a month in cents, or null when nothing is known yet: the meters when there are any, else
 * the export's net cost for the shop's own project (never below 0: a month of free-tier credits costs nothing).
 */
export function runningCostCents({ meters, exportCents } = {}) {
  if (hasMeters(meters)) return meterCost(meters).cents;
  if (Number.isInteger(exportCents)) return Math.max(0, exportCents);
  return null;
}

/** The first and next month's first moment of "2026-11", in UTC. */
export function monthBounds(month) {
  if (!MONTH.test(month ?? "")) throw new Error("the month must look like 2026-11");
  const [y, m] = month.split("-").map(Number);
  return { start: Date.UTC(y, m - 1, 1), end: Date.UTC(y, m, 1) };
}

/** The month before a time, "2026-10" for any day in November 2026 (UTC). */
export function previousMonth(time) {
  const d = new Date(time);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

/** "October 2026". */
export const monthWords = (month) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(monthBounds(month).start));

/**
 * The part of a month (0 to 1) the plan was paid for: from the later of the month's start and `paidFrom` (the trial's
 * end, or the plan's start when there was no trial) to the earlier of the month's end and `endedAt`, less the time the
 * shop was paused for not paying (`pauses`, stoppedTimes).
 */
export function paidShare({ month, paidFrom, endedAt, pauses = [] }) {
  const { start, end } = monthBounds(month);
  const from = Math.max(start, Number.isFinite(Date.parse(paidFrom ?? "")) ? Date.parse(paidFrom) : start);
  const to = Math.min(end, Number.isFinite(Date.parse(endedAt ?? "")) ? Date.parse(endedAt) : end);
  if (to <= from) return 0;
  const stopped = pauses.reduce((sum, pause) => sum + Math.max(0, Math.min(to, pause.to ? Date.parse(pause.to) : to) - Math.max(from, Date.parse(pause.from))), 0);
  return Math.round((Math.max(0, to - from - stopped) / (end - start)) * 1000) / 1000;
}

const UNPAID = new Set(["paused", "incomplete", "unpaid"]);
const ENDED = new Set(["canceled", "incomplete_expired"]);
/** Is this plan paused for not paying (or waiting for its first card)? A season's break the press chose is not, while it pays. */
export const stoppedForPay = (row) => row?.access === "paused" && (!row.seasonPause || UNPAID.has(row.status));

/** Has nothing to pay for: paused for not paying, or its plan has ended. */
const stopped = (row) => stoppedForPay(row) || ENDED.has(row?.status);

/**
 * When a shop was paused for not paying or closed, oldest first: [{ from, to }], the last with `to: null` while it still is
 * (Julian, 28 December 2026: no running costs build up then). `before` is the billing row as it was, `row` as it is
 * saved now. A pause from before this was kept starts at the row's `troubleSince`.
 */
export function stoppedTimes(before, row, at) {
  const times = before?.stoppedTimes ?? [];
  const running = times.length > 0 && !times.at(-1).to;
  if (stopped(row)) return running ? times : [...times, { from: (stoppedForPay(before) && before.troubleSince) || at, to: null }].slice(-24);
  if (running) return [...times.slice(0, -1), { ...times.at(-1), to: at }];
  return stoppedForPay(before) && before.troubleSince ? [...times, { from: before.troubleSince, to: at }] : times;
}

/** Where a month's running cost is heading from its use so far, in cents (a straight line from the days gone by). */
export function projectedCents({ soFarCents, now, month }) {
  const { start, end } = monthBounds(month);
  const gone = Math.min(Math.max(now - start, DAY), end - start);
  return Math.round((Math.max(0, soFarCents) * (end - start)) / gone);
}

/** The meters that are sizes kept all month (priced per GB-month), not counts that pile up day by day. */
export const SIZE_KEYS = Object.freeze(["firestoreGb", "storageGb"]);

/** How much of `month` has gone at `now`, from one day's worth to all of it (the straight line's divisor). */
export function monthGone({ now, month }) {
  const { start, end } = monthBounds(month);
  return Math.min(Math.max(now - start, DAY), end - start) / (end - start);
}

/**
 * A month in progress from its meter record: { soFarCents, monthEndCents }. Counts (reads, emails, pages shown…) go on
 * at the pace they came so far; sizes (photos and records kept) are already a whole month's average, so so far is the
 * part of the month gone and the month's end is their whole price. projectedCents' straight line would count a
 * month's storage once a day.
 */
export function monthPace({ meters, now, month }) {
  const gone = monthGone({ now, month });
  let counts = 0;
  let sizes = 0;
  for (const kind of METER_KEYS) {
    const micros = amountOf(meters?.[kind]) * UNIT_PRICES[kind].micros;
    if (SIZE_KEYS.includes(kind)) sizes += micros; else counts += micros;
  }
  return { soFarCents: Math.round((counts + sizes * gone) / 10_000), monthEndCents: Math.round((counts / gone + sizes) / 10_000) };
}

/** Fewer days than this say too little about a month. */
const TRIAL_DAYS_NEEDED = 3;

/**
 * What a month would cost to run going by a free trial, in cents, or null when too little is known. A trial can cross
 * into a new month, so `records` holds the meters of each month it touched, oldest first: counts are added up and
 * spread over the days since `from`, sizes are the newest month's average.
 */
export function trialMonthCents({ records, from, now }) {
  const known = (records ?? []).filter(hasMeters);
  const days = (now - Date.parse(from ?? "")) / DAY;
  if (!known.length || !(days >= TRIAL_DAYS_NEEDED)) return null;
  let micros = 0;
  for (const kind of METER_KEYS) {
    const used = SIZE_KEYS.includes(kind) ? amountOf(known.at(-1)[kind]) : (known.reduce((sum, meters) => sum + amountOf(meters[kind]), 0) / days) * (365 / 12);
    micros += used * UNIT_PRICES[kind].micros;
  }
  return Math.round(micros / 10_000);
}

/** Three shops priced the same way, for the pricing page and help: what a month of each costs to run. */
export const EXAMPLE_SHOPS = Object.freeze([
  ["quiet", "A quiet shop", "About 500 visits a month"],
  ["typical", "A typical shop", "About 2,000 visits and 40 orders a month"],
  ["busy", "A busy shop", "About 15,000 visits and 300 orders a month"],
].map(([id, name, line]) => Object.freeze({ id, name, line, meters: Object.freeze(monthUse(MONTHS[id])) })));

/** Each example shop's month: { id, name, line, runningCents, feeCents, totalCents } at the plan fee `feeCents`. */
export const examples = (feeCents) => EXAMPLE_SHOPS.map(({ id, name, line, meters }) => {
  const runningCents = meterCost(meters).cents;
  return { id, name, line, runningCents, feeCents, totalCents: runningCents + feeCents };
});

/** The bill a press's running cost may pass before they're told, unless they choose their own: $25. */
export const DEFAULT_ALERT_CENTS = 2500;

/**
 * Above this many cents a month of files kept (storageGb, the platform's home currency) the shop's admin says so on its
 * Alerts page (Digital D3b, the plan's decision 4: big download files and videos add up). A month of storage is priced
 * whole, as monthPace does for sizes.
 */
export const STORAGE_NOTE_CENTS = 500;
export const storageMonthCents = (meters) => Math.round(amountOf(meters?.storageGb) * UNIT_PRICES.storageGb.micros / 10_000);
