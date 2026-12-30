// Set up › Connections (30 December 2026; docs/decisions/2026-12-30-connections-page.md): every outside company Colophon
// is signed up with, what it's for, and whether it's connected. Before this only the ones the launch needs were shown;
// whether shops could connect Pinterest, say, was only in the server's settings.
//
//   GET /api/control/connections   { groups: [{ id, items: [{ id, state, needs: [{ name, there }], shops, stopped }] }], project, checkedAt }
//
// Only whether each key is there ever leaves the server, never a value. The words are in ui/connectionsPage.js.
//
// Clients passed in: `env` (where the keys are read), `platform` (query, for how many shops use each), `stopped()`
// (connectionsDesk.js), `emailOn()`, `openShops()` (whether the room may open shops' admins)
import { adminOf } from "./controlRoom.js";
import { LIVE_PAYMENT_SECRETS, PAYMENTS_SECRETS } from "../services/payments/index.js";
import { BILLING_SECRETS } from "../services/billing/index.js";
import { GOOGLE_SECRETS } from "../google/config.js";
import { ACCOUNTING_SECRETS } from "../services/accounting/config.js";
import { SOCIAL_SECRETS } from "../services/social/config.js";
import { BANK_FEED_SECRETS, BANK_FEED_SETTING } from "../services/bankfeed/config.js";
import { TEXTS_SECRETS, TEXTS_SETTING } from "../services/texts/config.js";
import { WALLET_SETTING } from "../services/wallet/config.js";
import { MARKETPLACE_SECRETS } from "../services/marketplaces/config.js";
import { GITHUB_START_SECRETS } from "../services/release-runner/githubRuns.js";
import { SHIPPO_SECRETS, SIGN_IN_SECRETS } from "../server/secretNames.js";

const starting = (secrets, ...starts) => secrets.filter(({ env }) => starts.some((start) => env.startsWith(start)));
const setting = ({ env, value }) => ({ env, value });
const SEAL = SOCIAL_SECRETS.filter(({ env }) => env === "SOCIAL_TOKEN_KEY");
const SOCIAL_ON = { env: "SOCIAL_ENABLED", value: "true" };
/** MARKETPLACE_PLACES is a list, so both can be in it. */
const SELLS_ON = (place) => ({ env: "MARKETPLACE_PLACES", value: place, among: true });
const social = (id, ...starts) => ({ id, keys: [...starting(SOCIAL_SECRETS, ...starts), ...SEAL], settings: [SOCIAL_ON] });

/**
 * Each company: the keys it needs (all of them), and the settings beside them. `network` and `uses` say where the shops
 * that connected it are kept.
 */
export const COMPANIES = Object.freeze([
  { id: "colophon", items: [
    { id: "stripe-test", keys: [...PAYMENTS_SECRETS, ...BILLING_SECRETS] },
    { id: "stripe-live", keys: [...LIVE_PAYMENT_SECRETS, ...BILLING_SECRETS] },
    { id: "gmail", ask: "emailOn" },
    { id: "github", keys: [...GITHUB_START_SECRETS] },
    { id: "open-shops", ask: "openShops" },
  ] },
  { id: "shops", items: [
    { id: "google", keys: [...GOOGLE_SECRETS], settings: [{ env: "GOOGLE_CONNECT_ENABLED", value: "true" }], uses: "googleConnections" },
    { id: "quickbooks", keys: ACCOUNTING_SECRETS.filter(({ env }) => !env.endsWith("_TEST")), settings: [{ env: "ACCOUNTING_ENABLED", value: "true" }], uses: "accountingConnections" },
    { id: "shippo", keys: [...SHIPPO_SECRETS] },
    { ...social("meta", "META_"), network: ["meta"] },
    { ...social("pinterest", "PINTEREST_"), network: ["pinterest"] },
    { ...social("tiktok", "TIKTOK_CLIENT"), network: ["tiktok"] },
    { ...social("tiktok-ads", "TIKTOK_ADS"), network: ["tiktokads"] },
    { ...social("snapchat", "SNAPCHAT_"), network: ["snapchat"] },
    { ...social("reddit", "REDDIT_"), network: ["reddit"] },
    { ...social("ebay", "EBAY_"), extra: MARKETPLACE_SECRETS, settings: [SOCIAL_ON, SELLS_ON("ebay"), { env: "EBAY_RUNAME" }], network: ["ebay"] },
    { ...social("amazon", "AMAZON_"), settings: [SOCIAL_ON, SELLS_ON("amazon"), { env: "AMAZON_APP_ID" }], network: ["amazon"] },
    { id: "klaviyo", keys: starting(SIGN_IN_SECRETS, "KLAVIYO_") },
    { id: "mailchimp", keys: starting(SIGN_IN_SECRETS, "MAILCHIMP_") },
    { id: "slack", keys: starting(SIGN_IN_SECRETS, "SLACK_") },
    { id: "discord", keys: starting(SIGN_IN_SECRETS, "DISCORD_") },
  ] },
  { id: "extras", items: [
    { id: "plaid", keys: [...BANK_FEED_SECRETS], settings: [setting(BANK_FEED_SETTING), { env: "PLAID_ENV", value: "production" }] },
    { id: "twilio", keys: [...TEXTS_SECRETS], settings: [setting(TEXTS_SETTING), { env: "TWILIO_FROM" }] },
    { id: "google-wallet", keys: [], settings: [setting(WALLET_SETTING), { env: "GOOGLE_WALLET_ISSUER" }] },
  ] },
]);

