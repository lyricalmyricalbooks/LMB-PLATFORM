// What the public pages do with `/api/plans`: prices and bars put right, open, closed or paused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";
import { liveSettings } from "../signup/live.js";
import { publicPages } from "../site/pages/index.js";
import { MONTHS, useCost } from "./bill.js";
import { STEPS, guessCurrency, keepWords, lotCents, lotWords, monthBill, processingEstimate } from "./estimate.js";
import { amounts, loadPlans, statusOf } from "./pricing.js";

async function plansAnswer(env = {}) {
  const api = createApi({ signup: {}, verifyIdToken: async () => ({}), settings: platformSettings(env), live: () => liveSettings({ env }) });
  return (await api({ method: "GET", path: "/api/plans" })).body;
}

test("no answer, a refusal or an odd answer leaves the page as it was built", async () => {
  assert.equal(await loadPlans({ fetch: async () => { throw new Error("offline"); }, url: "/api/plans" }), null);
  assert.equal(await loadPlans({ fetch: async () => ({ ok: false }), url: "/api/plans" }), null);
  assert.equal(await loadPlans({ fetch: async () => ({ ok: true, json: async () => ({ error: "x" }) }), url: "/api/plans" }), null);
  assert.equal(await loadPlans({ fetch: async () => assert.fail("no address, no ask"), url: "" }), null);
  const answer = await plansAnswer();
  assert.deepEqual(await loadPlans({ fetch: async () => ({ ok: true, json: async () => answer }), url: "/api/plans" }), answer);
});

test("open, closed and paused; closed wins over paused, and services have their own switch", async () => {
  assert.equal(statusOf(await plansAnswer()), "closed", "sign-up is off by default");
  assert.equal(statusOf(await plansAnswer({ SIGNUP_OPEN: "true" })), "open");
  assert.equal(statusOf({ signupOpen: true, openingAvailable: false }), "paused");
  assert.equal(statusOf({ signupOpen: false, openingAvailable: false }), "closed");
  assert.equal(statusOf({ signupOpen: true, servicesOpen: false }, "services"), "closed");
  assert.equal(statusOf({ signupOpen: true, servicesOpen: false }), "open");
});

test("the amounts follow the control room's price, and cover every price the pages show", async () => {
  const { words, shares } = amounts(await plansAnswer({ SIGNUP_OPEN: "true", PLAN_PRICE_SHOP: "700", PLAN_PRICE_STOCKROOM: "700", PLAN_PRICE_BOTH: "700" }));
  assert.equal(words.fee, "$7");
  assert.equal(words["fee-cents"], "$7.00");
  assert.equal(words["typical-total"], "$9.28");
  assert.equal(shares["busy-running"], (1640 / 2340).toFixed(3));
  const french = amounts(await plansAnswer({ SIGNUP_OPEN: "true" }), true).words;
  assert.equal(french["typical-total"], "7,28\u00a0$");
  const html = Object.values(publicPages()).join("");
  for (const [, name] of html.matchAll(/data-price="([^"]+)"/g)) assert.ok(words[name], name);
  for (const [, name] of html.matchAll(/data-bar="([^"]+)"/g)) assert.ok(shares[name], name);
  assert.deepEqual(amounts({ signupOpen: true }), { words: {}, shares: {} });
});

test("the pages are built with what the default answer says", async () => {
  const { words } = amounts(await plansAnswer({ SIGNUP_OPEN: "true" }));
  const html = publicPages()["/waitlist/pricing.html"];
  for (const [, name, text] of html.matchAll(/data-price="([^"]+)">([^<]+)</g)) assert.equal(words[name], text, name);
});

test("a live-settings failure reads as closed, never as an error", async () => {
  const api = createApi({ signup: {}, verifyIdToken: async () => ({}), settings: platformSettings({}), live: async () => { throw new Error("offline"); } });
  const answer = await api({ method: "GET", path: "/api/plans" });
  assert.equal(answer.status, 200);
  assert.equal(answer.body.signupOpen, false);
});

test("the calculator: a typical month as built, in both languages and currencies, and rows that add up", () => {
  const cad = monthBill({ month: MONTHS.typical, feeCents: 500 });
  assert.equal(cad.totalCents, 728);
  assert.equal(cad.rows.reduce((sum, row) => sum + row.cents, 0), cad.totalCents);
  assert.deepEqual(cad.rows.map((row) => [row.id, row.used]), [["plan", undefined], ["visitors", "6\u00a0GB"], ["records", undefined], ["upkeep", undefined], ["emails", "460"], ["photos", "750\u00a0MB"]]);
  const usd = monthBill({ month: MONTHS.typical, feeCents: 500, currency: "USD", french: true });
  assert.ok(usd.totalCents < cad.totalCents);
  assert.equal(usd.rows[1].used, "6\u00a0Go");
  for (const month of Object.values(MONTHS)) for (const [id, n] of Object.entries(month)) assert.ok(STEPS[id].includes(n), `${id} can be set to ${n}`);
});

test("every lot in the price table is what the bill is made from", () => {
  assert.equal(lotWords(lotCents("pages", "CAD")), "21.5¢");
  assert.equal(lotWords(lotCents("emails", "CAD"), true), "6,0\u00a0¢");
  const one = (use) => useCost(use).cents;
  assert.equal(Math.round(lotCents("saves", "CAD") * 100), one({ writes: 10_000_000 }));
  assert.equal(Math.round(lotCents("work", "CAD") * 1_000), one({ invocations: 1_000_000, computeGbSeconds: 50_000 }));
});

test("what someone would keep: more, the same, less, and never a sum from a half-typed amount", () => {
  assert.equal(keepWords("40", 728), "You’d keep about $393 a year");
  assert.equal(keepWords("40,00", 728, true), "Vous garderiez environ 393\u00a0$ par an");
  assert.equal(keepWords("7.28", 728), "You’d pay about the same");
  assert.match(keepWords("0", 728), /already pay less.*\$87 more/);
  for (const raw of ["", "-1", "1.002", "1e2", "1,2,3"]) assert.equal(keepWords(raw, 728), null);
});

test("US dollars only for an American clock", () => {
  assert.deepEqual(["America/New_York", "America/Indiana/Knox", "America/Toronto", "Europe/Paris", ""].map(guessCurrency), ["USD", "USD", "CAD", "CAD", "CAD"]);
});

test("card fees are worked out on one order, then multiplied, and refuse odd entries", () => {
  assert.deepEqual(processingEstimate(["40", "10,50", "2,9", "0.30"], 753), { perSale: 60, processing: 2400, combined: 3153 });
  assert.equal(processingEstimate(["40", "10", "0", "0"], 500).combined, 500);
  for (const bad of [["0", "1", "2", "3"], ["1.5", "1", "2", "3"], ["1", "1", "101", "0"], ["1", "1", "1", "-1"]]) assert.equal(processingEstimate(bad, 500), null);
});
