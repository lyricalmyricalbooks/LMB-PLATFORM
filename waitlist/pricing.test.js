// What the public pages do with `/api/plans`: prices and bars put right, open, closed or paused, and the founding offer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";
import { liveSettings } from "../signup/live.js";
import { publicPages } from "../site/pages/index.js";
import { amounts, foundingText, loadPlans, statusOf } from "./pricing.js";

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
  assert.equal(words["typical-total"], "$9.53");
  assert.equal(shares["busy-running"], (1495 / 2195).toFixed(3));
  const french = amounts(await plansAnswer({ SIGNUP_OPEN: "true" }), true).words;
  assert.equal(french["typical-total"], "7,53\u00a0$");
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

test("the founding offer shows only when it is on", async () => {
  assert.equal(foundingText(await plansAnswer({ SIGNUP_OPEN: "true", FOUNDING_PERCENT_OFF: "0" })), "");
  const on = await plansAnswer({ SIGNUP_OPEN: "true", FOUNDING_PERCENT_OFF: "25", FOUNDING_PRESSES: "25" });
  assert.equal(foundingText(on), "The first 25 shops pay $3.75 instead of $5, for as long as they stay.");
  assert.equal(foundingText(on, true), "Les 25 premières boutiques paient 3,75\u00a0$ au lieu de 5\u00a0$, tant qu’elles restent.");
});

test("a live-settings failure reads as closed, never as an error", async () => {
  const api = createApi({ signup: {}, verifyIdToken: async () => ({}), settings: platformSettings({}), live: async () => { throw new Error("offline"); } });
  const answer = await api({ method: "GET", path: "/api/plans" });
  assert.equal(answer.status, 200);
  assert.equal(answer.body.signupOpen, false);
});

test("the estimator uses configured cents in each currency and accepts French decimals", async () => {
  const { estimateCents, processingEstimate } = await import("./estimate.js");
  const { fees } = await plansAnswer({ SIGNUP_OPEN: "true", PLAN_PRICE_BOTH: "625", PLAN_PRICE_BOTH_USD: "725" });
  assert.equal(estimateCents(fees, "CAD", "2.95"), 920);
  assert.equal(estimateCents(fees, "USD", "2,95"), 1020);
  for (const raw of ["", "-1", "1.002", "1e2", "1,2,3"]) assert.equal(estimateCents(fees, "USD", raw), null);
  assert.equal(estimateCents({}, "USD", "0"), null);
  assert.deepEqual(processingEstimate(["40", "10,50", "2,9", "0.30"], 753), { perSale: 60, processing: 2400, combined: 3153 });
  assert.equal(processingEstimate(["40", "10", "0", "0"], 500).combined, 500);
  for (const bad of [["0", "1", "2", "3"], ["1.5", "1", "2", "3"], ["1", "1", "101", "0"], ["1", "1", "1", "-1"]]) assert.equal(processingEstimate(bad, 500), null);
});
