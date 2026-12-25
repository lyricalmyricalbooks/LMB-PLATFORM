// The real Amazon sign-in, driver and stores against a pretend Amazon (fakes.js), through the same doors the server mounts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { firestoreClient } from "../../clients/firestore.js";
import { fakeFirestore } from "../../clients/fake-firestore.js";
import { token } from "../../clients/fake-fetch.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";
import { hostedSocial } from "../social/hosted.js";
import { readSocialConfig } from "../social/config.js";
import { amazonSku, createAmazon, moneyOf, pageIn } from "./amazon.js";
import { MarketError } from "./errors.js";
import { hostedMarketplaces } from "./hosted.js";
import { fakeAmazon } from "./fakes.js";

const SHOP = "moth-press";
const KEY = "shop-service-key-moth-press-0123456789abcdef";
const START = Date.parse("2026-12-24T15:00:00Z");
const SINCE = "2026-12-24T14:00:00.000Z";
const HOUR = 60 * 60_000;
const ENV = {
  SOCIAL_ENABLED: "true", AMAZON_CLIENT_ID: "am-id", AMAZON_CLIENT_SECRET: "am-secret", AMAZON_APP_ID: "amzn1.sp.solution.00000000-made-up", AMAZON_APP_DRAFT: "true",
  SOCIAL_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64"), PLATFORM_URL: "https://platform.example", MARKETPLACE_PLACES: "amazon",
};
const SMALL = { variantId: "s", name: "Small", price: 28, quantity: 4, page: "B0MOTHMUGS" };
const LARGE = { variantId: "l", name: "Large", price: 34, quantity: 2, page: "B0MOTHMUGL" };
const [S, L] = [SMALL, LARGE].map((l) => amazonSku(SHOP, "mug", l.variantId, l.page));

async function setup({ connected = true, country = "CA" } = {}) {
  let clock = START;
  const now = () => clock;
  const amazon = fakeAmazon();
  const platform = firestoreClient({ fetch: fakeFirestore().fetch, token, projectId: "lmb-platform-prod" });
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  await registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, pressName: "Moth Press", country, status: "live", serviceKeyHash: hashServiceKey(KEY) });
  const shared = { env: ENV, platform, registry, auditLog, now, log: () => {} };
  let markets = null;
  const social = hostedSocial({ ...shared, fetch: amazon.fetch, beforeDisconnect: (shopId, place) => markets.service.beforeDisconnect(shopId, place) });
  markets = hostedMarketplaces({ ...shared, social: social.service });
  const headers = { "x-shop-id": SHOP, authorization: `Bearer ${KEY}` };
  const socialCall = (op, args = {}) => social.handle({ method: "POST", path: "/shop", headers, body: { op, args } });
  const call = (op, args = {}) => markets.handle({ method: "POST", path: "/shop", headers, body: { op, args: { place: "amazon", country: "CA", ...args } } });
  const connect = async (more = {}) => {
    const url = new URL((await socialCall("social.connectLink", { network: "amazon", returnUrl: "https://moth-press.web.app/admin" })).body.url);
    const back = await social.handle({ method: "GET", path: "/amazon/oauth", query: { state: url.searchParams.get("state"), selling_partner_id: "SELLER12345", spapi_oauth_code: "am-code", ...more } });
    return { url, back };
  };
  if (connected) await connect();
  const list = (more = {}) => call("market.list", { productId: "mug", title: "Speckled mug", condition: "new", lines: [SMALL, LARGE], ...more });
  const sent = (method, path) => amazon.world.requests.filter((r) => r.method === method && r.path.includes(path));
  return { ...amazon, call, socialCall, connect, list, sent, registry, tick: (ms) => { clock += ms; } };
}
const money = (amount) => ({ amount: String(amount), currencyCode: "CAD" });
const order = (more = {}) => ({
  orderId: "701-1234567-1234567", createdTime: "2026-12-24T14:20:00Z", lastUpdatedTime: "2026-12-24T14:30:00Z", salesChannel: { marketplaceId: "A2EUQ1WTGCTBG2" },
  recipient: { deliveryAddress: { name: "Jo Finch", addressLine1: "12 Harbour Rd", addressLine2: "Unit 3", city: "Halifax", stateOrRegion: "NS", postalCode: "B3H 1A1", countryCode: "CA", phone: "902 555 0100" } },
  proceeds: { grandTotal: money(65.2) }, fulfillment: { fulfillmentStatus: "UNSHIPPED", fulfilledBy: "MERCHANT", shipByWindow: { latestDateTime: "2026-12-29T07:59:59Z" } },
  orderItems: [{
    orderItemId: "55501", quantityOrdered: 2, product: { asin: "B0MOTHMUGS", sellerSku: S, title: "Speckled mug, small", price: { unitPrice: money(28) } },
    proceeds: { breakdowns: [{ type: "ITEM", subtotal: money(56) }, { type: "SHIPPING", subtotal: money(9.2) }, { type: "TAX", subtotal: money(9.78) }] }, tax: { taxCollections: [{ model: "MARKETPLACE_FACILITATOR" }] },
  }], ...more,
});
const paid = (transactionId, transactionType, total, fees, postedDate, more = []) => ({
  transactionId, transactionType, postedDate, totalAmount: { currencyAmount: total }, relatedIdentifiers: [{ relatedIdentifierName: "ORDER_ID", relatedIdentifierValue: "701-1234567-1234567" }, ...more],
  breakdowns: [{ breakdownType: "Sales", breakdownAmount: { currencyAmount: total - fees } }, { breakdownType: "Expenses", breakdownAmount: { currencyAmount: fees }, breakdowns: [{ breakdownType: "AmazonFees", breakdownAmount: { currencyAmount: fees }, breakdowns: [{ breakdownType: "Commission", breakdownAmount: { currencyAmount: fees } }] }] }],
});

