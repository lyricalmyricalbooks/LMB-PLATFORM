// The shops found hardest to read when real public ones were tried (23 December 2026), on made-up copies: a shop with a
// product address of its own, a page that carries its whole product as data, and a store list whose choices have prices.
import assert from "node:assert/strict";
import test from "node:test";
import { fromStoreList, readOldShop } from "./oldShop.js";
import { readOldPages } from "./oldPages.js";
import { carriedListing, carriedProduct } from "./pageData.js";
import { fromSiteStore, siteStoreAt } from "./siteStore.js";
import { largePhoto, plainText } from "./words.js";

const AT = "https://mothpress.example";
const FRONT = '<html><script src="https://cdn2.editmysite.com/a.js"></script><script>window.x = {"user_id":"1234567","site_id":"7654321","storeInfo":{"a":1,"currency":"USD"}}</script></html>';
const hoodie = {
  id: "A1", name: "Moth hoodie", site_link: "product/moth-hoodie/12", visibility: "visible", short_description: "<p>Warm.</p>",
  options: { data: [{ id: "o1", name: "Size" }] }, categories: { data: [{ name: "Clothes" }] }, images: { data: [{ absolute_url: "https://files.example/h.jpg" }] },
  skus: { data: [
    { display_order: 2, sku: "H-L", price: { regular: 60, sale: 45 }, inventory: 4, inventory_tracking_enabled: true, option_choices: [{ option_set_id: "o1", name: "Size", choice: "Large" }] },
    { display_order: 1, sku: "H-S", price: { regular: 50 }, sold_out: true, option_choices: [{ option_set_id: "o1", name: "Size", choice: "Small<#ff0000>" }] },
  ] },
};

test("a shop with a product address of its own: found on its front page, every choice with its price and stock", async () => {
  assert.equal(siteStoreAt(FRONT, AT), `${AT}/app/store/api/v28/editor/users/1234567/sites/7654321`);
  assert.equal(siteStoreAt("<html>user_id: '1234567' site_id: '7654321'</html>", AT), "");
  const [p] = fromSiteStore([hoodie, { ...hoodie, visibility: "hidden" }]);
  assert.deepEqual([p.title, p.oldPath, p.options, p.groups], ["Moth hoodie", "/product/moth-hoodie/12", ["Size"], ["Clothes"]]);
  assert.deepEqual(p.versions.map((v) => [v.picks[0], v.price, v.was, v.stock]), [["Small", "50", "", "0"], ["Large", "45", "60", "4"]]);

  const read = await readOldShop("mothpress.example", {
    parts: true, getText: async () => null, getPage: async (url) => (url === `${AT}/` ? FRONT : null),
    getJson: async (url) => (url.includes("/app/store/api/") ? { data: url.includes("page=1&") ? [hoodie] : [], meta: { pagination: { total: 1 } } } : null),
  });
  assert.deepEqual([read.ok, read.products, read.of, read.currency], [true, 1, 1, "USD"]);
  assert.match(read.csv, /Moth hoodie/);
});

