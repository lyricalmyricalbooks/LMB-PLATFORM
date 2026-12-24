// The real eBay sign-in, driver and stores against a pretend eBay (fakes.js), through the same doors the server mounts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createSign, generateKeyPairSync } from "node:crypto";
import { firestoreClient } from "../../clients/firestore.js";
import { fakeFirestore } from "../../clients/fake-firestore.js";
import { token } from "../../clients/fake-fetch.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";
import { hostedSocial } from "../social/hosted.js";
import { EBAY } from "../social/endpoints.js";
import { hostedMarketplaces } from "./hosted.js";
import { skuOf } from "./ebay.js";
import { fakeEbay } from "./fakes.js";

const SHOP = "moth-press";
const KEY = "shop-service-key-moth-press-0123456789abcdef";
const START = Date.parse("2026-12-24T15:00:00Z");
const SINCE = "2026-12-24T14:00:00.000Z";
const ENV = {
  SOCIAL_ENABLED: "true", EBAY_APP_ID: "eb-id", EBAY_CERT_ID: "eb-cert", EBAY_RUNAME: "Moth-MothPress-runame", SOCIAL_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64"),
  PLATFORM_URL: "https://platform.example", MARKETPLACE_PLACES: "ebay", EBAY_NOTICE_TOKEN: "t".repeat(40),
};
const SMALL = { variantId: "s", name: "Small", options: { Size: "Small" }, price: 28, quantity: 4 };
const LARGE = { variantId: "l", name: "Large", options: { Size: "Large" }, price: 34, quantity: 2 };
const [S, L] = ["s", "l"].map((v) => skuOf(SHOP, "mug", v));

async function setup({ connected = true } = {}) {
  let clock = START;
  const now = () => clock;
  const ebay = fakeEbay();
  const platform = firestoreClient({ fetch: fakeFirestore().fetch, token, projectId: "lmb-platform-prod" });
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  await registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, pressName: "Moth Press", status: "live", serviceKeyHash: hashServiceKey(KEY) });
  const shared = { env: ENV, platform, registry, auditLog, now, log: () => {} };
  let markets = null;
  const social = hostedSocial({ ...shared, fetch: ebay.fetch, beforeDisconnect: (shopId, place) => markets.service.beforeDisconnect(shopId, place) });
  markets = hostedMarketplaces({ ...shared, social: social.service });
  const headers = { "x-shop-id": SHOP, authorization: `Bearer ${KEY}` };
  const socialCall = (op, args = {}) => social.handle({ method: "POST", path: "/shop", headers, body: { op, args } });
  const call = (op, args = {}) => markets.handle({ method: "POST", path: "/shop", headers, body: { op, args: { place: "ebay", country: "CA", ...args } } });
  const connect = async (code = "eb-code") => {
    const link = await socialCall("social.connectLink", { network: "ebay", returnUrl: "https://moth-press.web.app/admin" });
    const url = new URL(link.body.url);
    await social.handle({ method: "GET", path: "/ebay/oauth", query: { state: url.searchParams.get("state"), code } });
    return url;
  };
  if (connected) await connect();
  const list = (more = {}) => call("market.list", {
    productId: "mug", title: "Speckled mug", description: "Made by hand.\nHolds a lot & more.", photos: ["https://photos.example/mug.jpg"], condition: "new", categoryId: "20", details: { Brand: ["Moth Press"] },
    from: { postalCode: "B3H 1A1" }, lines: [SMALL, LARGE], ...more,
  });
  const sent = (method, path) => ebay.world.requests.filter((r) => r.method === method && r.path.endsWith(path));
  return { ...ebay, call, socialCall, connect, list, sent, markets, tick: (ms) => { clock += ms; } };
}

test("signing in: eBay's own page with its redirect name, and the account found", async () => {
  const { connect, socialCall } = await setup({ connected: false });
  const url = await connect();
  assert.equal(`${url.origin}${url.pathname}`, EBAY.authorize);
  assert.equal(url.searchParams.get("redirect_uri"), "Moth-MothPress-runame");
  const ebay = (await socialCall("social.status")).body.networks.find((n) => n.network === "ebay");
  assert.deepEqual([ebay.connected, ebay.accountName, ebay.sells, ebay.canPost, ebay.canSendCatalog], [true, "moth_press", true, false, false]);
});

