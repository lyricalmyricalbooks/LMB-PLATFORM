// Starter scores: the weekly test asks Google for every starter's sample shop (home and shop page, phone and computer)
// at the platform's own address, keeps two scores out of 100 per page, averages them, flags what is under Shopify's bar
// (60 speed, 90 accessibility), keeps a page Google couldn't test with its reason, and only admins read the result.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BAR, DEVICES, SCORES_RECORD, SCORE_PAGES, createStarterScores, samplePage, scoresOf, starterScoresRoutes, starterSummary } from "./starterScores.js";
import { STARTERS } from "./starterSites.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakePlatformState } from "./fakes.js";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";

const NOW = Date.parse("2026-12-13T10:30:00Z");
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const PRESS = { uid: "uid-owner", email: "owner@example.com", email_verified: true };
const answer = (speed, access) => ({ lighthouseResult: { categories: { performance: { score: speed }, accessibility: { score: access } } } });

function world(reply) {
  const asked = [];
  const settingsStore = fakePlatformState();
  const fetch = async (url) => {
    asked.push(new URL(url));
    const body = reply(new URL(url));
    if (body instanceof Error) throw body;
    return { json: async () => body };
  };
  const desk = createStarterScores({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), settingsStore, fetch, env: { PLATFORM_URL: "https://colophon.example/" }, now: () => new Date(NOW) });
  return { desk, asked, settingsStore };
}

test("a sample page is the starter's own colour version on the platform site", () => {
  assert.equal(samplePage("https://colophon.example/", "starter-larder", SCORE_PAGES[1]), "https://colophon.example/demo/collections/all?starter=starter-larder&style=berry");
});

test("Google's answer becomes two scores out of 100, or the reason it couldn't test", () => {
  assert.deepEqual(scoresOf(answer(0.734, 0.96)), { speed: 73, access: 96 });
  assert.deepEqual(scoresOf({ error: { message: "Lighthouse returned error: NO_FCP" } }), { error: "Lighthouse returned error: NO_FCP" });
  assert.deepEqual(scoresOf(null), { error: "Google sent no scores." });
});

test("averages skip untested pages and name what is under the bar", () => {
  assert.deepEqual(BAR, { speed: 60, access: 90 });
  const summary = starterSummary([{ speed: 50, access: 95 }, { speed: 60, access: 91 }, { error: "timed out" }]);
  assert.equal(summary.speed, 55);
  assert.equal(summary.access, 93);
  assert.deepEqual(summary.below, ["speed"]);
  assert.deepEqual(starterSummary([{ error: "x" }]).below, [], "nothing tested is not under the bar");
});

test("the weekly run tests every starter's two pages on both devices and keeps one record", async () => {
  const w = world((url) => (url.searchParams.get("url").includes("starter-larder") ? answer(0.41, 0.93) : answer(0.8, 0.97)));
  const result = await w.desk.run();
  assert.equal(w.asked.length, STARTERS.length * SCORE_PAGES.length * DEVICES.length);
  for (const url of w.asked) {
    assert.equal(url.origin + url.pathname, "https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    assert.deepEqual(url.searchParams.getAll("category"), ["performance", "accessibility"]);
    assert.ok(["mobile", "desktop"].includes(url.searchParams.get("strategy")));
    assert.ok(url.searchParams.get("url").startsWith("https://colophon.example/demo/"));
    assert.equal(url.searchParams.get("key"), null, "no key unless one is set");
  }
  assert.deepEqual(result, { tested: w.asked.length, failed: 0, below: ["starter-larder"] });
  const record = await w.settingsStore.get(SCORES_RECORD);
  assert.equal(record.at, new Date(NOW).toISOString());
  assert.equal(record.starters["starter-larder"].speed, 41);
  assert.equal(record.starters["starter-larder"].pages.length, 4);
  assert.deepEqual(record.starters["aurel-editorial"].below, []);
});

test("a page Google couldn't reach keeps its reason and the rest still count", async () => {
  let n = 0;
  const w = world(() => { n += 1; return n === 1 ? new Error("socket hang up") : answer(0.7, 0.95); });
  const result = await w.desk.run();
  assert.equal(result.failed, 1);
  const pages = Object.values((await w.settingsStore.get(SCORES_RECORD)).starters).flatMap((s) => s.pages);
  assert.equal(pages.filter((p) => p.error === "socket hang up").length, 1);
});

test("only platform admins read the scores", async () => {
  const w = world(() => answer(0.7, 0.95));
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: starterScoresRoutes(w.desk), log: () => {} });
  const get = (claims) => api({ method: "GET", path: "/api/control/starter-scores", headers: { Authorization: `Bearer ${JSON.stringify(claims)}` } });
  assert.equal((await get(PRESS)).status, 403);
  const before = await get(ADMIN);
  assert.equal(before.status, 200);
  assert.equal(before.body.at, null);
  await w.desk.run();
  const after = (await get(ADMIN)).body;
  assert.equal(Object.keys(after.starters).length, STARTERS.length);
  assert.deepEqual(after.bar, BAR);
  assert.deepEqual(after.pages.map((p) => p.id), ["home", "shop"]);
});
