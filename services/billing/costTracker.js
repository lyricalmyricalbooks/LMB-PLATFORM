// The running-cost tracker a shop owner sees in Settings › Billing (Julian, 14 November 2026): what the shop has cost
// to run so far this month, in plain groups, where the month is heading, the bill that will come of it, and how it
// compares with the months before. Pure maths over the same numbers the bill is made from (runningCost.js), so it is
// tested without Google or Stripe; billing.costTracker reads the shop's records and puts the money into words.
//
// - costGroups(meters, rate): the nine meters as five things a press recognises, biggest first.
// - trackerFigures({...}): everything the page shows, in cents of the press's billing currency.
// - taxOn(cents, { taxCents, beforeTaxCents }): tax on an estimate at the rate the press's next bill is taxed at.
//
// Estimates only: the bill itself is made from the month's final numbers (meters.js reconciles them with Google's own
// bill), and Stripe works out the tax. Nothing here changes what anyone pays.
import { DEFAULT_ALERT_CENTS, SIZE_KEYS, UNIT_PRICES, monthBounds, monthGone, monthPace, monthWords, paidShare } from "./runningCost.js";

const DAY = 86_400_000;
const amountOf = (value) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);
const whole = (n) => new Intl.NumberFormat("en-CA", { maximumFractionDigits: 0 }).format(Math.round(n));
const sized = (gb) => (gb >= 1 ? `${new Intl.NumberFormat("en-CA", { maximumFractionDigits: 1 }).format(gb)} GB` : `${whole(gb * 1000)} MB`);
const count = (n, one, many) => `${whole(n)} ${Math.round(n) === 1 ? one : many}`;

function frenchUse(id, meters) {
  const number = value => Math.round(value).toLocaleString("fr-CA");
  const size = gb => gb >= 1 ? gb.toLocaleString("fr-CA", { maximumFractionDigits: 1 }) + " Go" : number(gb * 1000) + " Mo";
  const m = key => amountOf(meters?.[key]);
  if (id === "visitors" && m("egressGb")) return size(m("egressGb")) + " de pages et de photos affichées"
    + (m("fileGb") ? ", dont " + size(m("fileGb")) + " de téléchargements" : "");
  if (id === "storage" && m("storageGb")) return size(m("storageGb")) + " de fichiers conservés";
  if (id === "records" && m("reads") + m("writes")) return "Environ " + number(m("reads") + m("writes")) + " lectures et enregistrements";
  if (id === "work" && m("invocations")) return number(m("invocations")) + (Math.round(m("invocations")) === 1 ? " tâche exécutée" : " tâches exécutées");
  if (id === "emails" && m("emails")) return number(m("emails")) + (Math.round(m("emails")) === 1 ? " courriel envoyé" : " courriels envoyés");
  return "";
}

/** The groups a press sees, each made of the meters it adds up, with the words for how much was used. */
export const COST_GROUPS = Object.freeze([
  // fileGb is the part of the traffic that was bought files handed out (Digital D3), already inside egressGb.
  Object.freeze({ id: "visitors", words: "Visitors", kinds: ["egressGb"], used: (m) => (amountOf(m.egressGb) ? `${sized(m.egressGb)} of pages and photos shown${amountOf(m.fileGb) ? `, ${sized(m.fileGb)} of it downloads` : ""}` : "") }),
  Object.freeze({ id: "storage", words: "Photos and files", kinds: ["storageGb"], used: (m) => (amountOf(m.storageGb) ? `${sized(m.storageGb)} kept` : "") }),
  Object.freeze({ id: "work", words: "Orders and upkeep", kinds: ["invocations", "computeGbSeconds"], used: (m) => (amountOf(m.invocations) ? count(m.invocations, "task run", "tasks run") : "") }),
  // The shop's share of the shared database (services/usage/meters.js shareDatabase), so the words say "about".
  Object.freeze({ id: "records", words: "Shop records", kinds: ["reads", "writes", "deletes", "firestoreGb"], used: (m) => (amountOf(m.reads) + amountOf(m.writes) ? `About ${whole(amountOf(m.reads) + amountOf(m.writes))} looks and saves` : "") }),
  Object.freeze({ id: "emails", words: "Emails", kinds: ["emails"], used: (m) => (amountOf(m.emails) ? count(m.emails, "email sent", "emails sent") : "") }),
]);