test("what the owner still has to set up on eBay is said in words, with the link", async () => {
  const { call, world, connect } = await setup({ connected: false });
  assert.equal((await call("market.ready")).body.state, "connect");
  await connect();
  assert.equal((await call("market.ready", { country: "DE" })).body.state, "country");
  world.policies.returns = [];
  const not = (await call("market.ready")).body;
  assert.deepEqual([not.state, not.missing, not.link], ["policies", ["returns"], "https://www.ebay.ca/bp/manage"]);
  world.refuse = { "/payment_policy": [400, 20403, "not opted in"] };
  assert.equal((await call("market.ready")).body.state, "policies");
  assert.ok(world.programs.includes("SELLING_POLICY_MANAGEMENT"));
  world.refuse = {};
  world.policies.returns = [{ returnPolicyId: "r1", name: "30 days" }];
  const yes = (await call("market.ready")).body;
  assert.deepEqual([yes.state, yes.currency, yes.policies.shipping.length], ["ready", "CAD", 2]);
});

test("a category is suggested from the product's words, with only the details eBay insists on", async () => {
  const { call } = await setup();
  assert.deepEqual((await call("market.suggest", { words: "Speckled mug" })).body, {
    categories: [{ id: "20", name: "Mugs", path: "Home › Tableware" }], categoryId: "20", asks: [{ name: "Brand", own: true, values: ["Handmade"] }],
  });
});

test("a product with choices becomes one listing, and listing it again changes that one", async () => {
  const { list, world } = await setup();
  const { status, body } = await list();
  assert.equal(status, 200, JSON.stringify(body));
  assert.match(body.listing.url, /^https:\/\/www\.ebay\.ca\/itm\/\d+$/);
  assert.equal(world.listings.size, 1);
  assert.match(S, /^C[0-9A-F]{31}$/);
  assert.deepEqual(world.items.get(S).product.aspects, { Brand: ["Moth Press"], Size: ["Small"] });
  assert.equal(world.items.get(S).product.description, "Made by hand.<br>Holds a lot &amp; more.");
  assert.deepEqual([...world.groups.values()][0].variesBy.specifications, [{ name: "Size", values: ["Small", "Large"] }]);
  assert.equal([...world.offers.values()][0].listingPolicies.fulfillmentPolicyId, "f1");
  const again = await list({ lines: [{ ...SMALL, price: 30 }, LARGE], policies: { shipping: "f2" } });
  assert.equal(again.body.listing.url, body.listing.url);
  assert.equal(world.listings.size, 1);
  assert.equal(world.offers.size, 2);
  assert.deepEqual([...world.offers.values()].map((o) => [o.pricingSummary.price.value, o.listingPolicies.fulfillmentPolicyId]), [["30.00", "f2"], ["34.00", "f2"]]);
});

test("an answer lost at any step never makes a second listing or a second offer", async () => {
  for (const path of ["/colophon-shop", "/offer", "/publish_by_inventory_item_group"]) {
    const { list, world } = await setup();
    world.loseAnswer = path;
    assert.equal((await list()).status, 502, path);
    assert.equal((await list()).status, 200, path);
    assert.deepEqual([world.listings.size, world.offers.size], [1, 2], path);
  }
});

test("a product with one choice is a plain listing; when it gains choices the old one makes way", async () => {
  const { list, world } = await setup();
  const plain = { variantId: "", name: "", price: 12, quantity: 1, gtin: "9781234567897" };
  await list({ lines: [plain], book: true, condition: "used" });
  const item = world.items.get(skuOf(SHOP, "mug"));
  assert.deepEqual([item.condition, item.product.isbn, world.groups.size], ["USED_GOOD", ["9781234567897"], 0]);
  await list();
  assert.equal(world.listings.size, 1);
  assert.deepEqual([...world.listings.values()][0], [S, L]);
});

test("a choice that is dropped has no copies left on eBay", async () => {
  const { list, world } = await setup();
  await list();
  await list({ lines: [SMALL] });
  assert.equal([...world.offers.values()].find((o) => o.sku === L).availableQuantity, 0);
});

