import { describe, expect, it } from "vitest";
import { bookCreators } from "../../lib/bookSeo";
import { aiWrote, withAiWords } from "../../../shared/aiWords";
import { PRODUCT_KINDS, productKind } from "../../../shared/productOptions";
// @ts-ignore - plain ESM shared with the build script
import { apparelAudience, creatorNames, gtinOf, kindOf, merchantFeedItems, merchantFeedXml, shelfFeedXml, shelfItems, shelfSettings, releaseArrived as feedRelease, stockOf, bundleStock, unitPrice, preorderDate, wasPrice as feedWasPrice } from "./merchantFeed.mjs";
import { wasPrice as shopWasPrice } from "./displayPrice";
// @ts-ignore - plain ESM build helper
import { releaseArrived as buildRelease } from "../../../../scripts/publicStorefrontData.mjs";
// @ts-ignore - CommonJS server modules
import * as priceMod from "../../../../functions/catalogPrice.js";
// @ts-ignore
import * as preMod from "../../../../functions/shared/preorder.js";
// @ts-ignore
import * as promoMod from "../../../../functions/shared/promotions.js";
const server: any = { ...((priceMod as any).default ?? priceMod), ...((preMod as any).default ?? preMod), ...((promoMod as any).default ?? promoMod) };

// 2026-10-08 noon in Toronto.
const now = new Date("2026-10-08T16:00:00Z");
const SITE = "https://shop.test/sub";
const photo = (n: string) => [{ url: `https://img.test/${n}.jpg` }, { url: `https://img.test/${n}-back.jpg` }];

const catalog: any[] = [
  { id: "a", title: "Salt Hours", subtitle: "Zoe Moss", description: "<p>Poems &amp; tides</p>", isbn: "978-0-306-40615-7", retailPrice: 24, trackInventory: true, stockLevel: 3, photos: photo("a"), categories: ["Poetry"], publisher: "Moth Press" },
  { id: "b", title: "Sold Out", retailPrice: 10, trackInventory: true, stockLevel: 0, photos: photo("b") },
  { id: "c", title: "Backorder", retailPrice: 10, trackInventory: true, allowBackorder: true, stockLevel: 0, photos: photo("c") },
  { id: "d", title: "Sale", retailPrice: 30, isOnSale: true, salePrice: 20, saleStartsAt: "2026-10-01", saleEndsAt: "2026-12-31", photos: photo("d") },
  { id: "e", title: "Pre", retailPrice: 15, preorder: true, publishDate: "2026-11-12", trackInventory: true, stockLevel: 5, photos: photo("e") },
  { id: "f", title: "Editions", retailPrice: 0, trackInventory: true, photos: photo("f"), variants: [{ id: "pb", name: "Paperback", price: 18, stock: 2, isbn: "9781234567897" }, { id: "hc", name: "Hardcover", price: "", stock: 4 }] },
  { id: "g", title: "Draft", status: "draft", retailPrice: 10, photos: photo("g") },
  { id: "h", title: "Later", scheduleDate: "2026-10-09", retailPrice: 10, photos: photo("h") },
  { id: "i", title: "No photo", retailPrice: 10 },
  { id: "j", title: "Gift card", productType: "giftCard", retailPrice: 25, photos: photo("j") },
  { id: "k", title: "Hidden", seoNoindex: true, retailPrice: 10, photos: photo("k") },
  { id: "l", title: "Box set", retailPrice: 50, bundleItems: [{ bookId: "a", quantity: 2 }, { bookId: "b" }], photos: photo("l") },
  { id: "m", title: "E-book", format: "EPUB", retailPrice: 9, photos: photo("m") },
];

describe("merchant feed rules match checkout", () => {
  it("prices, pre-orders and stock follow the server modules", () => {
    for (const book of catalog) {
      const variants = book.variants?.length ? book.variants : [null];
      for (const v of variants) {
        const a = unitPrice(book, v, now), b = server.catalogUnitPrice(book, v, now);
        expect(Number.isNaN(a) ? "NaN" : a).toEqual(Number.isNaN(b) ? "NaN" : b);
      }
      expect(preorderDate(book, now) !== null).toBe(server.preorderActive(book, now));
    }
    const get = (id: string) => catalog.find(b => b.id === id);
    expect(bundleStock(catalog[11], get)).toBe(server.bundleAvailable(catalog[11], get));
    expect(stockOf(catalog[0])).toBe(3);
    expect(stockOf(catalog[2])).toBe(Infinity);
  });
  it("release dates follow the build's rule", () => {
    for (const d of ["", "2026-10-08", "2026-10-09", "2026-10-08T17:00:00Z", "2026-10-08T15:00:00Z"]) {
      expect(feedRelease(d, now)).toBe(buildRelease(d, now.toISOString()));
    }
  });
});

