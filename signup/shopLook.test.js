import { test } from "node:test";
import assert from "node:assert/strict";
import { createShopLook, MAX_COUNTED, MAX_SHOWN, nameFromHost, nameFromPage } from "./shopLook.js";
import { MARKETPLACE, readOldProducts } from "../services/moving/oldShop.js";
import { NETWORK_ROUTES, DEFAULT_LIMITS, createLimits } from "./limits.js";
import { shopLookPublicRoutes } from "./shopLook.js";

const product = (n, more = {}) => ({ handle: `p-${n}`, title: `Chair ${n}`, body_html: "<p>Solid <b>oak</b>.</p><script>x()</script>", product_type: "Chairs",
  variants: [{ option1: "Large", price: "320.00", available: true }, { option1: "Small", price: "240.00", available: true }], images: [{ src: `https://cdn.example/${n}.jpg` }], ...more });
const look = (items, html = "") => createShopLook({
  readProducts: (address, options) => readOldProducts(address, { ...options, getJson: async (url) => (url.includes("page=1") ? { products: items } : { products: [] }) }),
  readPage: async () => html,
});

test("the shop's own name: what it tells sharing sites, then search engines, then its tab, then its address", () => {
  assert.equal(nameFromPage('<meta content="Hollow &amp; Pine" property="og:site_name">', "hollowandpine.example"), "Hollow & Pine");
  assert.equal(nameFromPage('<script type="application/ld+json">{"@graph":[{"@type":"Organization","name":"Hollow & Pine"}]}</script>', "x.example"), "Hollow & Pine");
  assert.equal(nameFromPage("<title>Handmade furniture | Hollow &amp; Pine</title>", "hollowandpine.example"), "Hollow & Pine");
  assert.equal(nameFromPage("<title>Welcome to our store</title>", "www.hollow-pine.example"), "Hollow Pine");
  assert.equal(nameFromHost("shop.moth.example"), "Moth");
});

test("products: plain words, the lowest price still for sale, and ones with a photo first", async () => {
  const answer = await look([product(1, { images: [] }), product(2), product(3, { variants: [{ price: "10.00", available: false }] })]).products({ address: "hollowandpine.example" });
  assert.equal(answer.count, 3);
  assert.equal(answer.more, false);
  assert.deepEqual(answer.products.map((p) => p.title), ["Chair 2", "Chair 3", "Chair 1"]);
  assert.deepEqual(answer.products[0], { title: "Chair 2", price: 240, was: null, photos: ["https://cdn.example/2.jpg"], type: "Chairs", text: "Solid oak.", soldOut: false });
  assert.equal(answer.products[1].soldOut, true);
});

test("a big shop is counted to a limit and only the first are handed over", async () => {
  const many = Array.from({ length: 100 }, (_, i) => product(i));
  const answer = await createShopLook({ readPage: async () => "", readProducts: (a, o) => readOldProducts(a, { ...o, getJson: async (url) => ({ products: many.map((p) => ({ ...p, handle: `${p.handle}-${new URL(url).searchParams.get("page")}` })) }) }) }).products({ address: "big.example" });
  assert.equal(answer.count, MAX_COUNTED);
  assert.equal(answer.more, true);
  assert.equal(answer.products.length, MAX_SHOWN);
});

test("an address that isn't one, a marketplace, nothing readable and a slow shop all answer in plain words", async () => {
  await assert.rejects(look([]).products({ address: "not an address" }), { status: 400 });
  await assert.rejects(look([]).name({}), { status: 400 });
  await assert.rejects(look([]).products({ address: "www.etsy.com/shop/moth" }), { status: 422, message: MARKETPLACE });
  await assert.rejects(look([]).products({ address: "empty.example" }), { status: 422 });
  await assert.rejects(createShopLook({ readProducts: () => new Promise(() => {}), lookMs: 5 }).products({ address: "slow.example" }), { status: 422 });
});

test("a front page that can't be read still gives a name", async () => {
  const answer = await createShopLook({ readPage: async () => { throw new Error("refused"); } }).name({ address: "https://hollow-pine.example/shop" });
  assert.deepEqual(answer, { host: "hollow-pine.example", name: "Hollow Pine", about: "" });
});

test("both calls are held to a limit per network", async () => {
  for (const route of Object.keys(shopLookPublicRoutes({}))) assert.equal(NETWORK_ROUTES[route], "shopLook");
  const seen = new Map();
  const throttle = { count: async (key) => seen.get(key) ?? 0, add: async (key) => { seen.set(key, (seen.get(key) ?? 0) + 1); } };
  const limits = createLimits({ throttle });
  const request = { headers: { "x-forwarded-for": "203.0.113.9" } };
  for (let n = 0; n < DEFAULT_LIMITS.shopLook.max; n++) await limits.beforeCall("POST /api/shop-look/products", request);
  await assert.rejects(limits.beforeCall("POST /api/shop-look/products", request), { status: 429 });
});
