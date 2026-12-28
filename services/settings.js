// The platform's own settings: prices, trial length, the platform's name, domain and email addresses. Each one is read
// from the environment of the service that runs. Defaults are Julian's answers of 28 October 2026 (Colophon, CAD; 14-day
// trial; notifications@ and support@ the platform domain), with pay what you use since 10 November 2026: every plan's
// price is a flat $5 platform fee, and each month's running cost is added to the next bill at cost
// (services/billing/runningCost.js). The domain itself is a placeholder until he has one.
// Keys are never settings here: the email key and the Stripe key are read only where they are used
// (services/email, services/payments).
//
//   PLATFORM_NAME              the product's name, in every customer-facing word     default "Colophon"
//   PLATFORM_DOMAIN            the platform's own domain                             default platform.example (placeholder)
//   PLATFORM_SENDER_EMAIL      the address every email is sent from                  default notifications@<domain>
//   PLATFORM_SUPPORT_EMAIL     where replies to platform emails go                   default support@<domain>
//   PLATFORM_RECEIPTS_EMAIL    the address shops' receipts addresses are made from (receipts+<shop>.<letters>@...): an
//                              alternate address of the sending mailbox (services/receipts)   default receipts@<domain>
//   PLATFORM_MAILING_ADDRESS   Colophon's mailing address (a PO box is fine), at the foot of every email; Canadian
//                              anti-spam law asks for it in commercial emails (15.8)     default none
//   PLATFORM_CURRENCY          the currency plans are charged in                     default CAD
//   PLAN_PRICE_BOTH            the monthly platform fee, in cents: every shop has the website and the stockroom
//                              (one plan since 10 November 2026)                    default 500 ($5)
//   PLAN_PRICE_BOTH_USD        the same fee for presses billed in US dollars (a press in the United States, 12
//                              November 2026: services/billing/currencies.js), in US cents       default 500 (US$5)
//   PLATFORM_TAX_CODE          the Stripe Tax product tax code on the fee and the running cost; it decides how each
//                              province and state taxes the bill
//                              default txcd_10103001 (software as a service, business use)
//   PLAN_PRICE_SHOP, PLAN_PRICE_STOCKROOM  older plans' fees, read only; billing prices every shop at PLAN_PRICE_BOTH
//                              (the running cost comes on top, at cost: services/billing/runningCost.js)
//   TRIAL_DAYS                 free days before the first charge (no card needed)    default 14
//   START_NUDGES               Get started nudges, one a day at most on days 1 to 10 while the shop isn't open (plan
//                              17.14, sign-up plan move 5): instead (in place of that day's setup tip), beside (sent
//                              with the setup tips) or hold (none sent)   default instead
//   PLATFORM_URL               the platform's own pages (sign-up, account)           default https://<domain>
//   SHOP_ADDRESS_DOMAIN        the domain shops' free addresses go under (moth-press.<it>), a domain of its own, never
//                              the platform's (services/domains/freeAddress.js)    default none: web.app addresses
//   SIGNUP_OPEN                "true": anyone may sign up; otherwise waitlist invites only (6.1, 6.13)   default false
//   SERVICES_SHOPS             "true": sign-up offers the Services kind of shop (salons, studios, lessons) beside
//                              Bookshop and Product shop; otherwise it is hidden and refused   default false
//   SIGNUP_OPEN_COUNTRIES      countries whose presses may start a shop now, comma-separated codes   default CA,US (15.23: tax
//                              presets, addresses and shipping are Canadian; other countries join a "later" list)
//   SIGNUP_DAILY_CAP           new shops made a day; an invite skips it (6.13)       default 10
//   PAY_AS_YOU_SELL            "true": shops can choose "pay as you sell" (a share of each website sale) instead of the
//                              monthly fee (6.19); otherwise no shop sees it   default false (Julian, 24 December 2026)
//   PAY_AS_YOU_SELL_BASIS_POINTS  that share, in hundredths of a percent, while it is on   default 200 (2%)
//
// The control room can change the settings in EDITABLE without a release (plan 9.4): they are saved in the platform
// project and `liveSettings` puts them on top of these. The rest (name, domain, addresses, currency) stay here.