describe("merchantFeedItems", () => {
  const { items, skipped } = merchantFeedItems(SITE, catalog, { now, shopName: "Your Press" });
  const byId = Object.fromEntries(items.map((i: any) => [i.id, i]));

  it("lists only books shoppers can buy today", () => {
    expect(Object.keys(byId).sort()).toEqual(["a", "b", "c", "d", "e", "f_pb", "l", "m"]);
    expect(skipped.map((s: any) => s.reason)).toEqual(expect.arrayContaining(["This edition has no price", "No photo (Google requires one)", expect.stringMatching(/Hidden/)]));
  });

  it("describes a book the way Google expects", () => {
    expect(byId.a).toMatchObject({
      title: "Salt Hours by Zoe Moss", creators: ["Zoe Moss"], description: "Poems & tides", link: `${SITE}/books/salt-hours`, image: "https://img.test/a.jpg",
      additionalImages: ["https://img.test/a-back.jpg"], price: "24.00 CAD", availability: "in_stock", gtin: "9780306406157",
      brand: "Moth Press", productType: "Poetry", googleCategory: "Media > Books > Print Books", condition: "new",
    });
    expect(byId.m.googleCategory).toBe("Media > Books > E-books");
    expect(byId.b.availability).toBe("out_of_stock");
    expect(byId.c.availability).toBe("backorder");
    expect(byId.e).toMatchObject({ availability: "preorder", availabilityDate: "2026-11-12T00:00-05:00" });
    expect(byId.d).toMatchObject({ price: "30.00 CAD", salePrice: "20.00 CAD", saleDates: "2026-10-01T00:00-04:00/2026-12-31T23:59-05:00" });
    expect(byId.f_pb).toMatchObject({ groupId: "f", title: "Editions – Paperback", price: "18.00 CAD", gtin: "9781234567897", availability: "in_stock" });
    expect(byId.l).toMatchObject({ bundle: true, availability: "out_of_stock" });
  });

  it("writes valid, escaped RSS", () => {
    const xml = merchantFeedXml(SITE, [{ ...byId.a, title: "A & B <\u0001>" }, byId.b], { shopName: "Shop" });
    expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
    expect(xml).toContain("<title>A &amp; B &lt;&gt;</title>");
    expect(xml).toContain("<g:gtin>9780306406157</g:gtin>");
    expect(xml).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(merchantFeedXml(SITE, [], { shopName: "Shop" })).toContain("<channel>");
  });

  it("tells Google which words an AI wrote, and stops once the owner rewrites them", () => {
    const book = { ...catalog.find((b: any) => b.id === "a"), metaDescription: "", description: "Poems about tides." } as any;
    book.aiWords = withAiWords(null, { description: book.description });
    const made = (b: any) => merchantFeedXml(SITE, merchantFeedItems(SITE, [b], { now, aiWrote }).items);
    const xml = made(book);
    expect(xml).toContain("<g:structured_description><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>Poems about tides.</g:content></g:structured_description>");
    // Google reads the plain one when both are there.
    expect(xml).not.toContain("<description>Poems");
    expect(xml).toContain("<title>Salt Hours by Zoe Moss</title>");
    expect(made({ ...book, description: "My own words." })).toContain("<description>My own words.</description>");
    // The words Google gets are the search description where there is one.
    expect(made({ ...book, metaDescription: "Mine." })).toContain("<description>Mine.</description>");
  });
});

describe("artist names in the feed", () => {
  it("credits people the same way as the book page", () => {
    for (const book of [
      { subtitle: "Ian Willms" }, { subtitle: "A <b>One</b> &amp; B Two; C" }, { subtitle: "Various artists" },
      { subtitle: "Subverso Magazines x Your Press" }, { authorName: "Legacy Name" }, { subtitle: "Ann and Bo + Cy" }, {},
    ]) expect(creatorNames(book)).toEqual(bookCreators(book as any));
  });
  it("puts the artist in the title once and lists them as Author", () => {
    const books = [
      { id: "h", title: "The Hound", subtitle: "Ian Willms", retailPrice: 60, photos: [{ url: "https://img.test/h.jpg" }] },
      { id: "o", title: "Ian Willms: Notes", subtitle: "Ian Willms", retailPrice: 10, photos: [{ url: "https://img.test/o.jpg" }] },
      { id: "v", title: "Collections #1", subtitle: "Various artists", retailPrice: 10, photos: [{ url: "https://img.test/v.jpg" }] },
    ];
    const { items } = merchantFeedItems("https://shop.test", books, { now: new Date("2026-10-18T12:00:00Z") });
    expect(items.map((i: any) => i.title)).toEqual(["The Hound by Ian Willms", "Ian Willms: Notes", "Collections #1"]);
    const xml = merchantFeedXml("https://shop.test", items);
    expect(xml).toContain("<g:product_detail><g:section_name>Book</g:section_name><g:attribute_name>Author</g:attribute_name><g:attribute_value>Ian Willms</g:attribute_value></g:product_detail>");
    expect(xml.match(/<g:product_detail>/g)).toHaveLength(2);
  });
});

