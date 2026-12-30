// Set up › Connections (connections.js): what is connected, said without ever showing a key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COMPANIES, createConnections, standing } from "./connections.js";
import { WORDS, standsAs } from "./ui/connectionsPage.js";
import { SECRETS } from "../server/deploy.js";

const NOW = "2026-12-30T12:00:00.000Z";
const claims = (email) => ({ uid: "a", email, email_verified: true, auth_time: Math.floor(Date.parse(NOW) / 1000), firebase: { sign_in_provider: "google.com" } });
const admin = claims("admin@example.com");
const all = COMPANIES.flatMap((group) => group.items);
const find = (view, id) => view.groups.flatMap((group) => group.items).find((item) => item.id === id);
const desk = (env, more = {}) => createConnections({ admins: ["admin@example.com"], env, now: () => new Date(NOW), ...more });

test("every company has its words, and every key it needs is one the server really gets", () => {
  assert.deepEqual(all.map((item) => item.id).sort(), Object.keys(WORDS).sort());
  const known = new Set(SECRETS.map((key) => key.secret));
  for (const item of all) {
    // Google Wallet has no key: the server signs as its own account, so its settings are what it needs.
    assert.ok(item.ask || item.keys.length || item.settings?.length, item.id);
    // Live money's keys join the deploy only when its owner opens it (services/payments).
    if (item.id !== "stripe-live") for (const key of [...(item.keys ?? []), ...(item.extra ?? [])]) assert.ok(known.has(key.secret), `${item.id}: ${key.secret}`);
  }
});

test("connected, half done and not connected; a shared key alone doesn’t count as half", () => {
  const meta = all.find((item) => item.id === "meta");
  assert.equal(standing(meta, {}).state, "off");
  assert.equal(standing(meta, { SOCIAL_TOKEN_KEY: "x", SOCIAL_ENABLED: "true" }).state, "off");
  assert.equal(standing(meta, { SOCIAL_TOKEN_KEY: "x", META_APP_ID: "x" }).state, "part");
  assert.equal(standing(meta, { SOCIAL_TOKEN_KEY: "x", META_APP_ID: "x", META_APP_SECRET: " " , SOCIAL_ENABLED: "true" }).state, "part");
  assert.equal(standing(meta, { SOCIAL_TOKEN_KEY: "x", META_APP_ID: "x", META_APP_SECRET: "y", SOCIAL_ENABLED: "TRUE" }).state, "on");
});

test("a company isn’t connected until the setting that opens it to shops is on too", () => {
  const ready = (id, settings) => {
    const item = all.find((one) => one.id === id);
    return standing(item, { ...Object.fromEntries([...item.keys, ...(item.extra ?? [])].map((key) => [key.env, "x"])), ...settings }).state;
  };
  assert.deepEqual([ready("google", {}), ready("google", { GOOGLE_CONNECT_ENABLED: "true" })], ["part", "on"]);
  assert.deepEqual([ready("quickbooks", {}), ready("quickbooks", { ACCOUNTING_ENABLED: "true" })], ["part", "on"]);
  const ebay = { SOCIAL_ENABLED: "true", EBAY_RUNAME: "x" };
  assert.deepEqual([ready("ebay", ebay), ready("ebay", { ...ebay, MARKETPLACE_PLACES: "amazon" }), ready("ebay", { ...ebay, MARKETPLACE_PLACES: "Amazon, eBay" })], ["part", "part", "on"]);
  assert.equal(ready("plaid", { PLAID_ENV: "sandbox", ...Object.fromEntries(all.find((one) => one.id === "plaid").settings.slice(0, 1).map((one) => [one.env, one.value])) }), "part", "pretend banks aren’t connected");
});

test("no key’s value ever leaves the server, and only the owner reads the page", async () => {
  const env = Object.fromEntries(SECRETS.map((key) => [key.env, `value-of-${key.secret}-sk_live_1`]));
  const view = await desk(env).read(admin);
  assert.ok(!JSON.stringify(view).includes("value-of"));
  assert.equal(find(view, "google").state, "part", "the keys alone don’t open it to shops");
  await assert.rejects(desk(env).read(claims("someone@example.com")), { status: 403 });
});

test("shops using each are counted, stopped ones are said, and a count that can’t be read isn’t zero", async () => {
  const query = async (name) => ({
    googleConnections: [{ path: "googleConnections/a", data: { sealed: true } }, { path: "googleConnections/b", data: { sealed: true, revokedAt: NOW } }],
    socialConnections: [{ data: { shopId: "a", network: "pinterest" } }, { data: { shopId: "a", network: "pinterest" } }, { data: { shopId: "b", network: "pinterest", disconnectedAt: NOW } }],
  })[name] ?? [];
  const view = await desk({}, { platform: { query }, stopped: async () => [{ app: "google" }, { app: "social", network: "pinterest" }, { app: "social", network: "meta" }] }).read(admin);
  assert.deepEqual([find(view, "google").shops, find(view, "google").stopped, find(view, "pinterest").shops, find(view, "slack").shops, find(view, "pinterest").stopped, find(view, "tiktok").stopped], [1, 1, 1, null, 1, 0]);
  const broken = await desk({}, { platform: { query: async () => { throw new Error("no"); } }, stopped: async () => { throw new Error("no"); } }).read(admin);
  assert.deepEqual([find(broken, "google").shops, find(broken, "google").stopped, find(broken, "slack").stopped], [null, null, 0]);
});

test("email and opening shops ask what is really so", async () => {
  const view = await desk({}, { emailOn: async () => true, openShops: async () => { throw new Error("Google said no"); } }).read(admin);
  assert.deepEqual([find(view, "gmail").state, find(view, "open-shops").state], ["on", "off"]);
});

test("each standing in a word or two", () => {
  assert.deepEqual(standsAs({ state: "on", shops: 0, stopped: 0 }), ["good", "Connected"]);
  assert.deepEqual(standsAs({ state: "on", shops: 1, stopped: 0 }), ["good", "1 shop"]);
  assert.deepEqual(standsAs({ state: "on", shops: 3, stopped: 2 }), ["bad", "Stopped in 2 shops"]);
  assert.deepEqual(standsAs({ state: "part" }), ["warn", "Half done"]);
  assert.deepEqual(standsAs({ state: "on", shops: 2, stopped: null }), ["warn", "Couldn’t be checked"], "unread is never said to be fine");
});
