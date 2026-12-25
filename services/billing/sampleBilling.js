// Sample billing for the platform's own test shops (Julian, 17 November 2026: "add data so I can see what's going on
// inside"; updated 3 December 2026 so test shops behave like a regular new shop: 14-day free trial with no card yet,
// and every billing and website-closing action works and persists in the test shop's registry row without touching
// Stripe or real metrics).
//
// - testShopPlanDocument(row, { platformUrl, now, settings }): the shop's `platform/plan` copy (shopPlan.js
//   planDocument's shape), so the admin knows where its billing pages are and reflects the current trial, card,
//   cancelling or closed state.
// - testShopStatusDocument(plan): the shop's `platform/status` copy (`{ access, updatedAt }`), so the storefront shows
//   the real closed page when the owner closes the test shop and opens again when reopened.
// - sampleBillingAnswer(call, row, { settings, now, email }): answers any read call from `row.sampleBilling` (or the
//   new-shop trial default), `undefined` for non-billing calls (download, open-bookings).
// - handleSampleBillingCall({ call, body, row, settings, now, email, returnUrl, registry, shopData, stockroomData }):
//   handles both reads and mutations, persisting state on `row.sampleBilling` and syncing `platform/plan` and
//   `platform/status` (plus stockroom `platform/plan` when ready).
//
// Amounts are in the shop's own currency (US dollars for the US test shop). The Canadian shops' bills carry Ontario's
// HST, as a Toronto address would; the US shop's carry none. Every name says "Sample" or "Test" and every address is made
// up (example.com, "Example Street").
import { BillingError, pauseMessage } from "./billing.js";
import { SEASONAL_PAUSE_FEE_PERCENT, SEASONAL_PAUSE_MONTHS, planSeasonalPause } from "./retention.js";
import { currencyOf, moneyWords } from "./currencies.js";
import { EXAMPLE_SHOPS, meterCost, monthWords } from "./runningCost.js";
import { costReasons, trackerAnswer, trackerFigures } from "./costTracker.js";
import { planDocument, statusDocument } from "./shopPlan.js";
import { paymentWayView } from "./paymentWay.js";
import { PLAN_IDS, PLAN_APPS } from "./plans.js";
import { PLAN_NAMES } from "../settings.js";

const DAY = 86_400_000;
const DOWNLOAD_DAYS = 90;
const FEE_CENTS = 500;
const DEFAULT_ALERT_CENTS = 2500;
const BANK_FEED_PRICE_CENTS = 400;
const BANK_FEED_EXTRA_CENTS = 150;
const BANK_FEED_INCLUDED = 2;
const PAY_AS_YOU_SELL_BPS = 200;
const HST = Object.freeze({ words: "HST (13%), Ontario", rate: 0.13 });
/** The shop documents the sample plan and status live in (shopPlan.js PLAN_DOC, STATUS_DOC). */
export { PLAN_DOC as SAMPLE_PLAN_DOC, STATUS_DOC as SAMPLE_STATUS_DOC } from "./shopPlan.js";
/** The read calls answered from the sample; `download` and `open-bookings` pass through to the real handlers. */
export const SAMPLE_READS = Object.freeze(["status", "costs", "upcoming", "payment-methods", "invoices", "details", "payment-way", "referrals"]);
const NOT_BILLING = new Set(["download", "open-bookings", "terms", "agree-terms"]);

/** The first of the month `back` months before `now`'s, as an ISO time. */
const firstOf = (now, back = 0) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1, 12)).toISOString();
const monthOf = (iso) => iso.slice(0, 7);

/** A typical shop's month (runningCost.js EXAMPLE_SHOPS), so the sample's numbers are the platform's own prices. */
const TYPICAL = EXAMPLE_SHOPS.find((shop) => shop.id === "typical").meters;
const scaled = (meters, share) => Object.fromEntries(Object.entries(meters).map(([kind, n]) => [kind, n * share]));

/** The billing address a test shop shows: made up, in its own country. */
const sampleAddress = (currency) => (currency === "USD"
  ? { line1: "1 Example Street", line2: "", city: "Portland", state: "OR", postalCode: "97205", country: "US" }
  : { line1: "1 Example Street", line2: "", city: "Toronto", state: "ON", postalCode: "M5V 0A1", country: "CA" });

