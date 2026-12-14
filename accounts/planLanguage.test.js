import test from "node:test";
import assert from "node:assert/strict";
import { billingWordsFr } from "./billingWords.js";

test("French billing uses the recorded trial date, card and price", () => {
  const trial = { status: "trialing", access: "open", price: "US$5", trialDaysLeft: 3, trialEnd: "2026-12-15T15:00:00Z" };
  const first = billingWordsFr(trial);
  assert.match(first.when, /3 jours/);
  assert.match(first.card, /Aucune carte requise/);
  const card = billingWordsFr({ ...trial, hasCard: true, card: { brand: "visa", last4: "1234", expMonth: 2, expYear: 2030 } });
  assert.ok(card.when.includes("US$5"));
  assert.match(card.when, /15 décembre 2026/);
  assert.match(card.card, /Visa.*1234.*02\/2030/);
});

test("French cancellation uses the actual closing date and respects a paused shop", () => {
  const b = { access: "open", cancelEndsAt: "2026-12-30T17:00:00Z", currentPeriodEnd: "2026-12-12T15:00:00Z" };
  assert.match(billingWordsFr(b).cancelAsk, /30 décembre 2026/);
  const paused = billingWordsFr({ ...b, access: "paused" });
  assert.match(paused.cancelAsk, /fermée au public/);
  assert.doesNotMatch(paused.cancelAsk, /ouverte/);
  assert.match(billingWordsFr({ ...b, access: "closed" }).when, /90 jours/);
});
