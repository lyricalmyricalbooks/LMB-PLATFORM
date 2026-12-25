// Newsletters, the morning emails and changed orders in a live shop's record: admins only; newest newsletters first with
// any stopped part-way; the shop's alert switches (on unless switched off) with what is low now; orders of the last 90
// days shipped in parts or with items added; a plan without the website shows words only; read only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHANNEL_PLACES, accountsSummary, aiVisits, alertsSummary, appBlocksSummary, blogSummary, choicesSummary, createShopFeatures, filtersSummary, googleReadySummary, formsSummary, productFieldsSummary, productsRound2Summary, newslettersSummary, ordersSummary, shopFeaturesRoutes } from "./shopFeatures.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { eventLine } from "./timeline.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeRegistry } from "../setup/fakes.js";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";

const DAY = 86_400_000;
const NOW = Date.parse("2026-11-03T12:00:00Z");
const ago = (days) => new Date(NOW - days * DAY).toISOString();
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const PRESS = { uid: "uid-owner", email: "owner@example.com", email_verified: true };
const SHOP = "moth-press";

async function world() {
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, status: "live", plan: "both" });
  await registry.createShop("stock-only", { shopId: "stock-only", status: "live", plan: "stockroom" });
  await registry.createShop("new-press", { shopId: "new-press", status: "making", plan: "both" });
  const shopData = fakeShopData();
  await shopData.set(SHOP, "newsletterIssues/a", { subject: "Old news", status: "sent", createdAt: ago(40), finishedAt: ago(40), sent: 100, skipped: 2 });
  await shopData.set(SHOP, "newsletterIssues/b", { subject: "New books", status: "sent", createdAt: ago(10), finishedAt: ago(10), sent: 120 });
  await shopData.set(SHOP, "newsletterIssues/c", { subject: "Fair", status: "paused", createdAt: ago(1), sent: 30, failed: 25, lastError: "Too many failures." });
  await shopData.set(SHOP, "settings/notifications", { shopAlerts: { dailyOrderDigest: false } });
  await shopData.set(SHOP, "systemStatus/lowStockAlerts", { items: { b1: "low", b2: "out", b3: "low" } });
  await shopData.set(SHOP, "orders/o1", { createdAt: ago(5), paymentStatus: "paid", partiallyRefunded: true, partShipments: [{}, {}] });
  await shopData.set(SHOP, "orders/o2", { createdAt: ago(4), paymentStatus: "paid", shipsWith: "o1" });
  await shopData.set(SHOP, "orders/o3", { createdAt: ago(3), paymentStatus: "unpaid", shipsWith: "o1", addedByCustomer: true });
  await shopData.set(SHOP, "pages/p1", { kind: "post", title: "Spring titles", status: "published", publishedOn: "2026-10-30", commentsOn: true });
  await shopData.set(SHOP, "pages/p2", { kind: "post", title: "Open studio", status: "published", publishedOn: "2026-11-02" });
  await shopData.set(SHOP, "pages/p3", { kind: "post", title: "Winter fair", status: "published", publishedOn: "2026-12-15" });
  await shopData.set(SHOP, "pages/p4", { kind: "post", title: "Half written", status: "draft" });
  await shopData.set(SHOP, "pages/about", { title: "About", status: "published" });
  await shopData.set(SHOP, "comments/c1", { pageId: "p1", status: "pending", createdAt: ago(1) });
  await shopData.set(SHOP, "comments/c2", { pageId: "p1", status: "approved", createdAt: ago(3) });
  await shopData.set(SHOP, "settings/bookFields", { fields: [{ key: "burn", label: "Burn time", kind: "number", groups: ["home"], details: true }, { key: "made", label: "Made in Canada", kind: "yesno", badge: true }] });
  await shopData.set(SHOP, "books/b1", { title: "Fig candle", custom: { burn: "40", made: "yes" } });
  await shopData.set(SHOP, "books/b2", { title: "Tote", custom: { made: " " } });
  await shopData.set(SHOP, "orders/old", { createdAt: ago(200), paymentStatus: "paid", partShipments: [{}] });
  const desk = createShopFeatures({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), registry, shopData, now: () => new Date(NOW) });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: shopFeaturesRoutes(desk), log: () => {} });
  const ask = (claims, body) => api({ method: "POST", path: "/api/control/shop-features", body, headers: { Authorization: `Bearer ${JSON.stringify(claims)}` } });
  return { desk, ask, shopData };
}