import { DEFAULT_OFFER } from "./billing/referralOffer.js";

export const DEFAULT_SETTINGS = Object.freeze({
  platformName: "Colophon",
  domain: "platform.example",
  senderEmail: "notifications@platform.example",
  supportEmail: "support@platform.example",
  receiptsEmail: "receipts@platform.example",
  mailingAddress: "",
  currency: "CAD",
  prices: Object.freeze({ shop: 500, stockroom: 500, both: 500 }),
  usdPrices: Object.freeze({ shop: 500, stockroom: 500, both: 500 }),
  taxCode: "txcd_10103001",
  trialDays: 14,
  platformUrl: "https://platform.example",
  signupOpen: false,
  servicesShops: false,
  startNudges: "instead",
  signupDailyCap: 10,
  openCountries: Object.freeze(["CA", "US"]),
  payAsYouSell: Object.freeze({ on: false, basisPoints: 200 }),
  // Refer a shop (services/billing/referralOffer.js): what each side gets, and the most one shop earns in a year.
  referrals: Object.freeze({ ...DEFAULT_OFFER, on: true }),
  // The email three days before a trial ends says what a month would cost, from the trial's own use (billing.js).
  trialEstimate: true,
  // Help pages written in the control room show in every shop's Help (control-room/helpPages.js).
  helpPages: true,
});

// The one plan is called Shop (Julian, 25 December 2026; it was "Shop and stockroom"). The two older plans nobody can
// choose any more say "only", so an old row never reads as the plan.
export const PLAN_NAMES = Object.freeze({ shop: "Website only", stockroom: "Stockroom only", both: "Shop" });

// Stripe takes amounts in cents: one cent to $10,000 a month.
const LIMITS = Object.freeze({
  "prices.shop": { min: 1, max: 1_000_000 },
  "prices.stockroom": { min: 1, max: 1_000_000 },
  "prices.both": { min: 1, max: 1_000_000 },
  "usdPrices.both": { min: 1, max: 1_000_000 },
  trialDays: { min: 0, max: 730 },
  signupDailyCap: { min: 0, max: 1000 },
  "payAsYouSell.basisPoints": { min: 0, max: 2000 },
  "referrals.months": { min: 1, max: 12 },
  "referrals.cents": { min: 0, max: 10_000 },
  "referrals.yearlyCap": { min: 1, max: 60 },
});

const EMAIL = /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/;

/** The Get started nudge modes (plan 17.14, START_NUDGES). Kept here, not imported, so this file stays free of the sweep. */
export const START_NUDGE_MODES = Object.freeze(["hold", "beside", "instead"]);

/**
 * The settings, from `env` (process.env by default). A value that is set but wrong throws, in plain words, so a typo in
 * a price never reaches a press's bill; a value that is not set uses its placeholder.
 */