/**
 * A month of use as the five groups: [{ id, words, used, cents }], biggest first (ties keep the order above). `rate`
 * turns the platform's home currency into the press's (1 for a Canadian press). The groups' cents add up to `total`
 * exactly when it is given (the month's cost as billed), so the list never disagrees with the figure above it.
 * `sizeShare` is the part of the month a size (photos and records kept) is priced for: the month gone so far, or 1.
 */
export function costGroups(meters = {}, rate = 1, total = null, sizeShare = 1) {
  const groups = COST_GROUPS.map((group) => {
    const micros = group.kinds.reduce((sum, kind) => sum + amountOf(meters?.[kind]) * (UNIT_PRICES[kind]?.micros ?? 0) * (SIZE_KEYS.includes(kind) ? sizeShare : 1), 0);
    return { id: group.id, words: group.words, used: group.used(meters ?? {}), usedFr: frenchUse(group.id, meters), cents: Math.round((micros / 10_000) * rate) };
  });
  if (Number.isInteger(total)) {
    // Rounding (and a reconciled month's shared-out costs) land on the biggest group, so the rows sum to the total.
    const gap = total - groups.reduce((sum, g) => sum + g.cents, 0);
    const biggest = groups.reduce((best, g) => (g.cents > best.cents ? g : best), groups[0]);
    biggest.cents = Math.max(0, biggest.cents + gap);
  }
  return groups.map((g, index) => ({ ...g, index })).sort((a, b) => b.cents - a.cents || a.index - b.index).map(({ index, ...g }) => g);
}

/**
 * Why this month's running cost is moving, in up to three plain lines ("More visitors: 12 GB of pages and photos, up from
 * 9 GB last month"). `record` is the month so far, taken at its pace to the month's end; `before` is last month's whole
 * record. Empty when either is missing, or when nothing moved by more than a tenth and two cents.
 */
export function costReasons({ record, before, month, now }) {
  if (!record || !before) return [];
  const gone = monthGone({ now, month });
  if (!(gone > 0.1)) return [];
  const pace = Object.fromEntries(Object.entries(record).filter(([, n]) => typeof n === "number").map(([kind, n]) => [kind, SIZE_KEYS.includes(kind) ? n : n / gone]));
  const was = new Map(costGroups(before).map((g) => [g.id, g]));
  const amount = {
    visitors: (m) => sized(amountOf(m.egressGb)), storage: (m) => sized(amountOf(m.storageGb)), work: (m) => count(m.invocations ?? 0, "task", "tasks"),
    records: (m) => `${whole(amountOf(m.reads) + amountOf(m.writes))} looks and saves`, emails: (m) => count(m.emails ?? 0, "email", "emails"),
  };
  const names = { visitors: ["More visitors", "Fewer visitors"], storage: ["More photos and files kept", "Fewer photos and files kept"], work: ["More orders and upkeep", "Less orders and upkeep"], records: ["More use of your shop's records", "Less use of your shop's records"], emails: ["More emails", "Fewer emails"] };
  return costGroups(pace)
    .map((g) => ({ ...g, was: was.get(g.id)?.cents ?? 0 }))
    .filter((g) => Math.abs(g.cents - g.was) > Math.max(2, g.was * 0.1))
    .sort((a, b) => Math.abs(b.cents - b.was) - Math.abs(a.cents - a.was)).slice(0, 3)
    .map((g) => `${names[g.id][g.cents > g.was ? 0 : 1]}: heading for ${amount[g.id](pace)}, ${amount[g.id](before)} last month`);
}

/** The months before `month`, newest last: ["2026-06", …, "2026-10"] for (2026-11, 5). */
export function monthsBefore(month, howMany) {
  const { start } = monthBounds(month);
  const d = new Date(start);
  return Array.from({ length: howMany }, (_, i) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (howMany - i), 1)).toISOString().slice(0, 7));
}

/** Tax on `cents` at the rate of a bill whose tax was `taxCents` on `beforeTaxCents`; null when that bill tells nothing. */
export function taxOn(cents, { taxCents, beforeTaxCents } = {}) {
  if (!Number.isInteger(taxCents) || !Number.isInteger(beforeTaxCents) || beforeTaxCents <= 0 || taxCents < 0) return null;
  return Math.round((Math.max(0, cents) * taxCents) / beforeTaxCents);
}