const TEST_CARDS = (nowYear) => [
  { id: "pm_sample_visa", words: "Visa ending 4242", brand: "visa", last4: "4242", expMonth: 12, expYear: nowYear + 3 },
  { id: "pm_sample_mc", words: "Mastercard ending 4444", brand: "mastercard", last4: "4444", expMonth: 8, expYear: nowYear + 1 },
  { id: "pm_sample_amex", words: "American Express ending 0005", brand: "amex", last4: "0005", expMonth: 5, expYear: nowYear + 2 },
];

/** Default new-shop state: 14-day free trial, open, no card yet, monthly billing. */
function defaultSampleState(row, { settings, now, email }) {
  const currency = String(currencyOf(row, settings ?? {})).toUpperCase();
  const trialDays = Number.isFinite(settings?.trialDays) ? settings.trialDays : 14;
  const trialEnd = new Date(now.getTime() + trialDays * DAY).toISOString();
  const currentPeriodEnd = firstOf(new Date(trialEnd), -1);
  return {
    status: "trialing",
    access: "open",
    trialEnd,
    currentPeriodEnd,
    cancelAtPeriodEnd: false,
    closing: null,
    paymentWay: "monthly",
    cards: [],
    details: {
      name: row.pressName || row.shopId,
      email: email || row.ownerEmail || "",
      address: sampleAddress(currency),
      taxNumber: "",
    },
    costAlertCents: DEFAULT_ALERT_CENTS,
    emailLanguage: "auto",
    bankFeedOn: false,
    seasonPause: null,
    invoices: [],
    paymentProblem: null,
    canPayNow: false,
    cardRunsOut: null,
    costAlert: null,
    requireTwoStep: false,
  };
}

/** Merges persisted `row.sampleBilling` over the new-shop defaults. */
function resolveSampleState(row, { settings, now, email }) {
  const base = defaultSampleState(row, { settings, now, email });
  const saved = row?.sampleBilling && typeof row.sampleBilling === "object" ? row.sampleBilling : null;
  if (!saved) return base;
  return {
    ...base,
    ...saved,
    cards: Array.isArray(saved.cards) ? saved.cards : base.cards,
    invoices: Array.isArray(saved.invoices) ? saved.invoices : base.invoices,
    details: saved.details && typeof saved.details === "object"
      ? { ...base.details, ...saved.details, address: saved.details.address ? { ...base.details.address, ...saved.details.address } : base.details.address }
      : base.details,
    closing: saved.closing && typeof saved.closing === "object" ? saved.closing : null,
    seasonPause: saved.seasonPause && typeof saved.seasonPause === "object" ? saved.seasonPause : null,
    paymentProblem: saved.paymentProblem && typeof saved.paymentProblem === "object" ? saved.paymentProblem : null,
    canPayNow: saved.canPayNow === true,
    cardRunsOut: saved.cardRunsOut && typeof saved.cardRunsOut === "object" ? saved.cardRunsOut : null,
    costAlert: saved.costAlert && typeof saved.costAlert === "object" ? saved.costAlert : null,
    requireTwoStep: saved.requireTwoStep === true,
  };
}

/** Realistic past invoices (last `count` months) in the shop's own currency and tax rules, including printable paper. */
export function sampleInvoices(row, settings, now = new Date(), count = 3) {
  const currency = String(currencyOf(row, settings ?? {})).toUpperCase();
  const money = (cents) => moneyWords(cents, currency, settings ?? {});
  const taxed = currency === "CAD";
  const typical = meterCost(TYPICAL).cents;
  const addr = sampleAddress(currency);
  const toAddress = [addr.line1, `${addr.city} ${addr.state} ${addr.postalCode}`, addr.country];
  const pressName = row?.pressName || row?.shopId || "Test Shop";
  const toEmail = row?.ownerEmail || "owner@example.com";
  const list = [];
  for (let back = 1; back <= count; back += 1) {
    const date = firstOf(now, back);
    const prevDate = firstOf(now, back + 1);
    const month = monthOf(date);
    const prevMonth = monthOf(prevDate);
    const usageCents = Math.round(typical * ([0.94, 0.8, 0.62][back - 1] ?? 0.75));
    const beforeTax = FEE_CENTS + usageCents;
    const taxCents = taxed ? Math.round(beforeTax * HST.rate) : 0;
    const totalCents = beforeTax + taxCents;
    const num = `COL-${month.replace("-", "")}-${String(100 + back)}`;
    const lines = [
      { words: `${PLAN_NAMES.both} fee, ${monthWords(month)}`, amount: money(FEE_CENTS), kind: "fee", cents: FEE_CENTS },
      { words: `Running cost, ${monthWords(prevMonth)}`, amount: money(usageCents), kind: "running-cost", cents: usageCents },
    ];
    list.push({
      id: `in_sample_${month.replace("-", "")}`,
      number: num,
      date,
      covers: { from: prevDate, to: date },
      currency, totalCents, taxCents, paidCents: totalCents, remainingCents: 0,
      amount: money(totalCents),
      tax: taxCents ? money(taxCents) : "",
      status: "paid",
      pdfUrl: null,
      pageUrl: null,
      paper: {
        from: { name: "Colophon", address: "Toronto, ON, Canada", taxNumbers: taxed ? ["HST 000000000RT0001"] : [] },
        to: { name: pressName, email: toEmail, address: toAddress, taxNumbers: [] },
        currency,
        lines,
        subtotal: money(FEE_CENTS + usageCents),
        discount: "",
        taxes: taxCents ? [{ words: HST.words, amount: money(taxCents) }] : [],
        total: money(totalCents),
        paid: money(totalCents),
        due: money(0),
        paidAt: date,
      },
    });
  }
  return list;
}

