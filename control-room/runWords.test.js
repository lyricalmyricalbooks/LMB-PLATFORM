// The plain words behind the scenes and on the Launch page (ui/runUi.js, ui/launchUi.js), without a page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JOBS } from "../services/jobs/index.js";
import { JOURNEYS, launchChecks } from "./launch.js";
import { LAUNCH_WORDS, journeyName, launchRows, shopIdsFrom } from "./ui/launchUi.js";
import { JOB_NAMES, addressLine, addressSaid, agoWords, backupLine, modelName, shareWords, shortVersion } from "./ui/runUi.js";

const NOW = Date.parse("2026-12-22T15:00:00Z");

test("every daily job has a few plain words, and no word is left for a job that's gone", () => {
  assert.deepEqual(Object.keys(JOB_NAMES).sort(), JOBS.map((job) => job.name).sort());
  for (const words of Object.values(JOB_NAMES)) assert.doesNotMatch(words, /\b(press|presses|webhook|sync|cron|sweep|API)\b/);
});

test("every launch check has its own words, in no system terms", () => {
  const keys = ["stripe", "connect-events", "billing-events", "email"].map((id) => ({ id, label: id, ready: false }));
  const checks = launchChecks({ keys, countries: [], reviews: {} }, [{ shopId: "t", pressName: "Test Press", status: "live" }, { shopId: "u", pressName: "Test Goods", status: "live", checkout: { ready: true } }]);
  for (const check of checks) assert.ok(LAUNCH_WORDS[check.id], check.id);
  const row = launchRows(checks, [{ pressName: "Test Press" }, { pressName: "Test Goods", checkout: { ready: true } }]).find((r) => r.id === "test-purchase");
  assert.equal(row.sub, "Still to try on Test Press.");
  assert.equal(launchRows([{ id: "new-one", label: "A new check", action: "Do it.", ready: false }])[0].title, "A new check");
  assert.deepEqual(new Set(JOURNEYS.map(journeyName)).size, 12);
  assert.equal(journeyName({ kind: "books", country: "CA", language: "fr-CA" }), "Bookshop, Canada, French");
});

test("shops are written by name, any case, once each; what matches nothing is said back", () => {
  const shops = [{ shopId: "kestrel", pressName: "Kestrel Books" }, { shopId: "moth-press", pressName: "Moth Press" }];
  assert.deepEqual(shopIdsFrom(" kestrel books, MOTH-PRESS, Kestrel Books, Nobody ,", shops), { ids: ["kestrel", "moth-press"], unknown: ["Nobody"] });
  assert.deepEqual(shopIdsFrom("", shops), { ids: [], unknown: [] });
});

test("a web address says how it is and who can change it", () => {
  assert.equal(addressSaid({ state: "live" }), "It opens.");
  assert.match(addressSaid({ state: "live", expiringSoon: true }), /runs out soon/);
  for (const state of ["securing", "connecting", "waiting_dns", "down"]) assert.doesNotMatch(addressSaid({ state }), /[_()]|DNS/i, state);
  assert.match(addressSaid(null), /no longer uses/);
  assert.equal(addressLine({ counts: { total: 3, down: 1 } }), "1 web address doesn’t open right now.");
  assert.equal(addressLine({ counts: { total: 3, down: 0, expiringSoon: 0, pending: 0 } }), "All 3 open right now.");
});

test("backups, versions and times in a few words", () => {
  assert.equal(backupLine({ counts: { totalLive: 4, failingOrStale: 1 } }), "1 shop has no fresh copy. The rest were copied last night.");
  assert.equal(shortVersion("1.2.146-gabcdef123456"), "1.2.146");
  assert.deepEqual([agoWords("2026-12-22T14:58:00Z", NOW), agoWords("2026-12-22T12:00:00Z", NOW), agoWords("2026-12-21T10:00:00Z", NOW), agoWords(null, NOW)], ["2 minutes ago", "3 hours ago", "yesterday", ""]);
});

test("the helper's figures are said plainly", () => {
  assert.deepEqual([shareWords(0, 10), shareWords(6, 418), shareWords(1, 5000), shareWords(1, 4), shareWords(0, 0)], ["none", "1.4%", "under 0.1%", "25%", "none"]);
  assert.deepEqual(["deepseek-ai/deepseek-v4.1-flash-maas", "gemini-3.1-flash-lite", "x/other"].map(modelName), ["DeepSeek", "Gemini", "other"]);
});