const carried = (catalog) => `<html><script type="application/json" id="wix-warmup-data">${JSON.stringify({ appsWarmupData: { app: { part: { catalog } } } })}</script></html>`;
test("a page that carries its product as data: choices with prices, words, tabs, photos and stock", () => {
  const words = JSON.stringify({ nodes: [{ type: "PARAGRAPH", nodes: [{ type: "TEXT", textData: { text: "Made <slowly>", decorations: [{ type: "BOLD" }] } }] }] });
  const p = carriedProduct(carried({ product: {
    name: "Clay vase", isVisible: true, currency: "GBP", price: 20, description: words, isInStock: true,
    options: [{ title: "Size", selections: [{ id: 1, description: "Small" }, { id: 2, description: "Large" }] }],
    productItems: [
      { optionsSelections: [1], price: 20, isTrackingInventory: true, inventory: { quantity: 3, status: "in_stock" } },
      { optionsSelections: [2], price: 40, hasDiscount: true, comparePrice: 30, inventory: { status: "out_of_stock" } },
    ],
    media: [{ mediaType: "PHOTO", fullUrl: "https://files.example/vase.jpg" }, { mediaType: "VIDEO", fullUrl: "https://files.example/v.mp4" }],
    additionalInfo: [{ title: "Care", description: "Wipe clean" }], categories: [{ name: "Vases" }],
  } }), "/product-page/clay-vase", "clay-vase");
  assert.deepEqual(p.versions.map((v) => [v.picks[0], v.price, v.was, v.stock]), [["Small", "20", "", "3"], ["Large", "30", "40", "0"]]);
  assert.equal(p.html, "<p><strong>Made &lt;slowly&gt;</strong></p><h3>Care</h3><p>Wipe clean</p>");
  assert.deepEqual([p.photos, p.groups, p.currency], [["https://files.example/vase.jpg"], ["Vases"], "GBP"]);
  assert.equal(carriedProduct(carried({ product: { name: "Hidden", isVisible: false } }), "/x", "x"), null);
  assert.equal(carriedProduct('<script id="wix-warmup-data">not data</script>', "/x", "x"), null);
  assert.deepEqual(carriedListing(carried({ category: { name: "Vases", productsWithMetaData: { list: [{ urlPart: "clay-vase" }] } } })), { name: "Vases", products: ["clay-vase"] });
});

test("a store list whose choices have prices of their own, an open choice being every value at that price", () => {
  const p = {
    name: "Steak", slug: "steak", permalink: `${AT}/product/steak/`, prices: { price: "1000", currency_code: "USD", currency_minor_unit: 2 },
    attributes: [{ name: "Weight", has_variations: true, terms: [{ name: "1 lb", slug: "1-lb" }, { name: "2 lb", slug: "2-lb" }, { name: "3 lb", slug: "3-lb" }] }],
    variations: [{ id: 1, attributes: [{ name: "Weight", value: "1-lb" }] }, { id: 2, attributes: [{ name: "Weight", value: null }] }],
  };
  const priced = (price, regular = price) => ({ prices: { price, regular_price: regular, currency_minor_unit: 2 } });
  const notes = [];
  const [read] = fromStoreList([p], AT, notes, new Map([[1, priced("1000")], [2, priced("1800", "2000")]]));
  assert.deepEqual(read.versions.map((v) => [v.picks[0], v.price, v.was]), [["1 lb", "10", ""], ["2 lb", "18", "20"], ["3 lb", "18", "20"]]);
  assert.equal(notes.length, 0);
  assert.equal(fromStoreList([p], AT, notes)[0].versions.length, 1);
  assert.equal(notes.length, 1);
});

test("a page that is really a shelf of products comes apart from the pages, and only when asked", async () => {
  const links = ["mug", "cup", "bowl", "plate"].map((n) => `<a href="/products/${n}"><img src="/${n}.jpg"></a>`).join("");
  const getPage = async () => `<html><title>Kitchen | Moth</title><body><main><h1>Kitchen</h1><p>For the table, made slowly.</p>${links}</main></body></html>`;
  const read = await readOldPages("mothpress.example", ["/kitchen"], { getPage, shelves: true });
  assert.deepEqual([read.pages.length, read.shelves[0].name, read.shelves[0].products.length], [0, "Kitchen", 4]);
  const plain = await readOldPages("mothpress.example", ["/kitchen"], { getPage });
  assert.deepEqual([plain.pages.length, plain.shelves], [1, undefined]);
});

test("words are plain and photos large", () => {
  assert.equal(plainText("Caf&eacute; &amp; <b>Co</b>\u200b"), "Café & Co");
  assert.equal(largePhoto("https://static.wixstatic.com/media/a1.png/v1/fit/w_500,h_500,q_90/file.png"), "https://static.wixstatic.com/media/a1.png/v1/fit/w_2000,h_2000,q_90/file.png");
  assert.equal(new URL(largePhoto("https://images.squarespace-cdn.com/c/a.jpg?format=300w")).searchParams.get("format"), "2500w");
  assert.equal(largePhoto("https://files.example/a.jpg?w=5"), "https://files.example/a.jpg?w=5");
});