export const SAMPLE_BILLING_PRESETS = Object.freeze([
  "fresh-trial",
  "trial-ending",
  "active-paid",
  "pay-as-you-sell",
  "payment-declined",
  "cancelling",
  "paused",
  "closed",
]);

/** Builds a complete `row.sampleBilling` state for one named billing preset. */
export function sampleBillingPreset(presetId, row, { settings = null, now = new Date(), email = "" } = {}) {
  if (!SAMPLE_BILLING_PRESETS.includes(presetId)) throw new BillingError(400, `Unknown billing preset: ${presetId}`);
  const base = defaultSampleState(row, { settings, now, email });
  const currency = String(currencyOf(row, settings ?? {})).toUpperCase();
  const money = (cents) => moneyWords(cents, currency, settings ?? {});
  const visa = { ...TEST_CARDS(now.getUTCFullYear())[0], primary: true, expired: false };
  const periodEnd = firstOf(now, -1);
  const pastThree = sampleInvoices(row, settings, now, 3);
  const month = monthOf(now.toISOString());

  if (presetId === "fresh-trial") return base;
  if (presetId === "trial-ending") {
    return {
      ...base,
      trialEnd: new Date(now.getTime() + 2 * DAY).toISOString(),
      currentPeriodEnd: firstOf(new Date(now.getTime() + 2 * DAY), -1),
    };
  }
  if (presetId === "active-paid") {
    return {
      ...base,
      status: "active",
      access: "open",
      trialEnd: new Date(now.getTime() - 45 * DAY).toISOString(),
      currentPeriodEnd: periodEnd,
      cards: [visa],
      invoices: pastThree,
    };
  }
  if (presetId === "pay-as-you-sell") {
    return {
      ...base,
      status: "active",
      access: "open",
      paymentWay: "payAsYouSell",
      trialEnd: new Date(now.getTime() - 30 * DAY).toISOString(),
      currentPeriodEnd: periodEnd,
      invoices: pastThree.slice(0, 1),
    };
  }
  if (presetId === "payment-declined") {
    return {
      ...base,
      status: "past_due",
      access: "open",
      trialEnd: new Date(now.getTime() - 45 * DAY).toISOString(),
      currentPeriodEnd: periodEnd,
      cards: [visa],
      invoices: pastThree,
      paymentProblem: {
        kind: "declined",
        at: new Date(now.getTime() - 2 * DAY).toISOString(),
        amount: pastThree[0]?.amount ?? money(500),
        nextTry: new Date(now.getTime() + 2 * DAY).toISOString(),
        pageUrl: null,
      },
      canPayNow: true,
      cardRunsOut: { ends: new Date(now.getTime() + 18 * DAY).toISOString(), expired: false },
      costAlert: {
        headsUp: { month, projectedCents: 3400, limitCents: 2500, projected: money(3400), limit: money(2500) },
        storage: { month, amount: money(640), size: "12.8 GB" },
      },
    };
  }
  if (presetId === "cancelling") {
    return {
      ...base,
      status: "active",
      access: "open",
      cancelAtPeriodEnd: true,
      trialEnd: new Date(now.getTime() - 45 * DAY).toISOString(),
      currentPeriodEnd: periodEnd,
      cards: [visa],
      invoices: pastThree,
    };
  }
  if (presetId === "paused") {
    return {
      ...base,
      status: "paused",
      access: "paused",
      trialEnd: new Date(now.getTime() - 15 * DAY).toISOString(),
      currentPeriodEnd: periodEnd,
      invoices: pastThree.slice(0, 2),
    };
  }
  // closed
  const closedAt = new Date(now.getTime() - 3 * DAY).toISOString();
  const downloadUntil = new Date(now.getTime() + (DOWNLOAD_DAYS - 3) * DAY).toISOString();
  return {
    ...base,
    status: "canceled",
    access: "closed",
    trialEnd: new Date(now.getTime() - 45 * DAY).toISOString(),
    currentPeriodEnd: periodEnd,
    invoices: pastThree.slice(0, 2),
    closing: { stage: "closed", closedAt, downloadUntil, deleteAfter: downloadUntil },
  };
}