export function platformSettings(env = process.env) {
  const problems = [];
  const text = (name, fallback) => (typeof env[name] === "string" && env[name].trim() ? env[name].trim() : fallback);
  const email = (name, fallback) => {
    const value = text(name, fallback).toLowerCase();
    if (!EMAIL.test(value)) problems.push(`${name} is not an email address`);
    return value;
  };
  const whole = (name, fallback, { min, max }) => {
    const raw = text(name, null);
    if (raw === null) return fallback;
    if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
      problems.push(`${name} must be a whole number from ${min} to ${max}`);
      return fallback;
    }
    return Number(raw);
  };
  const choice = (name, fallback, options) => {
    const raw = text(name, null);
    if (raw === null) return fallback;
    if (!options.includes(raw)) {
      problems.push(`${name} must be one of ${options.join(", ")}`);
      return fallback;
    }
    return raw;
  };
  const yesNo = (name, fallback) => {
    const raw = text(name, null);
    if (raw === null) return fallback;
    if (!/^(true|false)$/i.test(raw)) {
      problems.push(`${name} must be true or false`);
      return fallback;
    }
    return raw.toLowerCase() === "true";
  };

  const domain = text("PLATFORM_DOMAIN", DEFAULT_SETTINGS.domain).toLowerCase();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) problems.push("PLATFORM_DOMAIN must be a domain like colophon.example");
  const platformName = text("PLATFORM_NAME", DEFAULT_SETTINGS.platformName).replace(/[\r\n"<>\\]+/g, " ").slice(0, 60).trim();
  const currency = text("PLATFORM_CURRENCY", DEFAULT_SETTINGS.currency).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) problems.push("PLATFORM_CURRENCY must be a three-letter code like CAD");
  const mailingAddress = text("PLATFORM_MAILING_ADDRESS", "").replace(/\s*[\r\n]+\s*/g, ", ");
  if (mailingAddress && (mailingAddress.length < 10 || mailingAddress.length > 200 || /[<>"\\]/.test(mailingAddress))) problems.push("PLATFORM_MAILING_ADDRESS must be a street or PO box address of 10 to 200 characters");
  const platformUrl = text("PLATFORM_URL", `https://${domain}`).replace(/\/+$/, "");
  if (!/^https:\/\/[^/\s]+$/.test(platformUrl)) problems.push("PLATFORM_URL must be an https address with no path");

  const shopAddressDomain = text("SHOP_ADDRESS_DOMAIN", "").toLowerCase();
  if (shopAddressDomain && (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(shopAddressDomain) || shopAddressDomain === domain || shopAddressDomain.endsWith(`.${domain}`))) {
    problems.push("SHOP_ADDRESS_DOMAIN must be a domain of its own, like shops.example, not the platform's domain or one under it");
  }
  const openCountries = text("SIGNUP_OPEN_COUNTRIES", DEFAULT_SETTINGS.openCountries.join(",")).split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
  if (!openCountries.length || openCountries.some((c) => !/^[A-Z]{2}$/.test(c))) problems.push("SIGNUP_OPEN_COUNTRIES must be two-letter country codes like CA,US");
  const settings = {
    platformName,
    domain,
    senderEmail: email("PLATFORM_SENDER_EMAIL", `notifications@${domain}`),
    supportEmail: email("PLATFORM_SUPPORT_EMAIL", `support@${domain}`),
    receiptsEmail: email("PLATFORM_RECEIPTS_EMAIL", `receipts@${domain}`),
    mailingAddress,
    currency,
    // Stripe takes amounts in cents; one cent to $10,000 a month.
    prices: {
      shop: whole("PLAN_PRICE_SHOP", DEFAULT_SETTINGS.prices.shop, LIMITS["prices.shop"]),
      stockroom: whole("PLAN_PRICE_STOCKROOM", DEFAULT_SETTINGS.prices.stockroom, LIMITS["prices.stockroom"]),
      both: whole("PLAN_PRICE_BOTH", DEFAULT_SETTINGS.prices.both, LIMITS["prices.both"]),
    },
    // Presses billed in US dollars pay this fee; the older plans' fees follow the Canadian ones (read only).
    usdPrices: (() => {
      const both = whole("PLAN_PRICE_BOTH_USD", DEFAULT_SETTINGS.usdPrices.both, LIMITS["usdPrices.both"]);
      return { shop: both, stockroom: both, both };
    })(),
    taxCode: (() => {
      const code = text("PLATFORM_TAX_CODE", DEFAULT_SETTINGS.taxCode);
      if (!/^txcd_\d{8}$/.test(code)) problems.push("PLATFORM_TAX_CODE must be a Stripe tax code like txcd_10103001");
      return code;
    })(),
    // Stripe allows trials of up to two years; 0 means no trial.
    trialDays: whole("TRIAL_DAYS", DEFAULT_SETTINGS.trialDays, LIMITS.trialDays),
    platformUrl,
    shopAddressDomain,
    signupOpen: yesNo("SIGNUP_OPEN", DEFAULT_SETTINGS.signupOpen),
    servicesShops: yesNo("SERVICES_SHOPS", DEFAULT_SETTINGS.servicesShops),
    startNudges: choice("START_NUDGES", DEFAULT_SETTINGS.startNudges, START_NUDGE_MODES),
    openCountries,
    signupDailyCap: whole("SIGNUP_DAILY_CAP", DEFAULT_SETTINGS.signupDailyCap, LIMITS.signupDailyCap),
    payAsYouSell: { on: yesNo("PAY_AS_YOU_SELL", DEFAULT_SETTINGS.payAsYouSell.on), basisPoints: whole("PAY_AS_YOU_SELL_BASIS_POINTS", DEFAULT_SETTINGS.payAsYouSell.basisPoints, LIMITS["payAsYouSell.basisPoints"]) },
    // Changed only in the control room (Marketing › Refer a shop), so there is no environment value to read.
    referrals: { ...DEFAULT_SETTINGS.referrals },
    trialEstimate: DEFAULT_SETTINGS.trialEstimate,
    helpPages: DEFAULT_SETTINGS.helpPages,
  };
  if (problems.length) throw new Error(`The platform settings have problems: ${problems.join("; ")}`);
  return settings;
}

/**
 * The share a shop choosing pay as you sell now would pay, in hundredths of a percent; 0 while the control room has it
 * off. Everything that offers pay as you sell asks here, so off means off everywhere.
 */
export const payAsYouSellShare = (live) => (live?.payAsYouSell?.on === true ? live.payAsYouSell.basisPoints ?? 0 : 0);

/** "$29.00" style text for a price in cents, for emails and the sign-up page. */
export function priceText(cents, currency = DEFAULT_SETTINGS.currency) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(cents / 100);
}

/**
 * The settings the control room may change without a release (plan 9.4), by their path in the settings, with the words
 * the page shows. Money is in cents and the pay-as-you-sell share in hundredths of a percent, as everywhere else.
 */
// `reach` says, under the field, who a saved change reaches when it isn't every shop at once (12 November 2026):
// without it a changed fee or trial length looks as if it failed, because the shops already here stay as they were.
const FEE_REACH = "Changes plans started from now on. A shop already on a plan keeps the fee it started with.";
export const EDITABLE = Object.freeze({
  signupOpen: { kind: "yesNo", label: "Anyone can sign up (off: waitlist invites only)" },
  // Services shops (14 November 2026): the third kind at sign-up. Off until the Services tools are ready for owners.
  servicesShops: { kind: "yesNo", label: "Services shops can sign up (salons, studios, lessons; off: the Services card is hidden)", reach: "Changes sign-ups from now on. A services shop already made stays as it is." },
  signupDailyCap: { kind: "whole", ...LIMITS.signupDailyCap, label: "New shops a day (an invite skips the line)" },
  // One plan for every shop since 10 November 2026: "prices.both" is the only fee the page shows. The older plans'
  // fees stay accepted (hidden) so a value saved before still loads, for shops waiting to move overnight.
  "prices.both": { kind: "cents", ...LIMITS["prices.both"], label: "Platform fee, a month, Canadian presses (CAD; running cost comes on top)", reach: FEE_REACH },
  "usdPrices.both": { kind: "cents", ...LIMITS["usdPrices.both"], label: "Platform fee, a month, US presses (USD; running cost comes on top)", reach: FEE_REACH },
  "prices.shop": { kind: "cents", ...LIMITS["prices.shop"], label: "Older shop-only plan's fee", hidden: true },
  "prices.stockroom": { kind: "cents", ...LIMITS["prices.stockroom"], label: "Older stockroom-only plan's fee", hidden: true },
  trialDays: { kind: "whole", ...LIMITS.trialDays, label: "Free trial days", reach: "Changes shops that sign up from now on. A trial already running keeps its length." },
  "payAsYouSell.on": { kind: "yesNo", label: "Shops can choose pay as you sell", reach: "Off: no shop sees it. A shop already paying this way keeps it until it switches to monthly." },
  "payAsYouSell.basisPoints": { kind: "basisPoints", ...LIMITS["payAsYouSell.basisPoints"], label: "Pay as you sell: share of each website sale" },
  // Refer a shop: hidden here because Marketing › Refer a shop shows and saves them (control-room/referralDesk.js).
  // On or off: What shops get › Features (control-room/featureFlags.js).
  trialEstimate: { kind: "yesNo", label: "The trial email says what a month would cost", hidden: true },
  helpPages: { kind: "yesNo", label: "Help pages you write show in every shop", hidden: true },
  "referrals.on": { kind: "yesNo", label: "Shops can invite another shop", hidden: true },
  "referrals.months": { kind: "whole", ...LIMITS["referrals.months"], label: "Refer a shop: free months each side gets", hidden: true },
  "referrals.cents": { kind: "cents", ...LIMITS["referrals.cents"], label: "Refer a shop: a set amount instead of months (0 uses months)", hidden: true },
  "referrals.yearlyCap": { kind: "whole", ...LIMITS["referrals.yearlyCap"], label: "Refer a shop: most free months one shop can earn in a year", hidden: true },
});

/**
 * Settings the control room once saved that no longer exist (the founding offer, removed 24 December 2026). A saved
 * record may still hold them: they are ignored when read and dropped at the next save, never refused, so the live
 * settings keep loading.
 */
const RETIRED = new Set(["foundingOffer.percentOff", "foundingOffer.presses", "foundingOffer.giveBackUnpaid"]);

/** Saved values without the settings that no longer exist. */
export const withoutRetired = (values = {}) => Object.fromEntries(Object.entries(values ?? {}).filter(([path]) => !RETIRED.has(path)));

const read = (settings, path) => path.split(".").reduce((value, key) => value?.[key], settings);

/** Plain-words problems with saved values ({ path: value }); empty when every one is allowed. */
export function savedSettingsProblems(values) {
  if (!values || typeof values !== "object" || Array.isArray(values)) return ["the saved settings must be a list of values"];
  const problems = [];
  for (const [path, value] of Object.entries(values)) {
    const field = EDITABLE[path];
    if (!field) problems.push(`${path} can't be changed here`);
    else if (field.kind === "yesNo" ? typeof value !== "boolean" : !Number.isInteger(value) || value < field.min || value > field.max) {
      problems.push(field.kind === "yesNo" ? `${field.label}: choose yes or no` : `${field.label}: a whole number from ${field.min} to ${field.max}`);
    }
  }
  return problems;
}

/** The settings with saved values ({ path: value }) on top. Throws on a value that isn't allowed. */
export function withSaved(settings, values = {}) {
  const problems = savedSettingsProblems(values);
  if (problems.length) throw new Error(`The saved platform settings have problems: ${problems.join("; ")}`);
  const out = structuredClone(settings);
  for (const [path, value] of Object.entries(values)) {
    const keys = path.split(".");
    const last = keys.pop();
    keys.reduce((node, key) => node[key], out)[last] = value;
  }
  return out;
}

/** The current value of each editable setting, by path. */
export const editableValues = (settings) => Object.fromEntries(Object.keys(EDITABLE).map((path) => [path, read(settings, path)]));

/** Where the control room keeps its changes: `store.get(SETTINGS_RECORD)` -> { values, updatedAt, updatedBy } | null. */
export const SETTINGS_RECORD = "settings";

/**
 * The settings as they are now: the service's environment with the control room's saved changes on top. `store` is
 * the platform's small records (clients/stores.js `firestorePlatformState`); without one, the environment alone.
 */
export async function liveSettings({ env = process.env, store } = {}) {
  const base = platformSettings(env);
  const saved = store ? await store.get(SETTINGS_RECORD) : null;
  const current = saved?.values ? withSaved(base, withoutRetired(saved.values)) : base;
  // An open sandbox or an environment default cannot authorize a production opening.
  if (env.BILLING_MODE === "live" && (!env.PLATFORM_PROJECT || saved?.approvedSignupProject !== env.PLATFORM_PROJECT)) {
    return { ...current, signupOpen: false };
  }
  return current;
}

/** What a send says while Google sending isn't switched on. The jobs page tells it from a real failure by these words. */
export const EMAIL_OFF = "Email sending is off: Google sending isn't set up yet (GMAIL_SENDING)";
