// Growth (growth.js, ui/growthUi.js) and the visit counter behind it (signup/visits.js, waitlist/cameBy.js).
import test from "node:test";
import assert from "node:assert/strict";
import { createGrowth } from "./growth.js";
import { fakeSiteVisits } from "./liveFakes.js";
import { growthLine, keptCents, paceWords, stopsOf } from "./ui/growthUi.js";
import { createVisits } from "../signup/visits.js";
import { cameBy } from "../waitlist/cameBy.js";
import { countVisit, wayIn } from "../waitlist/visit.js";
import { adminClaims } from "../walkthrough/world.js";
import { liveSettings, platformSettings } from "../services/settings.js";

const NOW = Date.parse("2026-12-24T20:00:00.000Z");
const claims = adminClaims({ ms: () => NOW });
const visitor = (by, reader = "Mozilla/5.0 (iPhone)") => ({ body: { by }, headers: { "user-agent": reader, "x-forwarded-for": "203.0.113.9" } });

test("a visit adds one to the day under how they came; readers that aren't people and made-up kinds aren't counted", async () => {
  const store = fakeSiteVisits();
  const visits = createVisits({ store, now: () => new Date(NOW) });
  for (const one of [visitor("google"), visitor("google"), visitor("typed"), visitor("google", "Googlebot/2.1"), visitor("nonsense"), visitor("google", ""), {}]) assert.deepEqual(await visits.count(one), {});
  assert.deepEqual([...store.days.values()], [{ day: "2026-12-24", visits: 3, from: { google: 2, typed: 1 } }]);
  const broken = createVisits({ store: { add: async () => { throw new Error("away"); } }, log: () => {} });
  assert.deepEqual(await broken.count(visitor("google")), {}, "a counter that fails never shows a visitor an error");
});

test("where a visit came from", () => {
  const from = (referrer, search = "") => cameBy({ referrer, search, host: "colophon.example" });
  assert.equal(from("https://www.google.ca/"), "google");
  assert.equal(from("https://gemini.google.com/app"), "assistant");
  assert.equal(from("https://l.instagram.com/?u=x"), "instagram");
  assert.equal(from("https://duckduckgo.com/"), "search");
  assert.equal(from("https://a-blog.example/post"), "link");
  assert.equal(from(""), "typed");
  assert.equal(from("", "?utm_source=tiktok"), "tiktok");
  assert.equal(from("https://www.google.com/", "?from=moth"), "invite");
  assert.equal(from("https://colophon.example/pricing"), null, "already here");
  assert.equal(from("https://notgoogle.com.evil.example/"), "link");
});

test("one visit is counted once, never for someone who asks not to be tracked, and the way in travels on our own links only", () => {
  const page = (search, nav = {}) => {
    const sent = [];
    let click;
    const location = new URL(`https://colophon.example/${search}`);
    const way = countVisit({ location, document: { referrer: "https://www.google.com/", addEventListener: (_, fn) => { click = fn; } }, navigator: { sendBeacon: (to) => sent.push(to), ...nav } });
    const follow = (href) => { const u = new URL(href); const link = { href, origin: u.origin, pathname: u.pathname }; click({ target: { closest: () => link } }); return link.href; };
    return { way, sent, follow };
  };
  const first = page("");
  assert.deepEqual([first.way, first.sent], ["google", ["/api/visit"]]);
  assert.equal(first.follow("https://colophon.example/join/"), "https://colophon.example/join/?by=google");
  assert.equal(first.follow("https://elsewhere.example/a"), "https://elsewhere.example/a");
  assert.deepEqual(page("?by=google").sent, [], "the next page doesn't count it again");
  assert.deepEqual(page("", { doNotTrack: "1" }).sent, []);
  assert.deepEqual(page("", { globalPrivacyControl: true }).sent, []);
  assert.equal(wayIn({ location: new URL("https://colophon.example/?by=nonsense"), referrer: "" }).by, null);
});

const growthOf = (over = {}) => createGrowth({
  admins: [claims.email], registry: { listShops: async () => [{ shopId: "a", createdAt: "2026-12-01T00:00:00.000Z" }, { shopId: "t", testShop: true, createdAt: "2026-12-01T00:00:00.000Z" }, { shopId: "x", status: "deleted", createdAt: "2026-12-01T00:00:00.000Z" }] },
  funnel: { acrossShops: async () => ({ stages: [{ id: "signedUp", count: 2 }, { id: "open", count: 1 }, { id: "firstOrder", count: 1 }] }) },
  visits: { list: async () => [{ day: "2026-12-20", visits: 5, from: { google: 4, typed: 1 } }, { day: "2026-12-02", visits: 2, from: { google: 2 } }] },
  signups: { list: async () => [{ ownerEmail: "ann@example.com", createdAt: "2026-12-10T00:00:00.000Z", cameBy: "google", shopId: "a" }, { ownerEmail: claims.email, createdAt: "2026-12-10T00:00:00.000Z" }] },
  presses: { list: async () => [{ ownerEmail: "Ann@example.com", createdAt: "2026-12-09T00:00:00.000Z" }, { ownerEmail: "old@example.com", createdAt: "2026-01-09T00:00:00.000Z" }] },
  waitlist: { list: async () => [{ email: "bo@example.com", createdAt: "2026-12-11T00:00:00.000Z", from: "moth" }] },
  live: async () => liveSettings(platformSettings({})), now: () => new Date(NOW), ...over,
});

test("each person counts once, never the owner or someone from long ago; a part that can't be read is said, not zero", async () => {
  const growth = await growthOf().read(claims);
  assert.deepEqual(growth.steps.map((s) => s.count), [7, 2, 2, 1, 1]);
  assert.deepEqual(growth.found.map((f) => [f.id, f.visits, f.people]), [["google", 6, 1], ["invite", 0, 1], ["typed", 1, 0]]);
  assert.equal(growth.countedSince, "2026-12-02");
  assert.equal(growth.joined.length, 1);
  assert.ok(!JSON.stringify(growth).includes("@"));
  const partly = await growthOf({ funnel: { acrossShops: async () => { throw new Error("away"); } } }).read(claims);
  assert.equal(partly.steps[4].count, null);
  assert.deepEqual(partly.unread, ["how far shops got"]);
  await assert.rejects(growthOf().read({ ...claims, email: "someone@example.com" }));
});

test("the words and the sums", () => {
  const steps = [["saw", 1000], ["asked", 40], ["made", 30], ["open", 12], ["sold", 10]].map(([id, count]) => ({ id, count }));
  assert.deepEqual(stopsOf(steps).map((s) => s.words), ["960 looked and left", "10 stopped here", "Most stop here", "2 stopped here", ""]);
  const joined = Array.from({ length: 10 }, () => new Date(NOW - 5 * 86_400_000).toISOString());
  assert.equal(growthLine({ steps, joined, days: 90 }, NOW), "10 shops joined in the last 90 days. Most people stop before they open.");
  assert.match(paceWords({ joined, goal: 50, days: 90 }, NOW), /^At this pace you get there in \w+ 2027\.$/);
  assert.equal(paceWords({ joined: joined.slice(0, 1), goal: 50, days: 90 }, NOW), "49 to go.");
  assert.equal(paceWords({ joined: Array(50).fill(joined[0]), goal: 50, days: 90 }, NOW), "You passed 50.");
  assert.equal(keptCents(50, 500), 22775);
  assert.equal(keptCents(0, 500), 0);
});