/** The sample's facts for one test shop: currency, its months and their running costs. */
function sampleFacts(row, settings, nowDate, state) {
  const currency = String(currencyOf(row, settings ?? {})).toUpperCase();
  const money = (cents) => moneyWords(cents, currency, settings ?? {});
  const taxed = currency === "CAD";
  const typical = meterCost(TYPICAL).cents;
  const history = Object.fromEntries([3, 2, 1].map((back, i) => [monthOf(firstOf(nowDate, back)), { cents: Math.round(typical * [0.62, 0.8, 0.94][i]) }]));
  return { currency, money, taxed, history, trialEnd: state.trialEnd, periodEnd: state.currentPeriodEnd };
}

const PAUSE_CENTS = Math.round((FEE_CENTS * SEASONAL_PAUSE_FEE_PERCENT) / 100);
/** The same rule as a real plan's (billing.js canPause): paid monthly, open, nothing ending. */
const sampleCanPause = (state) => state.status === "active" && state.access === "open" && state.paymentWay !== "payAsYouSell" && !state.cancelAtPeriodEnd && !state.seasonPause;

/** Whether Close shop waits for paid time to run out (matches accounts/billingRoutes.js closesLater). */
const sampleClosesLater = (state) => state.paymentWay === "payAsYouSell" || (state.status === "active" && state.access === "open");

/**
 * The shop's `platform/plan` for a test shop: reflects its current trial/active/closed state, card, and the hub its
 * admin's Settings › Billing calls. Same shape as a real plan's copy (shopPlan.js planDocument).
 */
export function testShopPlanDocument(row, { platformUrl, now = new Date(), settings = null }) {
  if (row?.testShop !== true) throw new Error("only a test shop gets sample billing");
  const base = String(platformUrl ?? "").replace(/\/+$/, "");
  if (!/^https:\/\/[^/\s]+$/.test(base)) throw new Error("the platform's https address is needed for the sample plan");
  const state = resolveSampleState(row, { settings: settings ?? {}, now, email: row.ownerEmail ?? "" });
  const doc = planDocument(
    {
      shopId: row.shopId,
      plan: "both",
      status: state.status,
      access: state.access,
      hasCard: state.cards.length > 0,
      trialEnd: state.trialEnd,
      currentPeriodEnd: state.currentPeriodEnd,
      cancelAtPeriodEnd: state.cancelAtPeriodEnd,
      paymentWay: state.paymentWay,
      seasonPause: state.seasonPause,
      costAlert: state.costAlert,
    },
    { link: `${base}/account/billing?shop=${encodeURIComponent(row.shopId)}`, hub: `${base}/api/shop-billing/`, at: now.toISOString(), closing: state.closing },
  );
  // Marked, so a reset only ever writes over its own sample, never a real plan's copy.
  return { ...doc, sample: true };
}

/** The shop's `platform/status` copy (`{ access, updatedAt }`) matching `plan`. */
export const testShopStatusDocument = (plan) => statusDocument(plan);

// `share` is what the control room offers now (paymentWay.share()): 0 while pay as you sell is off, as on a real shop.
function buildPaymentWayAnswer(state, { settings, money, currency, share }) {
  const paying = state.paymentWay === "payAsYouSell";
  const wayStatus = {
    plan: "both",
    price: money(FEE_CENTS),
    access: state.access,
    inTrial: state.status === "trialing",
    currentPeriodEnd: state.currentPeriodEnd,
    paymentWay: state.paymentWay,
    paymentWayChosen: state.paymentWay,
    canPayAsYouSell: paying || share > 0,
    offered: share > 0,
    offer: share > 0 ? { basisPoints: share, capMinor: FEE_CENTS, currency } : null,
    payAsYouSell: paying ? { basisPoints: share || PAY_AS_YOU_SELL_BPS, capMinor: FEE_CENTS, currency, from: state.trialEnd } : null,
  };
  return { view: paymentWayView(wayStatus, settings ?? { currency }), status: wayStatus };
}

