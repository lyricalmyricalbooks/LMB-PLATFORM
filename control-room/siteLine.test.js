// Messages › On your website (siteLine.js): one line across Colophon's own website, put up and taken down by an admin,
// gone by itself after its last day, in each language only when it was written in it, and never leading off our own pages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createSiteLine, siteLinePublicRoutes, siteLineRoutes } from "./siteLine.js";
import { PLACES, lineDay } from "./siteLineWords.js";
import { lineState } from "./ui/siteLineUi.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { NETWORK_ROUTES } from "../signup/limits.js";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";
import { publicPages } from "../site/pages/index.js";

function world() {
  let clock = Date.parse("2027-01-05T15:00:00Z");
  const now = () => new Date(clock);
  const activity = fakeActivity();
  const state = fakePlatformState();
  let reads = 0;
  const siteLine = createSiteLine({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), state: { ...state, get: async (name) => { reads += 1; return state.get(name); }, set: (...a) => state.set(...a) }, activity, now });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: siteLineRoutes(siteLine), publicRoutes: siteLinePublicRoutes(siteLine), log: () => {} });
  const admin = () => ({ uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(clock / 1000) });
  const ask = (path, body, who = admin()) => api({ method: body === undefined ? "GET" : "POST", path: `/api/${path}`, body, headers: who ? { Authorization: `Bearer ${JSON.stringify(who)}` } : {} });
  return { ask, admin, activity, website: async () => (await ask("site-line", undefined, null)).body.line, pass: (ms) => { clock += ms; }, reads: () => reads };
}

test("an admin puts a line up, changes it and takes it down; nobody else can, and each is written in the history", async () => {
  const w = world();
  const other = { ...w.admin(), email: "someone@example.com" };
  assert.equal((await w.ask("control/site-line", undefined, other)).status, 403);
  assert.equal((await w.ask("control/site-line", { words: "Hi" }, other)).status, 403);
  assert.equal((await w.ask("control/site-line/off", {}, other)).status, 403);
  assert.equal(await w.website(), null);

  assert.equal((await w.ask("control/site-line", { words: "  " })).status, 400);
  assert.equal((await w.ask("control/site-line", { words: "x".repeat(121) })).status, 400);
  const put = await w.ask("control/site-line", { words: " We’re at the\nmarket ", place: "pricing", tint: "sky" });
  assert.deepEqual([put.body.shows, put.body.line.words, put.body.line.by], [true, "We’re at the market", "admin@example.com"]);
  assert.deepEqual(await w.website(), { tint: "sky", en: { words: "We’re at the market", href: "/pricing", label: "See the price" }, fr: null }, "no French words, no line in French, and nothing about who wrote it");

  w.pass(1000);
  await w.ask("control/site-line", { words: "At the market", wordsFr: "Au marché", place: "pricing" });
  assert.deepEqual((await w.website()).fr, { words: "Au marché", href: "/fr/pricing/", label: "Voir le prix" });

  w.pass(1000);
  const down = await w.ask("control/site-line/off", {});
  assert.deepEqual([down.body.shows, down.body.line.words], [false, "At the market"], "the words stay for next time");
  assert.equal(await w.website(), null);
  await w.ask("control/site-line/off", {});
  assert.deepEqual((await w.activity.list()).map((e) => e.what).sort(), ["site-line-off", "site-line-on", "site-line-on"], "taking down nothing isn't written");
});

test("it comes down by itself when its last day is over in Toronto", async () => {
  const w = world();
  assert.equal(lineDay(Date.parse("2027-01-06T04:30:00Z")), "2027-01-05");
  for (const until of ["2027-01-04", "2027-02-31", "soon"]) assert.equal((await w.ask("control/site-line", { words: "Hi", until })).status, 400, until);
  await w.ask("control/site-line", { words: "Today only", until: "2027-01-05" });
  w.pass(13 * 3600_000); // 11 PM in Toronto
  assert.equal((await w.website()).en.words, "Today only");
  w.pass(2 * 3600_000);
  assert.equal(await w.website(), null);
  const { line, shows } = (await w.ask("control/site-line")).body;
  assert.match(lineState({ line, shows }).words, /Came down by itself after January 5/);
});

test("many visits read the record once, and a change shows at once", async () => {
  const w = world();
  await w.ask("control/site-line", { words: "One" });
  const before = w.reads();
  for (let i = 0; i < 50; i += 1) await w.website();
  assert.equal(w.reads() - before, 1);
  await w.ask("control/site-line", { words: "Two" });
  assert.equal((await w.website()).en.words, "Two");
});

test("it only ever leads to our own pages, which exist, and the public answer is held to a limit", async () => {
  const w = world();
  await w.ask("control/site-line", { words: "Hi", place: "https://elsewhere.example" });
  assert.deepEqual((await w.website()).en, { words: "Hi" });
  const pages = publicPages();
  for (const { id, en, fr } of PLACES) for (const link of [en, fr]) {
    if (!link) continue;
    const path = link[0].split("?")[0];
    assert.ok(path.startsWith("/") && !path.startsWith("//"), id);
    const file = [`/waitlist${path}.html`, `${path}index.html`].find((one) => pages[one]);
    assert.ok(file || existsSync(new URL(`..${path}index.html`, import.meta.url)) || path.endsWith("/help/"), `${path} is a page`);
  }
  assert.equal(NETWORK_ROUTES["GET /api/site-line"], "plans");
});