test("signing in: the seller's own country, Amazon's draft page, and the seller kept with the tokens", async () => {
  const { connect, socialCall, sent } = await setup({ connected: false });
  const { url, back } = await connect();
  assert.equal(`${url.origin}${url.pathname}`, "https://sellercentral.amazon.ca/apps/authorize/consent");
  assert.deepEqual([url.searchParams.get("application_id"), url.searchParams.get("version")], [ENV.AMAZON_APP_ID, "beta"]);
  assert.equal(back.headers["Referrer-Policy"], "no-referrer");
  const amazon = (await socialCall("social.status")).body.networks.find((n) => n.network === "amazon");
  assert.deepEqual([amazon.connected, amazon.accountName, amazon.sells, amazon.canPost], [true, "Moth Press", true, false]);
  assert.equal(sent("POST", "/auth/o2/token")[0].body.redirect_uri, "https://platform.example/api/social/amazon/oauth");
  const us = await setup({ connected: false, country: "US" });
  assert.equal((await us.connect()).url.origin, "https://sellercentral.amazon.com");
});

test("an answer that doesn't name the seller connects nothing, and half the settings is a mistake", async () => {
  const { connect, socialCall } = await setup({ connected: false });
  const { back } = await connect({ selling_partner_id: "" });
  assert.notEqual(new URL(back.headers.Location).searchParams.get("social"), "connected");
  assert.equal((await socialCall("social.status")).body.networks.find((n) => n.network === "amazon").connected, false);
  assert.throws(() => readSocialConfig({ ...ENV, AMAZON_APP_ID: "" }), /AMAZON_APP_ID/);
});

test("what is missing at Amazon is said in words", async () => {
  const { call, world } = await setup();
  assert.deepEqual([(await call("market.ready")).body.state, (await call("market.ready")).body.currency], ["ready", "CAD"]);
  assert.equal((await call("market.ready", { country: "DE" })).body.state, "country");
  world.taking[0].participation.hasSuspendedListings = true;
  assert.match((await call("market.ready")).body.words, /paused/);
  world.taking = [];
  assert.match((await call("market.ready")).body.words, /Professional seller account/);
});

