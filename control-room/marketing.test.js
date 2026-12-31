// Marketing (marketing.js, marketingWords.js, campaignPage.js): a campaign's link, what it brought and what it cost, the
// limit's one email, a shop's story only with its owner's yes, and the people to reach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createMarketing, goPath, marketingPublicRoutes, marketingRoutes } from "./marketing.js";
import { DEFAULT_LINE, bestOf, costOfShop, linkName, pricePostOf, pricePosts, priceText, settled, spentCents, withDays } from "./marketingWords.js";
import { createGrowth } from "./growth.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeLetters } from "./lettersFakes.js";
import { fakeSiteVisits } from "./liveFakes.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";
import { TEMPLATES } from "../services/email/templates.js";

const START = Date.parse("2027-01-05T13:00:00Z");
const DAY = 86_400_000;
const PHONE = { "user-agent": "Mozilla/5.0 (iPhone) Safari" };

async function world() {
  let clock = START;
  const now = () => new Date(clock);
  const registry = fakeRegistry();
  for (const [shopId, more] of [
    ["northline", { sales: { at: "x", earlier: 40, days: {} }, sitePictures: { id: "20261201000000" } }], ["harbor", { sales: { at: "x", earlier: 3, days: {} } }],
    ["quiet", {}], ["tester", { testShop: true, sales: { at: "x", earlier: 90, days: {} } }],
  ]) {
    await registry.createShop(shopId, { shopId, projectId: shopId, pressName: shopId[0].toUpperCase() + shopId.slice(1), ownerEmail: `${shopId}@example.com`, plan: "both", status: "live", createdAt: "2027-01-02T00:00:00Z", ...more });
    await registry.saveProfile(shopId, { siteUrl: `https://${shopId}.example` });
  }
  const signups = [
    { shopId: "northline", ownerEmail: "northline@example.com", ownerName: "Maya Chen", go: "potters", createdAt: "2027-01-02T00:00:00Z" },
    { shopId: "harbor", ownerEmail: "harbor@example.com", ownerName: "Sam", createdAt: "2027-01-02T00:00:00Z" },
  ];
  const waitlist = { list: async () => [{ email: "new@example.com", source: "join:starter:juniper-catalogue:go:potters", createdAt: "2027-01-03T00:00:00Z" }] };
  const sent = [];
  const email = { sendPlatform: async (message) => { sent.push({ ...message, parts: TEMPLATES[message.kind](message.data, { settings: platformSettings({}) }) }); } };
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" });
  const visits = fakeSiteVisits();
  const auditLog = fakeAuditLog();
  const funnel = { acrossShops: async () => ({ stopped: [{ shopId: "northline", stage: "signedUp" }, { shopId: "harbor", stage: "firstOrder" }] }) };
  const growth = createGrowth({ admins, registry, funnel, visits, signups: { list: async () => signups }, waitlist, settings: { currency: "CAD" }, now });
  const stores = { campaigns: fakeLetters(), stories: fakeLetters(), reach: fakeLetters() };
  const marketing = createMarketing({ admins, ...stores, growth, registry, visits, signups: { list: async () => signups }, state: fakePlatformState(), auditLog, activity: fakeActivity(), email, settings: { platformUrl: "https://platform.example", trialDays: 14 }, now, log: () => {} });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: marketingRoutes(marketing), publicRoutes: marketingPublicRoutes(marketing), log: () => {} });
  const claims = () => ({ uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(clock / 1000) });
  const ask = (path, body, who = claims()) => api({ method: body === undefined ? "GET" : "POST", path: `/api/control/${path}`, body, headers: { Authorization: `Bearer ${JSON.stringify(who)}` } });
  return { ...stores, registry, sent, visits, marketing, ask, claims, auditLog, pass: (days) => { clock += days * DAY; }, read: async () => (await ask("marketing")).body };
}
const go = (w, name, headers = PHONE, look) => w.marketing.open({ name, look }, headers);

