// The marketplaces service against a pretend place (fakes.js): listing once, keeping prices and copies in step, orders
// coming over, taking listings down, a buyer's closed account, and the shop's door.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createSign, generateKeyPairSync } from "node:crypto";
import { firestoreClient } from "../../clients/firestore.js";
import { fakeFirestore } from "../../clients/fake-firestore.js";
import { token } from "../../clients/fake-fetch.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";
import { findBanned } from "../../plain-words/words.js";
import { createMarketplacesService, readyWords } from "./marketplaces.js";
import { readMarketplacesConfig } from "./config.js";
import { marketplacesStore } from "./hosted.js";
import { handleMarketplaces } from "./http.js";
import { createNotices } from "./notices.js";
import { fakeMarket } from "./fakes.js";

const SHOP = "moth-press";
const KEY = "shop-service-key-moth-press-0123456789abcdef";
const START = Date.parse("2026-12-24T15:00:00Z");
const SINCE = "2026-12-24T14:00:00.000Z";
const TOKEN = "t".repeat(40);
const buyerOf = (name) => createHash("sha256").update(`ebay:${name}`).digest("hex");

function setup({ places = "ebay" } = {}) {
  let clock = START;
  const now = () => clock;
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  const ebay = fakeMarket();
  const fs = fakeFirestore();
  const store = marketplacesStore(firestoreClient({ fetch: fs.fetch, token, projectId: "lmb-platform-prod" }));
  const config = readMarketplacesConfig({ MARKETPLACE_PLACES: places, EBAY_NOTICE_TOKEN: TOKEN, PLATFORM_URL: "https://platform.example" });
  const service = createMarketplacesService({ drivers: { ebay }, store, registry, auditLog, config, now });
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const notices = createNotices({ config, store, publicKey: async () => ({ key: key.publicKey.export({ type: "spki", format: "pem" }), digest: "SHA1" }), now, log: () => {} });
  const ready = Promise.all([SHOP, "fern-goods"].map((shopId) => registry.createShop(shopId, { shopId, projectId: shopId, status: "live", serviceKeyHash: hashServiceKey(`${KEY}${shopId === SHOP ? "" : shopId}`) })));
  const call = async (op, args = {}, { serviceKey = KEY, shopId = SHOP } = {}) => {
    await ready;
    return handleMarketplaces({ method: "POST", path: "/shop", headers: { "x-shop-id": shopId, authorization: `Bearer ${serviceKey}` }, body: { op, args } }, { service, notices });
  };
  const list = (more = {}) => call("market.list", {
    place: "ebay", productId: "mug", title: "Speckled mug", description: "Made by hand.", photos: ["https://photos.example/mug.jpg"], condition: "new", country: "CA", categoryId: "20", details: { Brand: ["Moth Press"] },
    from: { postalCode: "B3H 1A1" }, lines: [{ variantId: "s", name: "Small", options: { Size: "Small" }, price: 28, quantity: 4 }, { variantId: "l", name: "Large", options: { Size: "Large" }, price: 34, quantity: 2 }], ...more,
  });
  const notice = async (data, { sign = true } = {}) => {
    const body = { metadata: { topic: "MARKETPLACE_ACCOUNT_DELETION" }, notification: { data } };
    const rawBody = JSON.stringify(body);
    const signature = createSign("sha1").update(sign ? rawBody : "something else").sign(key.privateKey, "base64");
    return handleMarketplaces({ method: "POST", path: "/ebay/closed-accounts", headers: { "x-ebay-signature": Buffer.from(JSON.stringify({ alg: "ecdsa", kid: "11111111-aaaa", signature, digest: "SHA1" })).toString("base64") }, body, rawBody }, { service, notices });
  };
  const did = (name) => ebay.world.calls.filter(([n]) => n === name);
  return { call, list, notice, did, ebay, service, store, registry, auditLog, notices, tick: (ms) => { clock += ms; } };
}
const order = (more = {}) => ({ id: "12-3-4", status: "paid", total: 28, buyer: buyerOf("jo"), lines: [{ lineId: "1", sku: "S-mug-s", title: "Mug", quantity: 1, price: 28 }], ...more });