test("only platform admins see a shop's newsletters and morning emails", async () => {
  const w = await world();
  assert.equal((await w.ask(PRESS, { shopId: SHOP })).status, 403);
  assert.equal((await w.ask(ADMIN, { shopId: "nope" })).status, 404);
  assert.equal((await w.ask(ADMIN, { shopId: SHOP })).status, 200);
});

test("newsletters newest first, the stopped one named; alerts on unless switched off; orders of the last 90 days", async () => {
  const { features } = await (await world()).desk.forShop(ADMIN, { shopId: SHOP });
  assert.deepEqual([features.newsletters.issues, features.newsletters.sentIssues, features.newsletters.people, features.newsletters.lastSentAt], [3, 2, 220, ago(10)]);
  assert.deepEqual(features.newsletters.latest.map((i) => i.id), ["c", "b", "a"]);
  assert.deepEqual(features.newsletters.paused.map((i) => [i.subject, i.lastError]), [["Fair", "Too many failures."]]);
  assert.deepEqual(features.alerts, { ordersDigest: false, lowStock: true, low: 2, out: 1 });
  assert.deepEqual(features.orders, { partShipped: 1, parts: 2, partRefunded: 1, itemsAdded: 2, paidAdded: 1, byCustomer: 1, byCustomerPaid: 0 });
});

test("the blog: posts showing, dated ahead and drafts, the newest showing one, and comments waiting or published", async () => {
  const { features } = await (await world()).desk.forShop(ADMIN, { shopId: SHOP });
  assert.deepEqual(features.blog, { posts: 4, live: 2, scheduled: 1, drafts: 1, takingComments: 1, latest: { title: "Open studio", day: "2026-11-02" }, waiting: 1, approved: 1, lastCommentAt: ago(1) });
  assert.equal(blogSummary([], [], new Date(NOW)), null);
});

test("a shop not live, a plan without the website, and nothing used yet", async () => {
  const w = await world();
  assert.equal((await w.desk.forShop(ADMIN, { shopId: "new-press" })).features, null);
  assert.match((await w.desk.forShop(ADMIN, { shopId: "stock-only" })).words, /no website/);
  assert.equal(newslettersSummary([]), null);
  assert.deepEqual(alertsSummary(null, null), { ordersDigest: true, lowStock: true, low: 0, out: 0 });
  assert.deepEqual(ordersSummary([]), { partShipped: 0, parts: 0, partRefunded: 0, itemsAdded: 0, paidAdded: 0, byCustomer: 0, byCustomerPaid: 0 });
});

test("a team member deleting their own account shows on the timeline", () => {
  assert.match(eventLine({ at: ago(1), source: "accounts", what: "member-deleted-account", email: "sam@example.com", role: "staff" }).words, /sam@example\.com \(staff\) deleted their own Colophon account/);
});

test("the shop drawer shows the section, and both web doors serve the route", () => {
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /"\/control\/shop-features"/);
  assert.match(app, /"What it uses"/);
  assert.match(app, /Own product details: none yet\./);
  assert.match(app, /App blocks: none\./);
  assert.match(app, /Blog: no posts yet\./);
  for (const door of ["../server/world.js", "../walkthrough/world.js"]) assert.match(readFileSync(new URL(door, import.meta.url), "utf8"), /shopFeaturesRoutes\(shopFeatures\)/, door);
});

test("the shop's own product details: each field, its kind, where it shows and how many products answer it", async () => {
  const { features } = await (await world()).desk.forShop(ADMIN, { shopId: SHOP });
  assert.deepEqual(features.productFields, {
    fields: [
      { label: "Burn time", kind: "number", details: true, badge: false, groups: 1, answered: 1 },
      { label: "Made in Canada", kind: "yes or no", details: false, badge: true, groups: 0, answered: 1 },
    ],
    products: 2,
  });
  assert.equal(productFieldsSummary(null, []), null);
  assert.equal(productFieldsSummary({ fields: [] }, []), null);
});