describe("products beyond books (plan 10.21)", () => {
  const shirt = {
    id: "s", title: "Linen Shirt", subtitle: "Spring run", retailPrice: 0, kind: "clothing", trackInventory: true, photos: photo("s"), categories: ["Shirts"],
    options: [{ name: "Size", values: ["M", "L"] }, { name: "Colour", values: ["Black"] }], googleGender: "female",
    variants: [
      { id: "m", name: "M / Black", price: 60, stock: 3, options: { Size: "M", Colour: "Black" }, barcode: "036000291452" },
      { id: "l", name: "L / Black", price: 60, stock: 0, options: { Size: "L", Colour: "Black" } },
    ],
  };
  const ring = { id: "r", title: "Silver Ring", retailPrice: 90, kind: "jewelry", trackInventory: true, stockLevel: 2, photos: photo("r") };
  const gadget = { id: "g", title: "Gadget", retailPrice: 5, kind: "other", photos: photo("g") };
  const book = { id: "b", title: "Salt Hours", subtitle: "Zoe Moss", isbn: "978-0-306-40615-7", retailPrice: 24, photos: photo("b") };
  const { items } = merchantFeedItems("https://shop.test", [shirt, ring, gadget, book], { now });
  const byId = Object.fromEntries(items.map((i: any) => [i.id, i]));

  it("lists each size as its own line under one group, with size, colour, barcode, gender and age group", () => {
    expect(byId.s_m).toMatchObject({ groupId: "s", title: "Linen Shirt – M / Black", size: "M", color: "Black", gender: "female", ageGroup: "adult", gtin: "036000291452", availability: "in_stock", googleCategory: "Apparel & Accessories > Clothing", creators: [] });
    expect(byId.s_l).toMatchObject({ groupId: "s", size: "L", availability: "out_of_stock", gtin: "" });
    const xml = merchantFeedXml("https://shop.test", items);
    expect(xml).toContain("<g:size>M</g:size>");
    expect(xml).toContain("<g:color>Black</g:color>");
    expect(xml).toContain("<g:gender>female</g:gender>");
    expect(xml).toContain("<g:age_group>adult</g:age_group>");
    expect(xml.match(/<g:item_group_id>s<\/g:item_group_id>/g)).toHaveLength(2);
    expect(xml.match(/product_detail/g)?.length).toBe(2); // only the book's author line
  });

  it("the kind picks the category; other has none, and an unset audience is unisex adult", () => {
    expect(byId.r.googleCategory).toBe("Apparel & Accessories > Jewelry");
    expect(byId.r.gender).toBeUndefined();
    const { items: made } = merchantFeedItems("https://shop.test", [{ ...ring, material: "Sterling silver" }], { now });
    expect(made[0].material).toBe("Sterling silver");
    expect(byId.g.googleCategory).toBe("");
    expect(merchantFeedXml("https://shop.test", [byId.g])).not.toContain("google_product_category");
    expect(apparelAudience({})).toEqual({ gender: "unisex", ageGroup: "adult" });
    // A product with a type carries its own category; a book keeps the format's.
    const { items: typed } = merchantFeedItems("https://shop.test", [{ ...gadget, googleCategory: "Home & Garden > Decor > Home Fragrances > Candles" }, { ...book, googleCategory: "Ignored" }], { now });
    expect(typed.find((i: any) => i.id === "g").googleCategory).toBe("Home & Garden > Decor > Home Fragrances > Candles");
    expect(typed.find((i: any) => i.id === "b").googleCategory).toBe("Media > Books > Print Books");
    // Typed before types carried a category: the caller's lookup fills it in; a saved category still wins.
    const lookup = { typeCategory: (id: string) => (id === "candles" ? "Candles from the type" : "") };
    const { items: older } = merchantFeedItems("https://shop.test", [{ ...gadget, typeId: "candles" }, { ...gadget, id: "g2", typeId: "candles", googleCategory: "Saved" }], { now, ...lookup });
    expect(older.find((i: any) => i.id === "g").googleCategory).toBe("Candles from the type");
    expect(older.find((i: any) => i.id === "g2").googleCategory).toBe("Saved");
    expect(apparelAudience({ googleGender: "x", googleAgeGroup: "kids" })).toEqual({ gender: "unisex", ageGroup: "kids" });
  });

  it("a book's line is unchanged: its category, ISBN, author and no apparel fields", () => {
    expect(byId.b).toMatchObject({ googleCategory: "Media > Books > Print Books", gtin: "9780306406157", creators: ["Zoe Moss"], title: "Salt Hours by Zoe Moss" });
    for (const key of ["size", "color", "material", "gender", "ageGroup"]) expect(byId.b[key]).toBeUndefined();
    const xml = merchantFeedXml("https://shop.test", [byId.b]);
    expect(xml).toContain("Media &gt; Books &gt; Print Books");
    expect(xml).toContain("books</description>");
    expect(merchantFeedXml("https://shop.test", [byId.s_m])).toContain("products</description>");
  });

  it("GTIN check digits are checked; the kinds agree with the shared rule", () => {
    expect(gtinOf("036000291452")).toBe("036000291452");
    expect(gtinOf("036000291453")).toBe("");
    expect(gtinOf("96385074")).toBe("96385074");
    expect(gtinOf("123")).toBe("");
    for (const kind of [...PRODUCT_KINDS, "nonsense", "", undefined]) expect(kindOf({ kind }), String(kind)).toBe(productKind({ kind }));
  });
});