/**
 * One billing read call answered from `row.sampleBilling` (or the new-shop trial default).
 * Returns undefined for non-billing calls (`download`, `open-bookings`), or throws 409 if a mutation is sent to this
 * read-only entry point.
 */
export function sampleBillingAnswer(call, row, { settings, now = new Date(), email = "", share = 0 }) {
  if (NOT_BILLING.has(call)) return undefined;
  if (!SAMPLE_READS.includes(call)) {
    throw new BillingError(409, "This is a test shop, so its billing is sample data and can't be changed. A real shop's billing works as normal.");
  }
  const state = resolveSampleState(row, { settings, now, email });
  const facts = sampleFacts(row, settings, now, state);
  const { currency, money, taxed, history } = facts;
  const taxOn = (cents) => (taxed ? Math.round(cents * HST.rate) : 0);
  const name = PLAN_NAMES.both;
  const primaryCard = state.cards.find((c) => c.primary) ?? state.cards[0] ?? null;

  if (call === "status") {
    const lastMonth = monthOf(firstOf(now, 1));
    const trialDaysLeft = state.status === "trialing" && state.trialEnd
      ? Math.max(1, Math.ceil((Date.parse(state.trialEnd) - now.getTime()) / DAY))
      : null;
    const cancelEndsAt = state.cancelAtPeriodEnd
      ? (state.status === "trialing" ? state.trialEnd : state.currentPeriodEnd)
      : null;
    return {
      billing: {
        plan: "both", planName: name, price: money(FEE_CENTS), plusTax: taxed, currency,
        status: state.status, access: state.access,
        trialEnd: state.trialEnd, trialDaysLeft,
        currentPeriodEnd: state.currentPeriodEnd,
        nextPaymentAt: state.access !== "open" || state.cancelAtPeriodEnd || state.paymentWay === "payAsYouSell"
          ? null
          : (state.status === "trialing" ? (primaryCard ? state.trialEnd : null) : state.currentPeriodEnd),
        cancelAtPeriodEnd: state.cancelAtPeriodEnd, cancelEndsAt,
        hasCard: Boolean(primaryCard),
        card: primaryCard ? { brand: primaryCard.brand, last4: primaryCard.last4, expMonth: primaryCard.expMonth, expYear: primaryCard.expYear, words: primaryCard.words } : null,
        appsClosing: null, closedApps: {},
        plans: PLAN_IDS.map((id) => ({ plan: id, name: PLAN_NAMES[id], price: money(FEE_CENTS), apps: ["shop", "stockroom"].filter((app) => PLAN_APPS[id][app]) })),
        paymentWay: state.paymentWay,
        seasonPause: state.seasonPause ? { resumeAt: state.seasonPause.resumeAt, message: state.seasonPause.message ?? "", price: money(PAUSE_CENTS) } : null,
        pauseOffer: sampleCanPause(state) ? { months: [...SEASONAL_PAUSE_MONTHS], price: money(PAUSE_CENTS), less: money(FEE_CENTS - PAUSE_CENTS) } : null,
        usage: {
          fee: money(FEE_CENTS),
          lastMonth: { month: lastMonth, monthWords: monthWords(lastMonth), cents: history[lastMonth].cents, text: money(history[lastMonth].cents) },
          alert: { cents: state.costAlertCents, text: money(state.costAlertCents) },
        },
        paymentProblem: state.paymentProblem ?? null,
        canPayNow: state.canPayNow === true,
        cardRunsOut: state.cardRunsOut ?? null,
        emailLanguage: { choice: state.emailLanguage, sends: state.emailLanguage === "fr" ? ["fr"] : ["en"] },
        addOns: { bankFeed: { on: state.bankFeedOn, price: money(BANK_FEED_PRICE_CENTS), extraPrice: money(BANK_FEED_EXTRA_CENTS), included: BANK_FEED_INCLUDED, banks: 0 } },
      },
    };
  }
  if (call === "costs") {
    const month = monthOf(now.toISOString());
    const start = Date.parse(firstOf(now));
    const gone = Math.min(1, Math.max(0.03, (now.getTime() - start) / (30 * DAY)));
    const record = { ...scaled(TYPICAL, gone), firestoreGb: TYPICAL.firestoreGb, storageGb: TYPICAL.storageGb };
    const figures = trackerFigures({
      month, now: now.getTime(), record, history,
      feeCents: FEE_CENTS, alertCents: state.costAlertCents, paidFrom: state.trialEnd,
    });
    return { costs: trackerAnswer(figures, { currency, money, plusTax: taxed, updatedAt: new Date(now.getTime() - 3 * 3_600_000).toISOString(), reasons: costReasons({ record, before: { ...scaled(TYPICAL, 0.8), storageGb: TYPICAL.storageGb * 0.95 }, month, now: now.getTime() }) }) };
  }
  if (call === "upcoming") {
    if (state.access === "closed" || state.cancelAtPeriodEnd || state.paymentWay === "payAsYouSell") {
      return { bill: null };
    }
    const billDate = state.status === "trialing" ? state.trialEnd : state.currentPeriodEnd;
    const billMonth = monthOf(billDate);
    const lines = [{ words: `${name} fee, ${monthWords(billMonth)}`, cents: FEE_CENTS, kind: "fee" }];
    let beforeTax = FEE_CENTS;
    if (state.status !== "trialing") {
      const lastMonth = monthOf(firstOf(now, 1));
      lines.push({ words: `Running cost, ${monthWords(lastMonth)}`, cents: history[lastMonth].cents, kind: "running-cost" });
      beforeTax += history[lastMonth].cents;
    }
    const tax = taxOn(beforeTax);
    return {
      bill: {
        date: billDate,
        lines: lines.map((l) => ({ words: l.words, amount: money(l.cents), kind: l.kind, cents: l.cents })),
        subtotal: money(lines.reduce((s, l) => s + l.cents, 0)),
        discount: "",
        tax: tax ? money(tax) : "",
        total: money(beforeTax + tax),
        cents: { beforeTax, tax },
      },
    };
  }
  if (call === "referrals") {
    // Refer a shop: made-up friends, one at each step. A test shop's link opens sign-up like any other but earns nothing.
    const days = (n) => new Date(now.getTime() + n * DAY).toISOString();
    return {
      referrals: {
        link: `${settings?.platformUrl ?? ""}/from/${row.shopId}`,
        offer: { months: 1, amount: "" }, left: "",
        bill: sampleBillingAnswer("upcoming", row, { settings, now, email }).bill,
        shops: [
          { name: "Harbour Ceramics", invitedAt: days(-5), step: 2, state: "trial", until: days(9) },
          { name: "Juniper Tea", invitedAt: days(-74), step: 3, state: "paid" },
        ],
      },
    };
  }
  if (call === "payment-methods") {
    return { cards: state.cards.map((c) => ({ ...c, backup: c.backup === true && !c.primary })) };
  }
  if (call === "details") {
    const country = state.details.address?.country ?? (taxed ? "CA" : "US");
    return {
      details: {
        name: state.details.name,
        email: state.details.email,
        copyTo: state.details.copyTo ?? "",
        bookkeeper: state.details.bookkeeper ?? "",
        address: state.details.address,
        taxNumber: state.details.taxNumber ?? "",
        taxLabel: taxed ? "GST/HST" : "",
        plusTax: taxed,
        currency,
        country,
      },
    };
  }
  if (call === "payment-way") {
    return buildPaymentWayAnswer(state, { settings, money, currency, share });
  }

  // invoices: none during the initial trial; otherwise returns any recorded sample invoices.
  return { invoices: Array.isArray(state.invoices) ? state.invoices : [], more: false, after: null };
}