test("a campaign gets its own link and page, which counts people and nobody else", async () => {
  const w = await world();
  assert.equal((await w.ask("campaigns/save", { title: "Potters, on Instagram", place: "instagram", audience: "makers" }, { ...w.claims(), email: "someone@example.com" })).status, 403);
  assert.equal((await w.ask("campaigns/save", { title: " " })).status, 400);
  const made = await w.ask("campaigns/save", { title: "Potters", place: "instagram", audience: "makers" });
  assert.equal(made.body.id, "potters");
  assert.equal((await w.ask("campaigns/save", { title: "Potters!" })).body.id, "potters-2", "a link is never taken twice");

  const page = await go(w, "Potters");
  assert.equal(page.status, 200);
  assert.match(page.html, /A shop for what you make, open today/);
  assert.match(page.html, /go=potters/, "the name travels on to sign-up");
  await go(w, "potters", { "user-agent": "facebookexternalhit/1.1" });
  await go(w, "potters", {});
  await go(w, "potters", PHONE, "1"); // the owner's own look
  assert.equal((await go(w, "nothing-here")).status, 302);

  const { campaigns, growth } = await w.read();
  const potters = campaigns.find((c) => c.id === "potters");
  assert.deepEqual([potters.pressed, potters.asked, potters.shops, potters.opened, potters.waiting], [1, 2, 1, 0, ["northline"]]);
  assert.equal(potters.link, "https://platform.example/go/potters");
  assert.equal(growth.found.find((row) => row.id === "campaign").visits, 1);
  assert.equal(w.visits.days.size, 1);
  assert.doesNotMatch(JSON.stringify([...w.visits.days.values(), ...w.campaigns.rows.values()]), /iPhone|new@example/, "nothing about a visitor is kept");
});

test("a campaign can open the pricing page: counted once, and its name travels on", async () => {
  const w = await world();
  assert.equal((await w.ask("campaigns/save", { title: "Price post, a month’s bill", link: "price-month", opens: "pricing", place: "instagram" })).body.id, "price-month");
  const page = await go(w, "price-month");
  assert.deepEqual([page.status, page.headers.Location], [302, "/pricing?go=price-month"]);
  assert.equal((await go(w, "price-month", PHONE, "1")).headers.Location, "/pricing", "the owner's own look isn't counted under it");
  const { campaigns } = await w.read();
  assert.deepEqual([campaigns[0].pressed, campaigns[0].opens], [1, "pricing"]);
  assert.equal(w.visits.days.size, 0, "the pricing page counts the visit");
  await w.ask("campaigns/save", { id: "price-month", opens: "website" });
  assert.equal((await go(w, "price-month")).status, 200);
});

test("the price posts follow the fee and the pricing page's own sums", () => {
  const [month, sales, visits, card] = pricePosts(500);
  assert.deepEqual([month.num, sales.num, visits.bars.map(([, amount]) => amount)], ["$7.28", "$0", ["$0.95", "$0.95"]]);
  assert.match(card.aloud, /five dollars a month/);
  const dearer = pricePosts(650, "USD");
  assert.match(dearer[0].under, /^\$6\.50 for the Shop plan/);
  assert.match(dearer[3].aloud, /It’s \$6\.50 a month/);
  assert.equal(priceText(month, month.say), "A shop with 2,000 visits a month costs $7.28. $5 for the Shop plan, the rest at the price we pay.");
  assert.equal(priceText(card, card.say), "$5 a month, plus what your shop uses, at the price we pay. Work out yours on our pricing page.");
  assert.deepEqual(["price-month", "price-card-2", "price-monthly", "potters"].map((id) => pricePostOf({ id })), ["price-month", "price-card", null, null]);
});

test("words on a campaign's page can't carry code", async () => {
  const w = await world();
  await w.ask("campaigns/save", { title: "X", headline: "<script>alert(1)</script>", line: "\"><img src=x>" });
  const { html } = await go(w, "x");
  assert.doesNotMatch(html, /<script>alert|<img src=x>/);
});