test("the website blocks the shop's apps offer, and how many live sections place each", async () => {
  const website = { appBlocks: [{ appId: "app_0123456789abcdef", appName: "Kind Words", name: "Reviews" }, { appId: "app_fedcba9876543210", appName: "Fit", name: "Size finder" }],
    design: { heroPage: { sections: [{ type: "AppBlockSection", settings: { appId: "app_0123456789abcdef" } }] }, productPage: { sections: [{ type: "AppBlockSection", settings: { appId: "app_0123456789abcdef" } }] } } };
  assert.deepEqual(appBlocksSummary(website), [{ name: "Reviews", appName: "Kind Words", placed: 2 }, { name: "Size finder", appName: "Fit", placed: 0 }]);
  assert.deepEqual(appBlocksSummary(null), []);
  const { features } = await (await world()).desk.forShop(ADMIN, { shopId: SHOP });
  assert.deepEqual(features.appBlocks, []);
});

test("the forms on the live website, their questions, and how many answers each has had", async () => {
  const form = (formName, title, items) => ({ type: "FormSection", settings: { formName, title, items } });
  const website = { design: { heroPage: { sections: [form("Custom order", "Ask", [{ label: "How many?" }, { label: "When", hidden: true }, { label: " " }])] },
    customPages: [{ sections: [form("", "Workshop sign-up", [{ label: "Which date?" }, { label: "I agree" }])] }] } };
  const messages = [{ form: "Custom order" }, { form: "Custom order" }, { form: "Old survey" }, { subject: "Hello" }];
  assert.deepEqual(formsSummary(website, messages), {
    forms: [{ name: "Custom order", questions: 1, answers: 2 }, { name: "Workshop sign-up", questions: 2, answers: 0 }],
    elsewhere: 1,
  });
  assert.deepEqual(formsSummary(null, []), { forms: [], elsewhere: 0 });
  const { features } = await (await world()).desk.forShop(ADMIN, { shopId: SHOP });
  assert.deepEqual(features.forms, { forms: [], elsewhere: 0 });
  assert.equal(features.passwordPages, 0);
  assert.deepEqual(features.comingSoon, { on: false, look: "poster", date: "", signup: false });
});

test("comingSoonSummary reads the wall's look, date and email box from the published design", async () => {
  const { comingSoonSummary } = await import("./shopFeatures.js");
  assert.deepEqual(comingSoonSummary({ design: { showUnderConstruction: true, underConstructionLook: "shop", underConstructionDate: " 12 January ", underConstructionSignup: true } }), { on: true, look: "shop", date: "12 January", signup: true });
  assert.deepEqual(comingSoonSummary(null), { on: false, look: "poster", date: "", signup: false });
});

test("sizes and colours: products with choices, not-made ones, own sale prices and weights, photos per colour, dots", () => {
  assert.equal(choicesSummary([{ title: "Plain", variants: [{ id: "a" }] }], {}), null);
  const tee = {
    title: "Moth Tee", options: [{ name: "Size", values: ["S", "M"] }, { name: "Colour", values: ["Black"] }],
    photos: [{ url: "x" }, { url: "y", choice: "Black" }], swatches: { Colour: { Black: { color: "#111111" } } },
    variants: [{ id: "a", salePrice: 20, weight: "200 g" }, { id: "b", notMade: true }],
  };
  const mug = { title: "Mug", options: [{ name: "Glaze", values: ["Oat", "Rust", "Sage"] }], variants: [{ id: "c" }, { id: "d" }, { id: "e", salePrice: "" }] };
  assert.deepEqual(choicesSummary([tee, mug, { title: "Book" }], { design: { pdpSwatchStyle: "dropdown" } }), {
    products: 2, combinations: 5, notMade: 1, ownSalePrice: 1, ownWeight: 1, photoPerColour: 1, ownDots: 1,
    biggest: { title: "Mug", combinations: 3 }, shownAs: "drop-down lists",
  });
  assert.equal(choicesSummary([mug], {}).shownAs, "buttons");
});