test("settings: off by default, and a place that isn't known is a mistake", async () => {
  assert.deepEqual(readMarketplacesConfig({}).places, []);
  assert.throws(() => readMarketplacesConfig({ MARKETPLACE_PLACES: "ebuy" }), /isn't known/);
  assert.throws(() => readMarketplacesConfig({ EBAY_NOTICE_TOKEN: "short" }), /32 to 80/);
  const { call, list } = setup({ places: "" });
  assert.deepEqual((await call("market.status")).body, { enabled: false, places: [], listings: [] });
  assert.equal((await list()).body.error.code, "off");
});

test("a product is listed once however often it is pressed, and no place's own id reaches the shop", async () => {
  const { list, call, ebay } = setup();
  const [a, b] = await Promise.all([list(), list()]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal((await list()).status, 200);
  assert.equal(ebay.world.up.size, 1);
  const { listings } = (await call("market.status")).body;
  assert.equal(listings.length, 1);
  assert.equal(listings[0].state, "on");
  assert.deepEqual(listings[0].lines, [{ variantId: "s", price: 28, quantity: 4 }, { variantId: "l", price: 34, quantity: 2 }]);
  assert.equal(/S-mug|O-s/.test(JSON.stringify(listings)), false);
});

test("a refusal comes back in the place's own words, a first try isn't a listing, and trying again finishes the same one", async () => {
  const { list, call, ebay } = setup();
  ebay.world.failOn.half = { said: "The item specific <b>Brand</b> is missing." };
  const no = await list();
  assert.equal(no.status, 422);
  assert.equal(no.body.error.message, "eBay said: The item specific Brand is missing.");
  assert.equal((await call("market.status")).body.listings[0].state, "failed");
  assert.equal((await list()).status, 200);
  assert.deepEqual([...ebay.world.up.keys()], ["L1"]);
});

test("a listing that was up stays up when a change to it is refused, even one that died half-way", async () => {
  const { list, call, ebay, store, tick, did } = setup();
  await list();
  ebay.world.failOn.list = { status: 422, said: "No." };
  await list();
  const [listing] = (await call("market.status")).body.listings;
  assert.deepEqual([listing.state, listing.problem], ["on", "eBay said: No."]);
  await store.claim(SHOP, "ebay", "mug", { listingAt: new Date(START).toISOString(), state: "listing" }, { staleBefore: "", most: 5 });
  await call("market.sync", { place: "ebay", products: [{ productId: "mug", lines: [{ variantId: "s", price: 28, quantity: 0 }] }] });
  assert.equal(did("update").length, 1, "copies still go down while a change hangs");
  tick(10 * 60_000);
  delete ebay.world.failOn.list;
  assert.equal((await list()).status, 200);
});

test("what a product needs first is said plainly", async () => {
  const { list } = setup();
  const words = async (more) => (await list(more)).body.error;
  assert.equal((await words({ photos: ["http://not-safe.example/a.jpg"] })).code, "photo");
  assert.equal((await words({ from: {} })).code, "address");
  assert.equal((await words({ lines: [{ variantId: "a", name: "Red", price: 1, quantity: 1 }, { variantId: "b", name: "Red", price: 1, quantity: 1 }] })).code, "same_choices");
  assert.match((await words({ lines: [{ price: 0, quantity: 1 }] })).message, /price/);
  assert.match((await words({ categoryId: "" })).message, /category/);
});

test("only what changed is sent on, and a choice the shop dropped has no copies left there", async () => {
  const { list, call, did } = setup();
  await list();
  const same = [{ productId: "mug", lines: [{ variantId: "s", price: 28, quantity: 4 }, { variantId: "l", price: 34, quantity: 2 }] }, { productId: "unlisted", lines: [] }];
  assert.equal((await call("market.sync", { place: "ebay", products: same })).body.updated, 0);
  assert.equal(did("update").length, 0);
  assert.equal((await call("market.sync", { place: "ebay", products: [{ productId: "mug", lines: [{ variantId: "s", price: 30, quantity: 3 }] }] })).body.updated, 2);
  assert.deepEqual(did("update")[0][2], [["s", 3, 30], ["l", 0, 34]]);
  await call("market.sync", { place: "ebay", products: [{ productId: "mug", lines: [{ variantId: "s", price: 30, quantity: 3 }] }] });
  assert.equal(did("update").length, 1);
});

test("a change the place refuses is noted on the product and tried again; a place that is down is not blamed on one product", async () => {
  const { list, call, ebay, did } = setup();
  await list();
  ebay.world.refuse = ["S-mug-s"];
  const sold = { place: "ebay", products: [{ productId: "mug", lines: [{ variantId: "s", price: 28, quantity: 1 }, { variantId: "l", price: 34, quantity: 1 }] }] };
  assert.deepEqual((await call("market.sync", sold)).body, { updated: 1, problems: [{ productId: "mug", words: "eBay said: Too many changes today." }], left: [] });
  ebay.world.refuse = [];
  await call("market.sync", sold);
  assert.deepEqual(did("update")[1][2], [["s", 1, 28]]);
  assert.equal((await call("market.status")).body.listings[0].problem, null);
  ebay.world.failOn.update = { status: 503 };
  const down = await call("market.sync", { place: "ebay", products: [{ productId: "mug", lines: [] }] });
  assert.equal(down.status, 502);
  assert.equal((await call("market.status")).body.listings[0].problem, null);
});

test("orders come over with the shop's own products on them; the owner's other sales there don't", async () => {
  const { list, call, ebay } = setup();
  await list();
  ebay.world.orders = [order({ lines: [...order().lines, { lineId: "2", sku: "theirs", title: "Old lamp", quantity: 1, price: 5 }] }), order({ id: "99-9-9", lines: [{ lineId: "1", sku: "theirs", title: "Old lamp", quantity: 1, price: 5 }] })];
  const { body } = await call("market.orders", { place: "ebay", since: SINCE });
  assert.deepEqual(body.orders.map((o) => o.id), ["12-3-4"]);
  assert.deepEqual(body.orders[0].lines, [{ lineId: "1", title: "Mug", quantity: 1, price: 28, productId: "mug", variantId: "s" }, { lineId: "2", title: "Old lamp", quantity: 1, price: 5 }]);
  assert.deepEqual([body.listed, body.erase], [[{ productId: "mug" }], []]);
  assert.equal((await call("market.orders", { place: "ebay", since: "yesterday" })).status, 400);
  await call("market.end", { place: "ebay", productIds: ["mug"] });
  assert.equal((await call("market.orders", { place: "ebay", since: SINCE })).body.orders[0].lines[0].productId, "mug", "a sale just before the listing ended is still ours");
});

test("a quiet place costs no writes, and a place that can't be read shows in the control room until it can", async () => {
  const { list, call, ebay, store, service, tick } = setup();
  await list();
  await call("market.orders", { place: "ebay", since: SINCE });
  const [first] = await store.notes(SHOP);
  tick(5 * 60_000);
  await call("market.orders", { place: "ebay", since: SINCE });
  assert.deepEqual(await store.notes(SHOP), [first]);
  ebay.world.failOn.orders = { status: 401, lost: true };
  assert.equal((await call("market.orders", { place: "ebay", since: SINCE })).body.error.code, "lost");
  assert.equal((await service.controlRoom(SHOP))[0].problem, readyWords("ebay", "lost"));
  delete ebay.world.failOn.orders;
  await call("market.orders", { place: "ebay", since: SINCE });
  const [seen] = await service.controlRoom(SHOP);
  assert.deepEqual([seen.problem, seen.listed, seen.name], [null, 1, "eBay"]);
  assert.deepEqual(await service.controlRoom("fern-goods"), []);
});

test("a buyer who closes their account: the shops that sold to them are told until they say it is done, and nobody else is", async () => {
  const { list, call, ebay, notice, store } = setup();
  await list();
  ebay.world.orders = [order()];
  await call("market.orders", { place: "ebay", since: SINCE });
  ebay.world.orders = [];
  assert.equal((await notice({ username: "Jo", userId: "u1" }, { sign: false })).status, 412);
  assert.equal((await notice({ username: "stranger", userId: "u2" })).status, 200);
  assert.deepEqual((await call("market.orders", { place: "ebay", since: SINCE })).body.erase, []);
  assert.equal((await notice({ username: "Jo", userId: "u1" })).status, 200);
  for (let i = 0; i < 2; i += 1) assert.deepEqual((await call("market.orders", { place: "ebay", since: SINCE })).body.erase, [buyerOf("jo")]);
  assert.deepEqual((await call("market.orders", { place: "ebay", since: SINCE, erased: [buyerOf("jo")] })).body.erase, []);
  assert.equal(await store.eraseBuyer("ebay", buyerOf("jo")), 0, "the fingerprint is gone too");
});

test("eBay's check that the address is ours is answered as its own page says", async () => {
  const { notices } = setup();
  const answer = await notices({ method: "GET", query: { challenge_code: "abc123" } });
  assert.equal(answer.body.challengeResponse, createHash("sha256").update(`abc123${TOKEN}https://platform.example/api/marketplaces/ebay/closed-accounts`).digest("hex"));
  assert.equal((await notices({ method: "GET", query: {} })).status, 404);
});

test("before disconnecting, listings come down; one that won't stops it, unless the connection is already gone", async () => {
  const { list, call, ebay, service } = setup();
  await list();
  ebay.world.failOn.end = { status: 503 };
  await assert.rejects(service.beforeDisconnect(SHOP, "ebay"), /still for sale there/);
  ebay.world.failOn.end = { status: 401, lost: true };
  await service.beforeDisconnect(SHOP, "ebay");
  delete ebay.world.failOn.end;
  assert.deepEqual(await service.endAll(SHOP), { ended: 1, stillUp: 0, lost: false });
  assert.deepEqual((await call("market.status")).body.listings, []);
  assert.equal(ebay.world.up.size, 0);
});

test("telling the place an order is on its way", async () => {
  const { call, did } = setup();
  const sent = { place: "ebay", orderId: "12-3-4", lines: [{ lineId: "1", quantity: 1 }], carrier: "USPS", tracking: "9400", shippedAt: "2026-12-24T15:00:00.000Z" };
  assert.equal((await call("market.ship", sent)).body.told, true);
  assert.equal(did("ship")[0][1].tracking, "9400");
  assert.equal((await call("market.ship", { ...sent, lines: [] })).status, 400);
  assert.equal((await call("market.ship", { ...sent, orderId: "../x" })).status, 400);
});

test("one shop never sees or touches another's listings, and a wrong key gets nowhere", async () => {
  const { list, call, ebay } = setup();
  await list();
  const other = { shopId: "fern-goods", serviceKey: `${KEY}fern-goods` };
  assert.deepEqual((await call("market.status", {}, other)).body.listings, []);
  await call("market.end", { place: "ebay", productIds: ["mug"] }, other);
  assert.equal(ebay.world.up.size, 1);
  assert.equal((await call("market.status", {}, { serviceKey: KEY, shopId: "fern-goods" })).status, 401);
  assert.equal((await call("market.nope")).status, 400);
});

test("no technical words reach a shop owner", () => {
  for (const code of ["off", "connect", "lost", "country", "policies", "too_many", "other"]) assert.deepEqual(findBanned(readyWords("ebay", code)), [], code);
});