test("eBay's own words reach the owner when it wants something more", async () => {
  const { list, world } = await setup();
  world.refuse = { "/publish_by": [400, 25002, "The item specific Colour is missing."] };
  assert.equal((await list()).body.error.message, "eBay said: The item specific Colour is missing.");
});

test("copies and prices are sent together, and taking it down twice is fine", async () => {
  const { list, call, world, sent } = await setup();
  await list();
  const products = [{ productId: "mug", lines: [{ variantId: "s", price: 28, quantity: 3 }, { variantId: "l", price: 34, quantity: 2 }] }];
  assert.equal((await call("market.sync", { products })).body.updated, 1);
  assert.equal(sent("POST", "/bulk_update_price_quantity")[0].body.requests.length, 1);
  assert.equal([...world.offers.values()][0].availableQuantity, 3);
  for (let i = 0; i < 2; i += 1) assert.equal((await call("market.end", { productIds: ["mug"] })).status, 200);
  assert.equal(world.listings.size, 0);
});

const money = (value, currency = "CAD") => ({ value: String(value), currency });
const ebayOrder = (more = {}) => ({
  orderId: "12-34567-89012", creationDate: "2026-12-24T14:10:00.000Z", lastModifiedDate: "2026-12-24T14:11:00.000Z", orderPaymentStatus: "PAID", orderFulfillmentStatus: "NOT_STARTED",
  buyer: { username: "Jo_Reader", buyerRegistrationAddress: { email: "hidden@members.example" } },
  pricingSummary: { priceSubtotal: money(56), priceDiscount: money(-6), deliveryCost: money(10), total: money(60) },
  paymentSummary: { payments: [{ paymentDate: "2026-12-24T14:10:30.000Z" }], refunds: [] }, totalMarketplaceFee: money(7.95),
  fulfillmentStartInstructions: [{ shippingStep: { shipTo: { fullName: "Jo Reader", contactAddress: { addressLine1: "1 Example St", city: "Halifax", stateOrProvince: "NS", postalCode: "B3H 1A1", countryCode: "CA" }, email: "hidden@members.example", primaryPhone: { phoneNumber: "555 0100" } } } }],
  lineItems: [{ lineItemId: "9001", sku: S, title: "Speckled mug", quantity: 2, lineItemCost: money(56), ebayCollectAndRemitTaxes: [{ taxType: "GST", amount: money(9) }], lineItemFulfillmentInstructions: { shipByDate: "2026-12-29T07:59:59.000Z" } }],
  ...more,
});

test("an order comes over with the shop's money right: eBay's tax and fee stand apart, and the email stays behind", async () => {
  const { list, call, world } = await setup();
  await list();
  world.orders = [ebayOrder(), ebayOrder({ orderId: "not-paid-1", orderPaymentStatus: "PENDING" })];
  const { orders, until } = (await call("market.orders", { since: SINCE })).body;
  assert.equal(orders.length, 1);
  const [o] = orders;
  assert.deepEqual([o.subtotal, o.discount, o.shipping, o.tax, o.collectedTax, o.total, o.fee, o.refunded, o.currency], [56, 6, 10, 0, 9, 60, 7.95, 0, "CAD"]);
  assert.deepEqual(o.lines, [{ lineId: "9001", title: "Speckled mug", quantity: 2, price: 28, productId: "mug", variantId: "s" }]);
  assert.deepEqual([o.shipTo.name, o.shipTo.city, o.shipBy, o.status], ["Jo Reader", "Halifax", "2026-12-29T07:59:59.000Z", "paid"]);
  assert.equal(/hidden|Jo_Reader/i.test(JSON.stringify(orders)), false);
  assert.equal(until, "2026-12-24T14:55:00.000Z");
});