const SHARED = new Set([...SEAL, ...BILLING_SECRETS].map((key) => key.secret).concat(`${SOCIAL_ON.env}=${SOCIAL_ON.value}`));
const has = (env, name) => String(env[name] ?? "").trim() !== "";
const holds = (env, { env: name, value, among }) => { const held = String(env[name] ?? "").trim().toLowerCase(); return among ? held.split(",").map((one) => one.trim()).includes(value) : value ? held === value : has(env, name); };

/** One company against the server's settings: "on", "part" (some of it is there) or "off", and each thing it needs. */
export function standing(item, env) {
  const needs = [
    ...[...(item.keys ?? []), ...(item.extra ?? [])].map((key) => ({ kind: "key", name: key.secret, there: has(env, key.env) })),
    ...(item.settings ?? []).map((one) => ({ kind: "setting", name: one.value ? `${one.env}=${one.value}` : one.env, there: holds(env, one) })),
  ];
  // A key several companies share doesn't make one of them half done.
  const own = needs.filter((need) => !SHARED.has(need.name));
  return { state: needs.length && needs.every((need) => need.there) ? "on" : own.some((need) => need.there) ? "part" : "off", needs };
}

export function createConnections({ admins, env = {}, project = null, platform = null, stopped = null, emailOn = null, openShops = null, now = () => new Date() }) {
  const quietly = async (work, or) => { try { return await work(); } catch { return or; } };
  /** How many shops have each connected now. Null when it couldn't be read. */
  async function users() {
    const [google, books, networks] = await Promise.all(["googleConnections", "accountingConnections", "socialConnections"].map((name) => platform.query(name, { limit: 5000 })));
    const shopOf = (row) => row.data?.shopId ?? String(row.path ?? row.id ?? "").split("/").pop();
    const count = (rows) => new Set(rows.map(shopOf)).size;
    return (item) => (item.uses === "googleConnections" ? count(google.filter(({ data }) => data?.sealed && !data.revokedAt))
      : item.uses === "accountingConnections" ? count(books.filter(({ data }) => data && !data.disconnectedAt))
        : item.network ? count(networks.filter(({ data }) => item.network.includes(data?.network) && !data.disconnectedAt)) : null);
  }
  return {
    async read(claims) {
      adminOf(claims, admins, now().getTime());
      const asks = { emailOn: async () => (await emailOn?.()) === true, openShops: async () => (await openShops?.())?.ready === true };
      const [counts, lost] = await Promise.all([platform ? quietly(users, null) : null, stopped ? quietly(stopped, null) : []]);
      const groups = await Promise.all(COMPANIES.map(async (group) => ({
        id: group.id,
        items: await Promise.all(group.items.map(async (item) => {
          const at = item.ask ? { state: (await quietly(asks[item.ask], false)) ? "on" : "off", needs: [] } : standing(item, env);
          const theirs = (one) => (item.network ? one.app === "social" && item.network.includes(one.network) : item.uses ? one.app === (item.uses === "googleConnections" ? "google" : "quickbooks") : false);
          return { id: item.id, ...at, shops: counts ? counts(item) : null, stopped: lost ? lost.filter(theirs).length : item.network || item.uses ? null : 0 };
        })),
      })));
      return { groups, project, checkedAt: now().toISOString() };
    },
  };
}

export const connectionsPageRoutes = (desk) => ({ "GET /api/control/connections": (claims) => desk.read(claims) });