test("spend is counted by hand or each day, and its limit is emailed once", async () => {
  const w = await world();
  await w.ask("campaigns/save", { title: "Potters", place: "instagram", limitCents: 3000 });
  assert.equal((await w.ask("campaigns/spend", { id: "potters", cents: -5 })).status, 400);
  assert.equal((await w.ask("campaigns/spend", { id: "potters", cents: 1000, on: "2027-01-05" })).body.spentCents, 1000);
  assert.equal((await w.ask("campaigns/spend", { id: "potters", perDayCents: 500 })).body.spentCents, 1500, "today's is in it");
  await w.marketing.checkLimits();
  assert.equal(w.sent.length, 0);
  w.pass(3);
  assert.equal((await w.read()).campaigns[0].spentCents, 3000);
  await w.marketing.checkLimits();
  await w.marketing.checkLimits();
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].to, "admin@example.com");
  // Raised, it can be told once more; stopped, nothing more goes out and the amount stays.
  await w.ask("campaigns/save", { id: "potters", limitCents: 3500 });
  w.pass(1);
  await w.marketing.checkLimits();
  assert.equal(w.sent.length, 2);
  await w.ask("campaigns/state", { id: "potters", state: "stopped" });
  w.pass(30);
  const stopped = (await w.read()).campaigns[0];
  assert.deepEqual([stopped.spentCents, stopped.running, stopped.perDayCents], [3500, false, 0]);
  assert.equal((await go(w, "potters")).status, 200, "a flyer's link keeps opening");
  assert.equal((await w.ask("campaigns/remove", { id: "potters" })).status, 409, "its numbers stay");
});

test("the arithmetic: daily spend settles once, the best campaign, and when a shop has paid its cost back", () => {
  const run = { state: "running", spent: [], perDayCents: 500, perDaySince: "2027-01-01", until: "2027-01-03" };
  assert.equal(spentCents(run, START), 1500, "it stops with the last day");
  const kept = settled({ ...run, until: null }, START, "a");
  assert.equal(spentCents(kept, START), 2500);
  assert.equal(spentCents(kept, START + DAY), 3000);
  assert.equal(bestOf([{ id: "a", shops: 1, spentCents: 900 }, { id: "b", shops: 2, spentCents: 1000 }, { id: "c", shops: 0, asked: 9 }]).id, "b");
  assert.equal(bestOf([{ shops: 0, asked: 0 }]), null);
  assert.deepEqual(costOfShop({ spent: 9000, shops: 2, keptCents: 450 }), { each: 4500, months: 10 });
  assert.equal(costOfShop({ spent: 0, shops: 2, keptCents: 450 }), null);
  assert.equal(linkName("L’été, à Montréal!"), "lete-a-montreal");
});

test("a shop is shown only after its owner's yes, and comes down the moment they take it back", async () => {
  const w = await world();
  assert.deepEqual((await w.read()).worthAsking.map((s) => [s.shopId, s.owner]), [["northline", "Maya"], ["harbor", "Sam"]], "the ones with orders, never a test shop");
  assert.equal((await w.ask("stories/ask", { shopId: "northline" })).status, 200);
  assert.equal((await w.ask("stories/ask", { shopId: "northline" })).status, 409, "not twice in a month");
  assert.equal(w.sent[0].kind, "story-ask");
  const query = Object.fromEntries(new URL(w.sent[0].data.link).searchParams);
  assert.equal((await w.ask("stories/site", { shopId: "northline", on: true })).status, 409);

  assert.match((await w.marketing.storyPage({ ...query, k: "0".repeat(32) })).html, /run out/);
  assert.match((await w.marketing.answerStory({ ...query, k: "0".repeat(32) }, new URLSearchParams("answer=yes&words=Hi"))).html, /run out/);
  assert.match((await w.marketing.answerStory(query, new URLSearchParams("answer=yes&words="))).html, /Write a few words first/);
  assert.match((await w.marketing.answerStory(query, new URLSearchParams({ answer: "yes", words: "“We sold <b>forty</b> bowls.”", person: "Maya" }))).html, /We sold &lt;b&gt;forty/);
  assert.deepEqual(await w.marketing.onWebsite(), { stories: [] }, "the website waits for the control room");
  await w.ask("stories/site", { shopId: "northline", on: true });
  assert.deepEqual((await w.marketing.onWebsite()).stories.map(({ name, words, person, url }) => ({ name, words, person, url })), [{ name: "Northline", words: "We sold <b>forty</b> bowls.", person: "Maya", url: "https://northline.example" }]);
  assert.doesNotMatch(JSON.stringify(await w.marketing.onWebsite()), /@example\.com|"key"/);

  await w.registry.updateShop("northline", { status: "paused" });
  assert.deepEqual(await w.marketing.onWebsite(), { stories: [] }, "a shop that isn't open isn't shown");
  await w.registry.updateShop("northline", { status: "live" });
  await w.marketing.answerStory(query, new URLSearchParams("answer=no"));
  assert.deepEqual(await w.marketing.onWebsite(), { stories: [] });
  assert.equal((await w.registry.getShop("northline")).pressName, "Northline");
});