describe("Google Shopping shows the same honest was-price as the shop (legal review, 3 November 2026)", () => {
  const sale = { id: "w", title: "Raised", retailPrice: 40, isOnSale: true, salePrice: 30, photos: photo("w") };
  const raised = { ...sale, priceHistory: [{ price: 35, until: "2026-10-01T00:00:00Z" }] };
  const inflated = { ...sale, id: "x", priceHistory: [{ price: 25, until: "2026-10-01T00:00:00Z" }] };
  it("lists the 30-day lowest as the price, and claims no sale when the sale price isn't below it", () => {
    const { items } = merchantFeedItems(SITE, [raised, inflated], { now });
    const byId = Object.fromEntries(items.map((item: any) => [item.id, item]));
    expect(byId.w).toMatchObject({ price: "35.00 CAD", salePrice: "30.00 CAD" });
    expect(byId.x).toMatchObject({ price: "30.00 CAD", salePrice: "" });
  });
  it("uses the same rule as the shop pages", () => {
    for (const book of [sale, raised, inflated, { ...sale, saleStartsAt: "2026-09-20", priceHistory: [{ price: 20, until: "2026-09-01T00:00:00Z" }] }]) {
      expect(feedWasPrice(book, now)).toBe(shopWasPrice(book, now));
    }
  });
});

describe("in stock near you: the shelf file", () => {
  const { items } = merchantFeedItems(SITE, catalog, { now });
  it("names only items the shop counts and has on a shelf: no pre-orders, box sets, e-books or uncounted ones", () => {
    const words = Object.fromEntries(shelfItems(items).map((i: any) => [i.title.split(" by ")[0], i.shelf]));
    expect(words).toEqual({ "Salt Hours": "in_stock", "Sold Out": "out_of_stock", Backorder: "out_of_stock", "Editions – Paperback": "limited_availability" });
  });
  it("is empty while off or without a usable code, and carries no copy counts or prices", () => {
    expect(shelfFeedXml(SITE, items, undefined)).toBe("");
    expect(shelfFeedXml(SITE, items, { on: true, code: "not a code!" })).toBe("");
    const xml = shelfFeedXml(SITE, items, { on: true, code: " MOTH-1 " }, { shopName: "Moth & Co" });
    expect(xml).toContain("<g:store_code>MOTH-1</g:store_code>");
    expect(xml).toContain("Moth &amp; Co");
    expect(xml).not.toMatch(/g:price|g:quantity/);
  });
  it("reads the saved choice safely", () => {
    expect(shelfSettings({ on: true, code: "", codeDone: true })).toEqual({ on: false, code: "", codeDone: false, locationId: "" });
    expect(shelfSettings({ on: true, code: "MOTH-1", codeDone: true, locationId: "front" })).toEqual({ on: true, code: "MOTH-1", codeDone: true, locationId: "front" });
  });
});
