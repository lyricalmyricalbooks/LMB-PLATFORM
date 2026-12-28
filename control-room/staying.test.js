// Do shops stay? (staying.js): who counts, from which day a shop has left, and the months it is counted in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createStaying, leftAt, monthsLater, stayingOf } from "./staying.js";
import { leftWords, stayedWords } from "./ui/stayingPage.js";

const NOW = new Date("2026-12-28T17:00:00Z");
const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: NOW.getTime() / 1000, firebase: { sign_in_provider: "google.com" } };
const open = { access: "open", status: "active" };
const shop = (shopId, createdAt, more = {}) => ({ shopId, status: "live", createdAt: `${createdAt}T15:00:00Z`, billing: open, ...more });
const left = (day, trialEnd = null) => ({ billing: { access: "paused", trialEnd: trialEnd && `${trialEnd}T15:00:00Z` }, closing: { stage: "paused", pausedAt: `${day}T15:00:00Z` } });
const sold = (day) => ({ sales: { firstOrderOn: day } });

test("a month later is the same day, or the last one the month has", () => {
  assert.equal(new Date(monthsLater(Date.parse("2026-01-31T10:00:00Z"), 1)).toISOString(), "2026-02-28T10:00:00.000Z");
  assert.equal(new Date(monthsLater(Date.parse("2026-11-15T10:00:00Z"), 3)).toISOString(), "2027-02-15T10:00:00.000Z");
});

test("a shop has left from the day it was paused, and hasn't while it pays or tries", () => {
  assert.equal(leftAt(shop("a", "2026-07-01")), null);
  assert.equal(leftAt(shop("a", "2026-07-01", { billing: { access: "open", cancelAtPeriodEnd: true } })), null);
  assert.equal(leftAt(shop("a", "2026-07-01", { billing: { access: "closed" }, closing: { stage: "closed", pausedAt: "2026-08-01T00:00:00Z", closedAt: "2026-10-01T00:00:00Z" } })), Date.parse("2026-08-01T00:00:00Z"));
  assert.equal(leftAt(shop("a", "2026-07-01", { status: "deleted", billing: null })), Date.parse("2026-07-01T15:00:00Z"), "gone with no date never counts as here");
});

test("each month's shops, month by month, and what the two tiles say", () => {
  const view = stayingOf([
    shop("a", "2026-08-03", sold("2026-08-10")), shop("b", "2026-08-20", left("2026-09-05", "2026-09-03")), shop("c", "2026-09-28", sold("2026-09-30")),
    shop("d", "2026-11-04", left("2026-11-19", "2026-11-18")), shop("e", "2026-12-20", { billing: { access: "open", status: "trialing" } }),
    shop("test", "2026-08-01", { testShop: true }), shop("mine", "2026-08-01", { closure: { by: "x" } }), shop("half", "2026-08-01", { status: "abandoned" }), { shopId: "making", status: "creating", createdAt: "2026-12-01T00:00:00Z" },
  ], NOW);
  assert.deepEqual(view.months, [
    { month: "2026-08", joined: 2, here: [1, 1, 1, 1] }, { month: "2026-09", joined: 1, here: [1, 1, 1] }, { month: "2026-10", joined: 0, here: [] },
    { month: "2026-11", joined: 1, here: [0] }, { month: "2026-12", joined: 1, here: [] },
  ]);
  assert.deepEqual(view.after, { months: 3, stayed: 2, of: 3, firstOn: null });
  assert.deepEqual(view.leaving, { month: 1, count: 2, of: 2, trial: true });
  assert.deepEqual(view.ending, ["e"]);
  assert.equal(stayedWords(view), "Both shops that sold something in the first two weeks stayed. The one that left never made a sale.");
  assert.equal(leftWords(view.leaving), "Most go when the free trial ends.");
});

test("a season's break isn't leaving, and an early goodbye is only the trial's when the trial had ended", () => {
  const rest = { billing: { access: "paused", status: "active", seasonPause: { pausedAt: "2026-11-20T00:00:00Z", resumeAt: "2027-03-01T00:00:00Z" } } };
  assert.equal(leftAt(shop("a", "2026-09-01", rest)), null);
  assert.equal(leftAt(shop("a", "2026-09-01", { ...rest, closing: { stage: "closed", closedAt: "2026-12-01T00:00:00Z" } })), Date.parse("2026-12-01T00:00:00Z"));
  const trial = (...rows) => stayingOf(rows, NOW).leaving.trial;
  assert.equal(trial(shop("a", "2026-10-01", left("2026-10-15"))), false, "it had no trial");
  assert.equal(trial(shop("a", "2026-10-01", left("2026-10-05", "2026-10-15"))), false, "it left well before the end");
  assert.equal(trial(shop("a", "2026-10-01", left("2026-10-29", "2026-10-28"))), true, "a longer trial counts too");
});

test("too soon to say, and nobody at all", () => {
  const young = stayingOf([shop("a", "2026-12-03")], NOW);
  assert.deepEqual([young.after.of, young.after.firstOn, young.leaving], [0, "2027-03-03T15:00:00.000Z", null]);
  assert.equal(stayedWords(young), null);
  assert.equal(leftWords(null), "Nobody has left.");
  assert.deepEqual(stayingOf([], NOW).months, [{ month: "2026-12", joined: 0, here: [] }]);
  assert.deepEqual(stayingOf([shop("old", "2025-01-03"), shop("a", "2026-11-03")], NOW).months.map((m) => m.month), ["2026-11", "2026-12"], "empty months before the first one shown are left out");
  assert.equal(leftWords({ month: 4, count: 2, of: 5, trial: false }), "2 of the 5 that left went then.");
});

test("only a control room admin may read it", async () => {
  const staying = createStaying({ admins: ["admin@example.com"], registry: { listShops: async () => [] }, now: () => NOW });
  assert.equal((await staying.read(admin)).shops, 0);
  await assert.rejects(staying.read({ ...admin, email: "someone@example.com" }), { status: 403 });
});