test("tax the shop itself charges is the shop's; refunds and cancelled orders are read as they are", async () => {
  const { list, call, world } = await setup();
  await list();
  const line = ebayOrder().lineItems[0];
  const refund = { refundId: "r9", refundStatus: "REFUNDED", amount: money(20) };
  world.orders = [
    ebayOrder({ lineItems: [{ ...line, ebayCollectAndRemitTaxes: [] }], pricingSummary: { ...ebayOrder().pricingSummary, tax: money(7.8), total: money(67.8) } }),
    ebayOrder({ orderId: "2", orderPaymentStatus: "PARTIALLY_REFUNDED", paymentSummary: { refunds: [refund, { refundId: "r8", refundStatus: "FAILED", amount: money(5) }] }, lineItems: [{ ...line, refunds: [refund] }] }),
    ebayOrder({ orderId: "3", orderPaymentStatus: "FULLY_REFUNDED", cancelStatus: { cancelState: "CANCELED" } }),
  ];
  const { orders } = (await call("market.orders", { since: SINCE })).body;
  assert.deepEqual([orders[0].tax, orders[0].total], [7.8, 67.8]);
  assert.equal(orders[1].refunded, 20);
  assert.equal(orders[2].status, "cancelled");
});

test("every page of orders is read", async () => {
  const { list, call, world } = await setup();
  await list();
  world.orders = Array.from({ length: 201 }, (_, i) => ebayOrder({ orderId: `n-${i}` }));
  assert.equal((await call("market.orders", { since: SINCE })).body.orders.length, 201);
});

test("tracking goes back to eBay with a carrier it knows, or Other", async () => {
  const { call, world } = await setup();
  const sent = { orderId: "12-34567-89012", lines: [{ lineId: "9001", quantity: 2 }], shippedAt: "2026-12-24T15:00:00.000Z" };
  await call("market.ship", { ...sent, carrier: "Canada Post", tracking: "7023 2100-0395" });
  await call("market.ship", sent);
  assert.deepEqual([world.shipped[0].shippingCarrierCode, world.shipped[0].trackingNumber], ["Other", "702321000395"]);
  assert.equal("trackingNumber" in world.shipped[1], false);
});

test("disconnecting takes the listings down first, and says so when eBay doesn't answer", async () => {
  const { list, socialCall, world } = await setup();
  await list();
  world.refuse = { "/withdraw": [503, 25001, "down"] };
  const no = await socialCall("social.disconnect", { network: "ebay" });
  assert.match(no.body.error.message, /still for sale there/);
  world.refuse = {};
  assert.equal((await socialCall("social.disconnect", { network: "ebay" })).body.disconnected, true);
  assert.deepEqual([world.listings.size, world.revoked], [0, 1]);
});

test("a connection eBay ended is marked lost, and the owner is asked to connect again", async () => {
  const { list, call, world, connect } = await setup();
  await list();
  world.tokens.clear();
  assert.equal((await call("market.orders", { since: SINCE })).body.error.code, "lost");
  assert.equal((await call("market.ready")).body.state, "lost");
  await connect();
  assert.equal((await call("market.orders", { since: SINCE })).status, 200);
});

test("pausing or closing a shop takes its listings down, and a deleted shop leaves nothing behind", async () => {
  const { list, call, markets, world } = await setup();
  await list();
  world.refuse = { "/withdraw": [503, 25001, "down"] };
  await assert.rejects(markets.closingHooks.onPause[0]({ shopId: SHOP }), /still up/);
  world.refuse = {};
  await markets.closingHooks.onClose[0]({ shopId: SHOP });
  assert.equal(world.listings.size, 0);
  await markets.forget(SHOP);
  assert.deepEqual((await call("market.status")).body.listings, []);
});

test("a closed-account notice is checked with eBay's own key", async () => {
  const { markets, world } = await setup();
  const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
  world.publicKey = pair.publicKey.export({ type: "spki", format: "pem" });
  const body = { notification: { data: { username: "jo_reader", userId: "u9" } } };
  const rawBody = JSON.stringify(body);
  const send = (text) => markets.handle({ method: "POST", path: "/ebay/closed-accounts", body, rawBody, headers: { "X-EBAY-SIGNATURE": Buffer.from(JSON.stringify({ kid: "aaaa-bbbb", signature: createSign("sha1").update(text).sign(pair.privateKey, "base64") })).toString("base64") } });
  assert.equal((await send(rawBody)).status, 200);
  assert.equal((await send("made up")).status, 412);
  const challenge = await markets.handle({ method: "GET", path: "/ebay/closed-accounts", query: { challenge_code: "c1" } });
  assert.equal(challenge.body.challengeResponse, createHash("sha256").update(`c1${ENV.EBAY_NOTICE_TOKEN}https://platform.example/api/marketplaces/ebay/closed-accounts`).digest("hex"));
});