/**
 * Handles both reads and mutations for a test shop with no real plan, persisting state to `row.sampleBilling` and
 * syncing `platform/plan` and `platform/status` (plus stockroom `platform/plan` if ready).
 */
export async function handleSampleBillingCall({ call, body = {}, row, settings, now = new Date(), email = "", returnUrl = "", registry = null, shopData = null, stockroomData = null, share = 0 }) {
  if (NOT_BILLING.has(call)) return undefined;
  if (SAMPLE_READS.includes(call)) return sampleBillingAnswer(call, row, { settings, now, email, share });

  const state = resolveSampleState(row, { settings, now, email });
  const currency = String(currencyOf(row, settings ?? {})).toUpperCase();
  const money = (cents) => moneyWords(cents, currency, settings ?? {});

  async function persist(nextState) {
    if (registry) await registry.updateShop(row.shopId, { sampleBilling: nextState });
    const updatedRow = { ...row, sampleBilling: nextState };
    const base = settings?.platformUrl;
    if (shopData && typeof base === "string" && /^https:\/\/[^/\s]+$/.test(base.replace(/\/+$/, ""))) {
      const planDoc = testShopPlanDocument(updatedRow, { platformUrl: base, now, settings });
      await shopData.set(row.shopId, "platform/plan", planDoc);
      await shopData.set(row.shopId, "platform/status", testShopStatusDocument(planDoc));
      if (stockroomData && (await stockroomData.ready(row.shopId))) {
        await stockroomData.set(row.shopId, "platform/plan", planDoc);
      }
    }
    return nextState;
  }

  if (call === "close") {
    if (state.access === "closed") return { closed: true, closesAt: null };
    if (sampleClosesLater(state)) {
      await persist({ ...state, cancelAtPeriodEnd: true });
      return { closed: false, closesAt: state.currentPeriodEnd };
    }
    const closedAt = now.toISOString();
    const downloadUntil = new Date(now.getTime() + DOWNLOAD_DAYS * DAY).toISOString();
    await persist({
      ...state,
      status: "canceled",
      access: "closed",
      cancelAtPeriodEnd: false,
      closing: { stage: "closed", closedAt, downloadUntil, deleteAfter: downloadUntil },
    });
    return { closed: true, closesAt: null };
  }

  if (call === "cancel") {
    await persist({ ...state, cancelAtPeriodEnd: true });
    return { cancelAtPeriodEnd: true };
  }

  if (call === "keep") {
    await persist({ ...state, cancelAtPeriodEnd: false });
    return { cancelAtPeriodEnd: false };
  }

  if (call === "reopen") {
    await persist({ ...state, status: "trialing", access: "open", cancelAtPeriodEnd: false, closing: null });
    return { opened: true };
  }

  if (call === "card") {
    const available = TEST_CARDS(now.getUTCFullYear()).filter((c) => !state.cards.some((existing) => existing.id === c.id));
    // A backup is never the paying card; with no card yet, the first one added always pays.
    const backup = body.backup === true && state.cards.length > 0;
    const cards = available.length
      ? [...state.cards.map((c) => (backup ? { ...c, backup: false } : c)), { ...available[0], primary: state.cards.length === 0, backup, expired: false }]
      : state.cards;
    const unpaused = state.access === "paused" && !state.seasonPause ? { status: "active", access: "open" } : {};
    await persist({ ...state, ...unpaused, cards });
    const url = returnUrl ? `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}card=${backup ? "backup" : "added"}` : null;
    return { url, added: true };
  }

  if (call === "payment-methods/primary") {
    const cardId = typeof body.cardId === "string" ? body.cardId : "";
    if (!state.cards.some((c) => c.id === cardId)) throw new BillingError(404, "That card wasn't found.");
    const cards = state.cards.map((c) => ({ ...c, primary: c.id === cardId, backup: c.id === cardId ? false : c.backup === true }));
    await persist({ ...state, cards });
    return { changed: true };
  }

  if (call === "payment-methods/backup") {
    const cardId = typeof body.cardId === "string" ? body.cardId : "";
    const target = state.cards.find((c) => c.id === cardId);
    if (cardId && !target) throw new BillingError(404, "That card wasn't found.");
    if (target?.primary) throw new BillingError(409, "This card already pays your bills. Pick another one as the backup.");
    await persist({ ...state, cards: state.cards.map((c) => ({ ...c, backup: Boolean(cardId) && c.id === cardId })) });
    return { changed: true };
  }

  if (call === "bills/send") {
    // Test shops send no real email: the address is kept, and the answer says it was only practice.
    const to = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) throw new BillingError(400, "Type your bookkeeper's email address.");
    const ids = new Set(Array.isArray(body.invoiceIds) ? body.invoiceIds : []);
    const sent = state.invoices.filter((bill) => ids.has(bill.id)).length;
    if (!sent) throw new BillingError(400, "Pick at least one bill to send.");
    await persist({ ...state, details: { ...state.details, bookkeeper: to } });
    return { sent, to, sample: true };
  }

  if (call === "pause") {
    if (state.seasonPause) return { resumeAt: state.seasonPause.resumeAt };
    if (!sampleCanPause(state)) throw new BillingError(409, "Only a shop on a paid monthly plan, with nothing ending or changing, can be paused.");
    const plan = planSeasonalPause({ status: state.status, months: Number(body.months), monthlyCents: FEE_CENTS, now: now.getTime() });
    await persist({ ...state, access: "paused", seasonPause: { months: Number(body.months), pausedAt: plan.pausedAt, resumeAt: plan.resumeAt, message: pauseMessage(body.message) } });
    return { resumeAt: plan.resumeAt };
  }

  if (call === "resume") {
    if (state.seasonPause) await persist({ ...state, access: "open", seasonPause: null });
    return { resumed: true };
  }

  if (call === "payment-methods/remove") {
    const cardId = typeof body.cardId === "string" ? body.cardId : "";
    const target = state.cards.find((c) => c.id === cardId);
    if (!target) throw new BillingError(404, "That card wasn't found.");
    if (target.primary && state.cards.length > 1) throw new BillingError(409, "Make another card primary before removing this one.");
    const cards = state.cards.filter((c) => c.id !== cardId);
    await persist({ ...state, cards });
    return { removed: true };
  }

  if (call === "details/save") {
    const nextEmail = String(body.email ?? "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nextEmail)) throw new BillingError(400, "Enter a valid email address for bills.");
    const addr = body.address && typeof body.address === "object" ? body.address : state.details.address;
    const details = {
      name: String(body.name ?? state.details.name).trim(),
      email: nextEmail,
      address: {
        line1: String(addr?.line1 ?? "").trim(),
        line2: String(addr?.line2 ?? "").trim(),
        city: String(addr?.city ?? "").trim(),
        state: String(addr?.state ?? "").trim(),
        postalCode: String(addr?.postalCode ?? "").trim(),
        country: String(addr?.country ?? state.details.address?.country ?? "CA").trim() || "CA",
      },
      taxNumber: String(body.taxNumber ?? "").trim(),
      copyTo: body.copyTo === undefined ? state.details.copyTo ?? "" : String(body.copyTo ?? "").trim().toLowerCase(),
      bookkeeper: state.details.bookkeeper ?? "",
    };
    await persist({ ...state, details });
    return { saved: true };
  }

  if (call === "cost-alert") {
    const cents = body.cents;
    if (!Number.isInteger(cents) || cents < 0 || cents > 1_000_000) {
      throw new BillingError(400, "Choose an amount from $0 to $10,000. $0 turns the email off.");
    }
    await persist({ ...state, costAlertCents: cents });
    return { costAlert: { cents, text: money(cents) } };
  }

  if (call === "email-language") {
    const language = body.language;
    if (!["fr", "en", "auto"].includes(language)) throw new BillingError(400, "Choose French, English, or automatic.");
    await persist({ ...state, emailLanguage: language });
    return { changed: true, emailLanguage: { choice: language, sends: language === "fr" ? ["fr"] : ["en"] } };
  }

  if (call === "add-on") {
    const { addOn, on } = body;
    if (addOn !== "bank-feed" || typeof on !== "boolean") throw new BillingError(400, "Which add-on?");
    if (on && state.access !== "open") throw new BillingError(409, "Bring your plan back first, then add the bank feed.");
    await persist({ ...state, bankFeedOn: on });
    return { addOns: { bankFeed: { on, price: money(BANK_FEED_PRICE_CENTS), extraPrice: money(BANK_FEED_EXTRA_CENTS), included: BANK_FEED_INCLUDED, banks: 0 } } };
  }

  if (call === "payment-way/switch") {
    const to = body.to;
    if (!["monthly", "payAsYouSell"].includes(to)) throw new BillingError(400, "Choose Monthly or Pay as you sell.");
    if (to === "payAsYouSell" && state.paymentWay !== to && share <= 0) throw new BillingError(409, "Your shop pays monthly. There's no other way to pay right now.");
    const nextState = await persist({ ...state, paymentWay: to });
    return { ...buildPaymentWayAnswer(nextState, { settings, money, currency, share }), changed: true };
  }

  if (call === "change-plan") {
    if (body.plan !== "both") throw new BillingError(400, "Every shop has the website and the stockroom now, so there's no plan to choose.");
    return { plan: "both", changed: false };
  }

  if (call === "keep-closing-apps") {
    return { plan: "both", changed: false };
  }

  if (call === "pay-now") {
    if (state.status === "past_due") {
      const paidNow = sampleInvoices(row, settings, now, 1)[0];
      const nextInvoices = paidNow ? [{ ...paidNow, id: `in_sample_now_${now.getTime()}`, date: now.toISOString() }, ...state.invoices] : state.invoices;
      await persist({ ...state, status: "active", access: "open", paymentProblem: null, canPayNow: false, invoices: nextInvoices });
    }
    return { paid: true };
  }

  if (call === "toggle-two-step") {
    const requireTwoStep = typeof body.requireTwoStep === "boolean" ? body.requireTwoStep : !state.requireTwoStep;
    await persist({ ...state, requireTwoStep });
    return { requireTwoStep };
  }

  throw new BillingError(404, "There's nothing here.");
}