test("ready for Google: a photo, every photo described and search words (sizes and colours plan step 16)", async () => {
  const ready = { title: "Mug", status: "published", photos: [{ url: "a.jpg", altText: "A white mug from the side" }], metaDescription: "A white mug." };
  assert.deepEqual(googleReadySummary([
    ready,
    { ...ready, metaDescription: "", description: "<p>A mug.</p>" },
    { ...ready, photos: [{ url: "b.jpg", altText: "IMG_1234" }] },
    { ...ready, photos: [] },
    { ...ready, seoNoindex: true },
    { ...ready, status: "draft" },
    { ...ready, productType: "giftCard" },
  ]), { live: 4, ready: 1, noPhoto: 1, photosNotDescribed: 1, missingWords: 1, keptOff: 1 });
  assert.equal(googleReadySummary([{ title: "Draft", status: "draft" }]), null);
  const w = await world();
  const { totals, unread } = await w.desk.productsForGoogle(ADMIN);
  // Only the live shop with a website counts; its two sample products have no photos or words.
  assert.deepEqual([totals.shops, totals.live, totals.ready, totals.noPhoto, totals.missingWords, unread.length], [1, 2, 0, 2, 2, 0]);
  assert.equal(totals.aiAway, 0);
  await assert.rejects(w.desk.productsForGoogle(PRESS));
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /"\/control\/products-for-google"/);
});


test("the AI tools switch (Marketing › Search): welcome unless the shop asked them away, counted across shops", async () => {
  const w = await world();
  assert.equal((await w.desk.forShop(ADMIN, { shopId: SHOP })).features.aiCrawlers, true);
  await w.shopData.set(SHOP, "settings/website", { aiCrawlers: false });
  assert.equal((await w.desk.forShop(ADMIN, { shopId: SHOP })).features.aiCrawlers, false);
  assert.equal((await w.desk.productsForGoogle(ADMIN)).totals.aiAway, 1);
});

test("products, round two: kinds, collections, tags, launches, limits and table saves", async () => {
  const now = new Date(NOW);
  assert.equal(productsRound2Summary([], {}, [], now), null);
  const products = [
    { title: "Tee", standardKind: { id: "aa-1", auto: true }, tags: ["Summer", " summer "], maxPerOrder: 2 },
    { title: "Mug", standardKind: { id: "hg-2" }, relatedBookIds: ["x"], lowStockAt: 3, variants: [{ id: "v1" }] },
    { title: "Zine", comingSoon: true, launchAt: ago(-5), early: { round: "r1", minutes: 1440 }, variants: [{ id: "v1", maxPerOrder: 1 }] },
    { title: "Old", comingSoon: true, launchAt: ago(2) },
  ];
  const website = { collections: [
    { id: "a", name: "New in", productIds: ["x"] },
    { id: "b", name: "Sale", rules: { match: "all", conditions: [{ field: "onSale" }] } },
    { id: "c", name: "Empty", productIds: [], hidden: true },
  ] };
  const history = [{ type: "table_edit", createdAt: ago(3) }, { type: "table_edit", createdAt: ago(1) }, { type: "quick_edit", createdAt: ago(1) }];
  const launches = [{ launchedAt: ago(9), waited: 145, early: { openedAt: ago(10) } }, { launchedAt: ago(30), waited: 3 }, { bookId: "zine", plan: { who: "best" } }];
  const s = productsRound2Summary(products, website, history, now, launches);
  assert.deepEqual(
    { ...s, nextLaunch: s.nextLaunch?.title },
    { products: 4, withKind: 2, kindPicked: 1, collections: 3, selfFilling: 1, hiddenCollections: 1, emptyCollections: 1, tagged: 1, tags: 1, goesWellWithPicked: 1,
      launchesAhead: 1, nextLaunch: "Zine", launchesPassed: 1, earlyAhead: 1, launched: 2, launchedEarly: 1, mostWaited: 145, limited: 2, ownLowPoint: 1, tableSaves: 2, quickSaves: 1, lastTableSave: ago(1) },
  );

  const { shopData, desk } = await world();
  await shopData.set(SHOP, "audit-log/t1", { type: "table_edit", message: "Changed 3 products in the table.", createdAt: ago(1) });
  await shopData.set(SHOP, "audit-log/o1", { type: "theme_publish", message: "Published", createdAt: ago(1) });
  const answer = await desk.forShop(ADMIN, { shopId: SHOP });
  // Only the table's own History lines count, never the rest of History.
  assert.equal(answer.features.productsRound2.tableSaves, 1);
  assert.equal(answer.features.productsRound2.lastTableSave, ago(1));
});