test("which page: a barcode is sure, words are only a guess, and a link finds that one page", async () => {
  const { call, world, sent } = await setup();
  world.closed["1999999990"] = { reasonCode: "APPROVAL_REQUIRED", message: "You need approval to list this brand.", links: [{ resource: "https://sellercentral.amazon.ca/hz/approvalrequest" }] };
  const book = (await call("market.suggest", { title: "Birdsong", lines: [{ variantId: "", gtin: "9781999999995" }] })).body;
  assert.deepEqual([book.lines[0].page, book.lines[0].sure, book.lines[0].pages[0].by, book.lines[0].pages[0].photo], ["1999999990", true, "Jo Moth", "https://pictures.example/1999999990.jpg"]);
  assert.deepEqual(book.closed["1999999990"], { ask: true, said: "You need approval to list this brand.", link: "https://sellercentral.amazon.ca/hz/approvalrequest" });
  assert.equal(sent("GET", "/catalog/")[0].query.identifiersType, "ISBN");
  const mug = (await call("market.suggest", { title: "Speckled mug", lines: [{ variantId: "s", name: "Small" }, { variantId: "l", name: "Large" }] })).body;
  assert.deepEqual(mug.lines.map((l) => [l.page, l.sure, l.pages.length]), [["", false, 2], ["", false, 2]]);
  const link = (await call("market.suggest", { title: "Speckled mug", words: "https://www.amazon.ca/Speckled-Mug/dp/B0MOTHMUGL/ref=sr_1_1", lines: [{ variantId: "l" }] })).body;
  assert.deepEqual(link.lines[0].pages.map((p) => p.page), ["B0MOTHMUGL"]);
  assert.deepEqual([pageIn("b0mothmugs"), pageIn("speckledmu"), pageIn("https://www.amazon.com/gp/product/1999999990?x=1")], ["B0MOTHMUGS", "", "1999999990"]);
});

test("listing: the shop's price and copies go on the pages picked, and listing again changes the same ones", async () => {
  const { list, world, call } = await setup();
  const { body } = await list();
  assert.deepEqual([body.listing.state, body.listing.url], ["on", "https://www.amazon.ca/dp/B0MOTHMUGS"]);
  assert.deepEqual(body.listing.lines.map((l) => l.page), ["B0MOTHMUGS", "B0MOTHMUGL"]);
  assert.deepEqual([...world.listings.keys()].sort(), [S, L].sort());
  const mine = world.listings.get(S);
  assert.deepEqual([mine.merchant_suggested_asin[0].value, mine.condition_type[0].value, mine.fulfillment_availability[0].quantity, mine.purchasable_offer[0].currency, mine.purchasable_offer[0].our_price[0].schedule[0].value_with_tax], ["B0MOTHMUGS", "new_new", 4, "CAD", 28]);
  await list({ lines: [{ ...SMALL, price: 30 }, LARGE] });
  assert.equal(world.listings.size, 2);
  assert.equal((await call("market.status")).body.listings.length, 1);
  // Moved to another page and one choice left out: what was there before is gone.
  await list({ lines: [{ ...SMALL, page: "1999999990" }, { ...LARGE, page: "" }] });
  assert.deepEqual([...world.listings.keys()], [amazonSku(SHOP, "mug", "s", "1999999990")]);
});

