// The payment service, put together from its environment (config.js) and the clients it is handed. The function that
// hosts it (server/world.js, under /api/payments) calls this once and routes requests to `handlePayments` (http.js).
import { readServiceConfig } from "./config.js";
import { createStripeApi } from "./stripeApi.js";
import { createPaymentService, httpDeliver } from "./service.js";
import { createSquareApi } from "./squareApi.js";

export { handlePayments } from "./http.js";
export { feeFor, feeForShop, readFeeSettings } from "./fees.js";
export { activeTerms, billingMonth, createFeeLedger } from "./payAsYouSell.js";

/**
 * @param {object} deps
 * @param {object} deps.env the service's environment (process.env); the only place the platform keys are read
 * @param {typeof fetch} deps.fetch for Stripe and for passing events on to shops
 * @param {object} deps.registry the shop registry; deps.auditLog each shop's audit log; deps.accounts the service's
 *   record of the accounts it made (service.js has the shapes)
 * @param {object} [deps.squareTokens] the presses' sealed Square tokens; deps.squareStates Connect Square's one-use states
 *   (square.js has the shapes; both platform-project collections in the real service)
 * @param {object} [deps.email] the email service (services/email), for the owner's one past-due email (7.9)
 * @param {object} [deps.feeLedger] the pay-as-you-sell ledger store (payAsYouSell.js; 6.19)
 */
export function createPaymentsFromEnv({ env, fetch, registry, auditLog, accounts, squareTokens = null, squareStates = null, email = null, feeLedger = null, deliveryStats = null, liveSales = null, bankDisputes = null, cardsNews = undefined, now }) {
  const config = readServiceConfig(env);
  const squareReady = Boolean((config.square.apps.live || config.square.apps.test) && squareTokens && squareStates);
  return createPaymentService({
    ...(squareReady ? { squareApi: createSquareApi({ fetch, apps: config.square.apps }), tokens: squareTokens, states: squareStates } : {}),
    stripe: createStripeApi({ fetch, keys: config.keys, apiVersion: config.stripeApiVersion }),
    registry,
    auditLog,
    accounts,
    deliver: httpDeliver(fetch),
    config,
    email,
    feeLedger,
    deliveryStats,
    liveSales,
    bankDisputes,
    ...(cardsNews ? { cardsNews } : {}),
    now,
  });
}

/**
 * The Stripe client for the platform's own billing (services/billing): the presses' Colophon subscriptions, charged on
 * the platform's own Stripe account, not on a connected one. The platform key is still read only here.
 */
export function platformBillingStripe({ env, fetch }) {
  const config = readServiceConfig(env);
  return createStripeApi({ fetch, keys: config.keys, apiVersion: config.stripeApiVersion });
}

/** The shop maker's Stripe client (setup/payments.js `providers.stripe`), backed by the service. */
export const setupClient = (service) => ({
  findAccount: (shopId) => service.findAccount(shopId),
  createAccount: (shopId, details) => service.createAccount(shopId, details),
});

/**
 * The payment service's keys as the hosted server gets them (server/deploy.js): each environment name the service
 * reads and the Secret Manager secret Cloud Run fills it from. Only the test ones: the hosted server bills in test mode
 * until Julian's go (code plan 15.6). The names stay in this folder; nothing outside it names the platform key.
 */
export const PAYMENTS_SECRETS = Object.freeze([
  Object.freeze({ env: "STRIPE_PLATFORM_TEST_KEY", secret: "stripe-platform-test-key", api: true, jobs: true }),
  Object.freeze({ env: "STRIPE_CONNECT_WEBHOOK_SECRET_TEST", secret: "stripe-connect-webhook-secret-test", api: true, jobs: false }),
]);

// Only the approved live deployment binds these. Test merchant checkout remains available for setup.
export const LIVE_PAYMENT_SECRETS = Object.freeze([
  { env: "STRIPE_PLATFORM_LIVE_KEY", secret: "stripe-platform-live-key", api: true, jobs: true },
  { env: "STRIPE_CONNECT_WEBHOOK_SECRET_LIVE", secret: "stripe-connect-webhook-secret-live", api: true, jobs: false },
]);

/** Whether this environment holds the platform's Stripe test key (the shop maker's step waits without it). */
export const hasTestKey = (env = {}) => Boolean(String(env.STRIPE_PLATFORM_TEST_KEY ?? "").trim());

/** Refuses live Stripe settings in this environment: the hosted server runs in test mode only for now (15.6). */
export function refuseLiveKeys(env = {}) {
  if (String(env.STRIPE_PLATFORM_LIVE_KEY ?? "").trim() || String(env.STRIPE_CONNECT_WEBHOOK_SECRET_LIVE ?? "").trim()) {
    throw new Error("The hosted server must not hold live Stripe settings yet (code plan 15.6): remove the live key and the live events secret.");
  }
}

/** Lists any live Stripe platform key or Connect webhook secret missing from this environment. */
export function liveKeysMissing(env = {}) {
  const missing = [];
  if (!String(env.STRIPE_PLATFORM_LIVE_KEY ?? "").trim()) missing.push("STRIPE_PLATFORM_LIVE_KEY");
  if (env.PLATFORM_ROLE !== "jobs" && !String(env.STRIPE_CONNECT_WEBHOOK_SECRET_LIVE ?? "").trim()) missing.push("STRIPE_CONNECT_WEBHOOK_SECRET_LIVE");
  return missing;
}