test("product features across shops (products round two, step 18): admins only, counted per shop", async () => {
  const w = await world();
  await w.shopData.set(SHOP, "books/b3", { title: "Mug", standardKind: { id: "hg-2" }, comingSoon: true, launchAt: ago(-3) });
  await w.shopData.set(SHOP, "settings/website", { collections: [{ id: "a", name: "New in", productIds: ["b3"] }], checkoutQuestions: [{ id: "when", kind: "date", label: "When?" }], extras: { countries: true, languages: true, reports: true }, languages: { es: true }, countryPrices: { USD: { on: true, percent: 5 }, EUR: { on: false } } });
  await w.shopData.set(SHOP, "audit-log/t1", { type: "table_edit", message: "Changed 1 product in the table.", createdAt: ago(1) });
  await w.shopData.set(SHOP, "launches/b1", { title: "Print", launchedAt: ago(4), waited: 12, early: { openedAt: ago(5) } });
  await w.shopData.set(SHOP, "repeats/r1", { state: "active" });
  await w.shopData.set(SHOP, "stockists/buyer@example.com", { name: "Harbour Goods", status: "approved" });
  await w.shopData.set(SHOP, "bookingSettings/main", { loyalty: { on: true } });
  await w.shopData.set(SHOP, "settings/notifications", { birthday_treat: { enabled: true, value: 5 } });
  await w.shopData.set(SHOP, "tillTabs/pos-1", { state: "sold", email: "ada@example.com" });
  await w.shopData.set(SHOP, "ruleBook/main", { big: { on: false }, soldOut: { on: true } });
  await w.shopData.set(SHOP, "orders/o9", { disputeAnswer: { sentAt: ago(2) } });
  const { totals, unread } = await w.desk.productFeatures(ADMIN);
  assert.deepEqual({ ...totals, products: totals.products > 0 }, { shops: 1, products: true, withKind: 1, collections: 1, launches: 1, early: 1, limits: 0, table: 1, tags: 0, accounts: 0, repeats: 1, questions: 1, trade: 1, points: 1, countries: 1, languages: 1, reports: 1, birthday: 1, till: 1, rules: 1, banks: 1, filters: 0, filtersChanged: 0 });
  assert.equal(unread.length, 0);
  await assert.rejects(w.desk.productFeatures(PRESS));
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /"\/control\/product-features"/);
  assert.match(readFileSync(new URL("./index.html", import.meta.url), "utf8"), /id="product-features"/);
});

test("marketing tools across shops: admins only, by the shops' own settings, without anything about a customer", async () => {
  const w = await world();
  assert.deepEqual((await w.desk.marketingFeatures(ADMIN)).tools, { groups: [], reminders: [], welcome: [], links: [], linkpage: [] });
  await w.shopData.set(SHOP, "settings/notifications", { abandoned_cart: { enabled: true }, abandoned_cart_step3: { enabled: true }, welcome_offer: { enabled: true } });
  await w.shopData.set(SHOP, "newsletterIssues/g1", { subject: "A first look", to: "group", group: { name: "Best customers" }, status: "sent" });
  await w.shopData.set(SHOP, "campaignLinks/winter-market", { name: "Winter market poster", path: "/" });
  await w.shopData.set(SHOP, "settings/website", { linkPage: { on: true, cards: [] }, channelPlaces: { google: "2026-12-24T10:00:00Z", reddit: "2026-12-24T10:00:00Z" }, analytics: { redditPixelId: "t2_secretcode" } });
  const view = await w.desk.marketingFeatures(ADMIN);
  assert.deepEqual(view.channels.filter((c) => c.added.length || c.ads).map((c) => [c.name, c.added.length, c.ads]), [["Google", 1, 0], ["Reddit", 1, 1]]);
  assert.doesNotMatch(JSON.stringify(view), /secretcode/);
  assert.deepEqual((await w.desk.forShop(ADMIN, { shopId: SHOP })).features.channels, { added: ["Google", "Reddit"], ads: ["Reddit"] });
  assert.equal(view.shops, 1);
  assert.deepEqual(Object.values(view.tools).map((names) => names.length), [1, 1, 1, 1, 1]);
  assert.doesNotMatch(JSON.stringify(view), /Best customers|Winter market/);
  await assert.rejects(w.desk.marketingFeatures(PRESS));
  assert.match(readFileSync(new URL("./app.js", import.meta.url), "utf8"), /"\/control\/marketing-features"/);
  assert.match(readFileSync(new URL("./index.html", import.meta.url), "utf8"), /id="marketing-features"/);
});