test("people to reach: kept, moved along, and due on their day", async () => {
  const w = await world();
  assert.equal((await w.ask("reach/save", { name: "" })).status, 400);
  const { person } = (await w.ask("reach/save", { name: "Kiln Talk", kind: "podcast", remindOn: "2027-01-07" })).body;
  assert.equal(person.step, "write");
  assert.deepEqual(await w.marketing.due(), []);
  w.pass(2);
  assert.deepEqual((await w.marketing.due()).map((p) => p.name), ["Kiln Talk"]);
  await w.ask("reach/save", { id: person.id, step: "yes", remindOn: "" });
  assert.deepEqual(await w.marketing.due(), []);
  assert.equal((await w.read()).people[0].kind, "podcast");
  await w.ask("reach/remove", { id: person.id });
  assert.deepEqual((await w.read()).people, []);
});

test("/go/<name> comes in as one route, for a link preview too", () => {
  assert.deepEqual(goPath({ method: "HEAD", path: "/go/potters?look=1" }, "/go/potters/"), { method: "GET", path: "/go", query: { name: "potters", look: "1" } });
});

test("a longer free trial: said on the campaign's page, given while it runs, and never promised after", async () => {
  const w = await world();
  await w.ask("campaigns/save", { title: "Potters", audience: "makers", trialDays: 60 });
  assert.equal(await w.marketing.trialOf("potters"), 60);
  assert.equal(await w.marketing.trialOf("nothing-here"), 0);
  assert.equal(await w.marketing.trialOf("../x"), 0);
  assert.match((await go(w, "potters")).html, /Free for 60 days, no card needed\./);
  assert.doesNotMatch((await go(w, "potters")).html, /Free for 14 days/);

  await w.ask("campaigns/save", { id: "potters", line: "Pick a website and open." });
  assert.equal(await w.marketing.trialOf("potters"), 60, "changing its words keeps it");
  assert.match((await go(w, "potters")).html, /go-free">Free for 60 days\. No card needed\./, "said under the button when the line doesn't");
  await w.ask("campaigns/save", { id: "potters", line: "Free for 60 days.", trialDays: 45 });
  assert.equal(await w.marketing.trialOf("potters"), 60, "only the choices offered");

  await w.ask("campaigns/state", { id: "potters", state: "stopped" });
  assert.equal(await w.marketing.trialOf("potters"), 0);
  assert.doesNotMatch((await go(w, "potters")).html, /60 days/, "a flyer still out there promises the usual days");
  await w.ask("campaigns/save", { title: "Fair", audience: "makers", trialDays: 30, until: "2027-01-06" });
  w.pass(3);
  assert.equal(await w.marketing.trialOf("fair"), 0);
  // Given more days to run: from now on, not for the days it was over.
  const over = new Date(START + 3 * DAY).toISOString();
  w.pass(1);
  await w.ask("campaigns/save", { id: "fair", until: "2027-01-20" });
  assert.equal(await w.marketing.trialOf("fair"), 30);
  assert.equal(await w.marketing.trialOf("fair", over), 0);
  assert.equal(await w.marketing.trialOf("fair", new Date(START + DAY).toISOString()), 30);
  // Stopped, then started again after its last day: it runs with no last day.
  await w.ask("campaigns/state", { id: "fair", state: "stopped" });
  w.pass(30);
  await w.ask("campaigns/state", { id: "fair", state: "running" });
  assert.equal(await w.marketing.trialOf("fair"), 30);
  // Said in other words, or in the big words: still the days somebody coming now gets, and said once.
  await w.ask("campaigns/save", { title: "Print", headline: "60 days free for printers", line: "Your first 60 days are free. Open in 2 days.", trialDays: 60 });
  assert.doesNotMatch((await go(w, "print")).html, /go-free">/);
  const monday = new Date(w.claims().auth_time * 1000).toISOString();
  w.pass(1);
  await w.ask("campaigns/state", { id: "print", state: "stopped" });
  assert.match((await go(w, "print")).html, /14 days free for printers[\s\S]*Your first 14 days are free\. Open in 2 days\./);
  assert.equal(await w.marketing.trialOf("print"), 0);
  assert.equal(await w.marketing.trialOf("print", monday), 60, "somebody who came while it ran");
  assert.equal(await w.marketing.trialOf("print", new Date(START).toISOString()), 0, "nobody from before it was made");
  assert.equal(await w.marketing.trialOf("print", "soon"), 0);
  assert.equal((await w.read()).campaigns.find((c) => c.id === "print").trialLog, undefined);
  assert.equal(withDays(DEFAULT_LINE, 30), "Pick a website, add what you sell and open. Free for 30 days, no card needed.");
  assert.equal(withDays("No days here", 30), "No days here");
});

test("a campaign started again, or given a later last day, isn't charged for the days it was over", async () => {
  for (const again of [(w) => w.ask("campaigns/state", { id: "potters", state: "running" }), (w) => w.ask("campaigns/save", { id: "potters", until: "2027-02-10" })]) {
    const w = await world();
    await w.ask("campaigns/save", { title: "Potters", place: "instagram", audience: "makers", until: "2027-01-07" });
    await w.ask("campaigns/spend", { id: "potters", perDayCents: 500 });
    w.pass(20);
    assert.equal((await w.read()).campaigns[0].spentCents, 1500, "the 5th, 6th and 7th");
    assert.equal((await again(w)).status, 200);
    assert.equal((await w.read()).campaigns[0].spentCents, 2000, "and today");
    w.pass(1);
    assert.equal((await w.read()).campaigns[0].spentCents, 2500);
  }
});

test("a story whose email didn't go wasn't asked, and a closed shop is never asked or shown", async () => {
  const w = await world();
  const sent = w.sent.push;
  w.sent.push = () => { throw new Error("the mailbox is away"); };
  assert.notEqual((await w.ask("stories/ask", { shopId: "northline" })).status, 200);
  w.sent.push = sent;
  assert.equal((await w.ask("stories/ask", { shopId: "northline" })).status, 200, "asked again straight away");
  assert.equal(w.sent.length, 1);

  await w.stories.update("northline", (story) => ({ ...story, state: "yes", onSite: true, words: "Lovely." }));
  assert.equal((await w.marketing.onWebsite()).stories.length, 1);
  for (const closed of [{ billing: { access: "closed" } }, { billing: null, closure: { at: "2027-01-05" } }]) {
    await w.registry.updateShop("northline", closed);
    await w.registry.updateShop("harbor", closed);
    assert.deepEqual(await w.marketing.onWebsite(), { stories: [] });
    assert.deepEqual((await w.read()).worthAsking, []);
    assert.equal((await w.ask("stories/ask", { shopId: "harbor" })).status, 404);
  }
});

test("a campaign's last day lasts until midnight in Toronto", async () => {
  const { isRunning, trialAt, dayOf } = await import("./marketingWords.js");
  const campaign = { state: "running", until: "2026-12-31", trialLog: [{ at: "2026-12-01T00:00:00.000Z", days: 60, until: "2026-12-31" }] };
  const [evening, midnight] = [Date.parse("2027-01-01T04:30:00Z"), Date.parse("2027-01-01T05:01:00Z")]; // 11:30 PM, then 12:01 AM
  assert.equal(dayOf(evening), "2026-12-31");
  assert.deepEqual([isRunning(campaign, evening), trialAt(campaign, evening)], [true, 60]);
  assert.deepEqual([isRunning(campaign, midnight), trialAt(campaign, midnight)], [false, 0]);
});