/**
 * Everything the tracker shows, in cents of the press's currency.
 *   month       "2026-11", the month `now` (ms) is in
 *   record      the shop's meter record for the month so far, or null when nothing is measured yet
 *   history     { [month]: cents } of earlier months' running cost as billed (billing's `runningCosts`)
 *   feeCents    the monthly platform fee
 *   rate        home currency to the press's currency (1 at home); null when it isn't known yet
 *   alertCents  the amount the press asked to be told about (0 = off)
 *   paidFrom    when the plan starts being paid for (the trial's end): a trial month costs nothing
 */
export function trackerFigures({ month, now, record = null, history = {}, feeCents = 0, rate = 1, alertCents = DEFAULT_ALERT_CENTS, paidFrom = null }) {
  const { start, end } = monthBounds(month);
  const days = Math.round((end - start) / DAY);
  const day = Math.min(days, Math.max(1, Math.ceil((now - start) / DAY)));
  const measured = Boolean(record) && Number.isFinite(rate) && rate > 0;
  // The same pace the heads-up email uses (counts at their pace so far, sizes for the whole month), so the page and
  // the email never disagree.
  const pace = measured ? monthPace({ meters: record, now, month }) : null;
  const soFar = measured ? Math.round(pace.soFarCents * rate) : null;
  const groups = measured ? costGroups(record, rate, soFar, monthGone({ now, month })) : [];
  const monthEnd = measured ? Math.round(pace.monthEndCents * rate) : null;
  const share = paidShare({ month, paidFrom });
  const running = monthEnd === null ? null : Math.round(monthEnd * share);
  const beforeTax = running === null ? null : feeCents + running;

  const past = monthsBefore(month, 5).map((m) => ({ month: m, cents: Number.isInteger(history?.[m]?.cents) ? history[m].cents : null }));
  const known = past.filter((p) => p.cents !== null);
  const last = known.at(-1) ?? null;
  const average = known.length ? Math.round(known.reduce((sum, p) => sum + p.cents, 0) / known.length) : null;
  // Against last month, only when both are worth comparing (a few cents either way isn't a trend).
  const change = last && monthEnd !== null && last.cents >= 50 ? Math.round(((monthEnd - last.cents) / last.cents) * 100) : null;

  const limit = Number.isInteger(alertCents) && alertCents > 0 ? alertCents : 0;
  // The heads-up watches the fee plus the whole month's running cost, as billing.runningCostAlerts does.
  const watched = monthEnd === null ? null : feeCents + monthEnd;
  return {
    month, monthWords: monthWords(month), day, days, measured,
    soFar, groups, monthEnd, share,
    estimate: { fee: feeCents, running, beforeTax, freeTrial: share === 0 },
    trend: [...past, { month, cents: monthEnd, now: true }],
    lastMonth: last, average, change,
    alert: { cents: limit, on: limit > 0, watched, passing: limit > 0 && watched !== null && watched > limit, used: limit > 0 && watched !== null ? Math.min(1, watched / limit) : null },
  };
}

/**
 * The tracker's answer as Settings › Billing reads it: `figures` (trackerFigures) with every amount as { cents, text }.
 * `money(cents)` puts cents into words in the press's currency. Shared by billing.costTracker and the test shops' sample
 * billing (sampleBilling.js), so the two always have one shape.
 */
export function trackerAnswer(figures, { currency, money: words, plusTax, updatedAt = null, alertSent = false, reasons = [] }) {
  const money = (cents) => (Number.isInteger(cents) ? { cents, text: words(cents) } : null);
  const short = (m) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", month: "short" }).format(new Date(monthBounds(m).start));
  return {
    month: figures.month, monthWords: figures.monthWords, monthName: figures.monthWords.split(" ")[0], day: figures.day, days: figures.days,
    measured: figures.measured, currency, plusTax, updatedAt, reasons,
    soFar: money(figures.soFar), monthEnd: money(figures.monthEnd),
    groups: figures.groups.map((g) => ({ ...g, text: words(g.cents) })),
    estimate: {
      fee: money(figures.estimate.fee),
      running: money(figures.estimate.running), beforeTax: money(figures.estimate.beforeTax), freeTrial: figures.estimate.freeTrial,
    },
    trend: figures.trend.map((t) => ({ month: t.month, words: short(t.month), now: t.now === true, ...(money(t.cents) ?? { cents: null, text: "" }) })),
    lastMonth: figures.lastMonth ? { month: figures.lastMonth.month, monthWords: monthWords(figures.lastMonth.month), ...money(figures.lastMonth.cents) } : null,
    average: money(figures.average), change: figures.change,
    alert: { ...figures.alert, text: words(figures.alert.cents), watched: money(figures.alert.watched), sent: alertSent },
  };
}