test("the places to sell are the shop's own, in its order, each with its own ad code", () => {
  const shop = (path) => readFileSync(new URL(`../apps/shop/src/app/${path}`, import.meta.url), "utf8");
  assert.deepEqual(CHANNEL_PLACES.map(([id]) => id), [.../PLACE_IDS = \[([^\]]*)\]/.exec(shop("admin/channels/placeIds.ts"))[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]));
  for (const [id, name, field] of CHANNEL_PLACES) {
    assert.ok(shop("admin/channels/places.ts").includes(`name: "${name}"`), name);
    assert.ok(shop("lib/adPixels.ts").includes(`${id}: "${field}"`), field);
  }
});

test("visits from AI tools are counted from the shop's daily counters", () => {
  assert.equal(aiVisits([{ sources: { "chatgpt com": 2, google: 9 } }, { sources: { perplexity: 1 } }, {}]), 3);
  assert.equal(aiVisits([]), 0);
});

test("shop filters: on or off by the shop page's own rule, what the owner changed, and which shops use them", async () => {
  assert.deepEqual(filtersSummary(null), { on: false, changed: false, off: 0, renamed: 0, colours: 0 });
  assert.equal(filtersSummary({ design: { catalogLayoutStyle: "modern" } }).on, true);
  assert.equal(filtersSummary({ design: { showCatalogControls: true, storefront: { showCatalogControls: false } } }).on, false);
  const w = await world();
  await w.shopData.set(SHOP, "settings/website", {
    design: { showCatalogControls: true },
    shopFilters: { order: ["size"], shown: { price: false }, names: { "d-fabric": "Material" }, colours: { oat: "beige" } },
  });
  const { body } = await w.ask(ADMIN, { shopId: SHOP });
  assert.deepEqual(body.features.filters, { on: true, changed: true, off: 1, renamed: 1, colours: 1 });
  const all = await w.desk.productFeatures(ADMIN);
  assert.deepEqual([all.totals.filters, all.totals.filtersChanged, all.filterShops.length], [1, 1, 1]);
});

test("customer accounts: open or closed, how many, what is switched off, and the codes that went", async () => {
  assert.deepEqual(accountsSummary(null, [], []), { open: true, people: 0, off: [], codesSent: 0, codesFailed: 0 });
  assert.equal(accountsSummary({ design: { customerAccounts: true, storefront: { customerAccounts: false } } }, [], []).open, false);
  const w = await world();
  await w.shopData.set(SHOP, "settings/website", { accountChoices: { askCancel: false, savedProducts: true } });
  await w.shopData.set(SHOP, "customers/u1", { uid: "u1", email: "maya@example.com" });
  await w.shopData.set(SHOP, "emailLog/1", { kind: "signInCode", status: "sent", at: ago(2) });
  await w.shopData.set(SHOP, "emailLog/2", { kind: "signInCode", status: "failed", at: ago(1) });
  await w.shopData.set(SHOP, "emailLog/3", { kind: "signInCode", status: "sent", at: ago(45) });
  await w.shopData.set(SHOP, "emailLog/4", { kind: "newsletter", status: "sent", at: ago(1) });
  const { body } = await w.ask(ADMIN, { shopId: SHOP });
  assert.deepEqual(body.features.accounts, { open: true, people: 1, off: ["ask to cancel"], codesSent: 1, codesFailed: 1 });
  assert.doesNotMatch(JSON.stringify(body.features.accounts), /example\.com/);
  assert.equal((await w.desk.productFeatures(ADMIN)).totals.accounts, 1);
});