test("half a product never stays up, and Amazon's own words say why", async () => {
  const { list, world, call } = await setup();
  const no = await list({ lines: [SMALL, { ...LARGE, price: 9000 }] });
  assert.equal(no.body.error.message, "Amazon said: The price is too high.");
  assert.equal(world.listings.size, 0);
  assert.equal((await call("market.status")).body.listings[0].state, "failed");
  world.closed.B0MOTHMUGL = { reasonCode: "APPROVAL_REQUIRED", message: "This brand needs approval." };
  assert.match((await list()).body.error.message, /need Amazon's approval to sell on this page. This brand needs approval/);
  assert.equal(world.listings.size, 0);
  assert.equal((await list({ lines: [{ ...SMALL, page: "" }] })).body.error.message, "Pick which one it is on Amazon first.");
  assert.equal((await list({ lines: [SMALL, { ...LARGE, page: SMALL.page }] })).body.error.code, "same_page");
});

test("a put that fails part-way takes down what it just put up, and leaves what was up before", async () => {
  const puts = [];
  const gone = [];
  let bad = "";
  const call = async (path, { method, query } = {}) => {
    if (path.endsWith("/restrictions")) return {};
    const sku = path.split("/").at(-1);
    if (method === "DELETE") { gone.push(sku); return {}; }
    if (!query.mode && sku === bad) throw new MarketError(400, null, "No.");
    if (!query.mode) puts.push(sku);
    return { status: "ACCEPTED" };
  };
  const driver = createAmazon({ withPlace: (row, job) => job({ call, conn: { places: [{ id: "amazon:SELLER12345" }] } }) });
  const product = { productId: "mug", country: "CA", condition: "new", lines: [SMALL, LARGE] };
  const kept = [];
  bad = L;
  await assert.rejects(driver.list({ shopId: SHOP }, product, { keep: async (r) => kept.push(r) }), /No\./);
  assert.deepEqual([puts, gone.sort(), kept.at(-1).listingId], [[S], [S, L].sort(), null]);
  gone.length = 0;
  await assert.rejects(driver.list({ shopId: SHOP }, product, { have: { listingId: "amazon-mug", skus: [S] }, keep: async (r) => kept.push(r) }), /No\./);
  assert.deepEqual([gone, kept.at(-1).skus], [[L], [S]]);
});

test("prices and copies follow the shop, a slow-down is waited out, and taking it off takes every choice off", async () => {
  const { list, call, world, sent } = await setup();
  await list();
  world.slow = 1;
  const lines = [{ variantId: "s", price: 28, quantity: 1 }, { variantId: "l", price: 36, quantity: 0 }];
  assert.deepEqual((await call("market.sync", { products: [{ productId: "mug", lines }] })).body, { updated: 2, problems: [], left: [] });
  assert.equal(world.listings.get(S).fulfillment_availability[0].quantity, 1);
  assert.equal(world.listings.get(L).purchasable_offer[0].our_price[0].schedule[0].value_with_tax, 36);
  assert.deepEqual(sent("PATCH", "/items/")[0].body.patches.map((p) => p.op), ["merge", "merge"]);
  assert.equal((await call("market.end", { productIds: ["mug"] })).status, 200);
  assert.equal(world.listings.size, 0);
});

test("what Amazon finds wrong later shows on the listing, and goes when it is put right", async () => {
  const { list, call, world, tick } = await setup();
  await list();
  const look = async () => { await call("market.sync", { products: [{ productId: "mug", lines: [SMALL, LARGE] }] }); return (await call("market.status")).body.listings[0].problem; };
  world.wrong[L] = { severity: "ERROR", message: "This page was removed." };
  assert.equal(await look(), null, "not in the first hour: Amazon is still reading it");
  tick(HOUR + 1);
  assert.equal(await look(), "Amazon said: This page was removed.");
  delete world.wrong[L];
  assert.match(await look() ?? "", /removed/, "asked at most once an hour");
  tick(HOUR + 1);
  assert.equal(await look(), null);
});

test("a sale comes over with its address, Amazon's own tax apart, and no fee guessed", async () => {
  const { list, call, world } = await setup();
  await list();
  world.orders = [order(), order({ orderId: "701-0000000-0000001", orderItems: [{ orderItemId: "9", quantityOrdered: 1, product: { sellerSku: "THEIR-OWN" }, proceeds: {} }] })];
  const { body } = await call("market.orders", { since: SINCE });
  assert.equal(body.orders.length, 1);
  const [sale] = body.orders;
  assert.deepEqual([sale.subtotal, sale.shipping, sale.tax, sale.collectedTax, sale.total, sale.fee, sale.currency, sale.status, sale.buyer], [56, 9.2, 0, 9.78, 65.2, null, "CAD", "paid", null]);
  assert.deepEqual(sale.lines, [{ lineId: "55501", title: "Speckled mug, small", quantity: 2, price: 28, productId: "mug", variantId: "s" }]);
  assert.deepEqual([sale.shipTo.name, sale.shipTo.line2, sale.shipTo.region, sale.shipBy], ["Jo Finch", "Unit 3", "NS", "2026-12-29T07:59:59Z"]);
  world.orders = [order({ fulfillment: { fulfillmentStatus: "CANCELLED" }, lastUpdatedTime: "2026-12-24T14:50:00Z" })];
  assert.equal((await call("market.orders", { since: SINCE })).body.orders[0].status, "cancelled");
});

test("fees and refunds are read once an hour, each told once, and a missed answer is told again", async () => {
  const { list, call, world, sent, tick } = await setup();
  await list();
  world.orders = [order({ lastUpdatedTime: "2026-12-24T13:00:00Z" })];
  world.money = [paid("t1", "Shipment", 55.42, -9.78, "2026-12-24T14:40:00Z")];
  const first = (await call("market.orders", { since: SINCE })).body;
  assert.deepEqual([first.orders[0].fee, first.orders[0].refunded, first.orders[0].status], [9.78, 0, "paid"]);
  assert.equal((await call("market.orders", { since: SINCE })).body.orders.length, 1, "the answer got lost: the same mark reads the same news");
  const reads = sent("GET", "/finances/").length;
  assert.equal((await call("market.orders", { since: SINCE, mark: first.mark })).body.orders.length, 0);
  assert.equal(sent("GET", "/finances/").length, reads, "not within the hour");
  tick(HOUR + 1);
  world.money.push(paid("t2", "Refund", -58.68, 6.52, "2026-12-24T15:30:00Z"));
  const second = (await call("market.orders", { since: "2026-12-24T15:50:00.000Z", mark: first.mark })).body;
  assert.deepEqual([second.orders[0].fee, second.orders[0].refunded, second.orders[0].status], [3.26, 65.2, "refunded"]);
  tick(HOUR + 1);
  assert.equal((await call("market.orders", { since: "2026-12-24T16:50:00.000Z", mark: second.mark })).body.orders.length, 0);
});

test("orders still arrive when the fees can't be read, and money held back counts once", async () => {
  const { list, call, world } = await setup();
  await list();
  world.orders = [order()];
  world.refuse = { "/finances/": [500, "InternalFailure", "down"] };
  assert.equal((await call("market.orders", { since: SINCE })).body.orders.length, 1);
  const held = paid("t1", "Shipment", 50, -8, "2026-12-24T14:40:00Z");
  assert.deepEqual(moneyOf([held, paid("t2", "Shipment", 50, -8, "2026-12-26T14:40:00Z", [{ relatedIdentifierName: "DEFERRED_TRANSACTION_ID", relatedIdentifierValue: "t1" }])]), { fee: 8, refunded: 0 });
});

test("telling Amazon a parcel left: a tracking number is needed, and the same parcel keeps its number", async () => {
  const { call, world } = await setup();
  const ship = (more) => call("market.ship", { orderId: "701-1234567-1234567", lines: [{ lineId: "55501", quantity: 2 }], carrier: "Canada Post", tracking: "1234567890123456", shippedAt: "2026-12-25T15:00:00.000Z", ...more });
  assert.match((await ship({ tracking: "" })).body.error.message, /needs a tracking number/);
  assert.equal((await ship()).status, 200);
  await ship();
  await ship({ carrier: "USPS", tracking: "94001" });
  const parcels = world.shipped.map((s) => s.packageDetail);
  assert.deepEqual([parcels[0].carrierCode, parcels[0].carrierName, parcels[2].carrierCode], ["Other", "Canada Post", "USPS"]);
  assert.equal(parcels[0].packageReferenceId, parcels[1].packageReferenceId);
  assert.match(parcels[0].packageReferenceId, /^[1-9]\d*$/);
  assert.notEqual(parcels[0].packageReferenceId, parcels[2].packageReferenceId);
});

test("disconnecting takes the listings down first", async () => {
  const { list, socialCall, world } = await setup();
  await list();
  assert.equal((await socialCall("social.disconnect", { network: "amazon" })).status, 200);
  assert.equal(world.listings.size, 0);
});
