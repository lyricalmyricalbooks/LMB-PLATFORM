import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "../shopActions.js";
import { fakeDb, resetClock } from "../inventoryLink.fakes.mjs";

class DeleteTransform {}
const NOW = new Date("2026-12-22T15:00:00Z");
let db, actions;
const at = (path) => db.docs[path]?.data;
const tee = () => ({ title: "Press shirt", retailPrice: 30, status: "published", trackInventory: true, stockLevel: 8, variants: [{ id: "s", name: "Small", price: 30, stockLevel: 3, stock: 3 }, { id: "m", name: "Medium", price: 32, stockLevel: 5, stock: 5 }] });
beforeEach(() => {
  resetClock();
  db = fakeDb({
    "books/a": { title: "Cedar candle", retailPrice: 20, stockLevel: 8, trackInventory: true, status: "published", tags: ["Winter"], isbn: "978", photos: [{ id: "p1", url: "x" }] },
    "books/a/private/admin": { costPrice: 9, digitalFilePath: "secret.pdf" },
    "books/b": { title: "Fig candle", retailPrice: 22, status: "published" },
    "books/tee": tee(),
    "books/print": { title: "Print", retailPrice: 20, status: "published", trackInventory: true, stockLevel: 0, options: [{ name: "Size", values: ["A4"] }], variants: [{ id: "a4", name: "A4", options: { Size: "A4" }, price: 20, stock: 0, stockLevel: 0 }] },
    "settings/website": { info: { name: "Press" }, design: { categories: ["Prints"] }, collections: [{ id: "g", name: "Gifts", slug: "gifts", productIds: ["b"] }, { id: "auto", name: "New", slug: "new", rules: { any: [] } }] },
  });
  actions = createShopActions({ db, deleted: () => new DeleteTransform(), now: () => NOW });
});
const yes = async (request) => { const plan = await actions.propose(request); return { plan, done: await actions.apply(plan.id), undo: () => actions.undo(plan.id) }; };

describe("collections", () => {
  it("makes one, keeps the rest of the website settings, and Undo takes it out again", async () => {
    const before = structuredClone(at("settings/website"));
    const { plan, undo } = await yes({ action: "collection.create", name: "Prints", products: "a, b" });
    expect(plan.changes[0].show.to).toBe("Cedar candle and Fig candle");
    const made = at("settings/website").collections[2];
    // A category already answers at /prints.
    expect(made).toMatchObject({ name: "Prints", slug: "prints-2", productIds: ["a", "b"], hidden: false });
    expect((await undo()).skipped).toEqual([]);
    expect(at("settings/website")).toEqual(before);
  });
  it("adds and takes out products by name or id, and leaves a self-filling one alone", async () => {
    await yes({ action: "collection.change", collection: "gifts", add: "a", remove: "b" });
    expect(at("settings/website").collections[0].productIds).toEqual(["a"]);
    await expect(actions.propose({ action: "collection.change", collection: "auto", add: "a" })).rejects.toThrow("fills itself");
    await expect(actions.propose({ action: "collection.create", name: "gifts" })).rejects.toThrow("already");
  });
  it("doesn't bring back a collection the owner deleted since", async () => {
    const plan = await actions.propose({ action: "collection.change", collection: "g", add: "a" });
    db.docs["settings/website"].data.collections = [];
    await expect(actions.apply(plan.id)).rejects.toThrow("changed since");
    expect(at("settings/website").collections).toEqual([]);
  });
});

describe("tags, limits, launch days and what goes together", () => {
  it("adds a tag once whatever its capitals", async () => {
    const { plan } = await yes({ action: "product.tags", products: "a,b", add: "winter" });
    expect(plan.changes.map((c) => c.productId)).toEqual(["b"]);
    expect(at("books/b").tags).toEqual(["winter"]);
  });
  it("sets and clears limits", async () => {
    await yes({ action: "product.limits", products: "a", lowAt: "3", perOrder: "2" });
    expect(at("books/a")).toMatchObject({ lowStockAt: 3, maxPerOrder: 2 });
    await yes({ action: "product.limits", products: "a", perOrder: "none" });
    expect("maxPerOrder" in at("books/a")).toBe(false);
    await expect(actions.propose({ action: "product.limits", products: "b", lowAt: "3" })).rejects.toThrow("doesn't count stock");
  });
  it("launches at the shop's own time, and refuses a time gone by", async () => {
    await yes({ action: "product.launch", products: "a", date: "2027-01-15", time: "12:00" });
    expect(at("books/a")).toMatchObject({ comingSoon: true, launchAt: "2027-01-15T17:00:00.000Z" });
    await expect(actions.propose({ action: "product.launch", products: "b", date: "2026-12-22", time: "09:00" })).rejects.toThrow("ahead");
  });
  it("suggests other products beside one, never itself", async () => {
    await yes({ action: "product.goes_with", product: "a", with: "b" });
    expect(at("books/a").relatedBookIds).toEqual(["b"]);
    await expect(actions.propose({ action: "product.goes_with", product: "a", with: "a" })).rejects.toThrow("itself");
  });
});

describe("copies, sizes and photo words", () => {
  it("copies a product hidden, without its photos, number or stock, and keeps the cost out of what is shown", async () => {
    const { plan, done, undo } = await yes({ action: "product.copy", product: "a", name: "Pine candle", price: "24" });
    expect(JSON.stringify([plan, done])).not.toContain("costPrice");
    const [path] = Object.keys(db.docs).filter((p) => /^books\/helper-[^/]+$/.test(p));
    expect(at(path)).toMatchObject({ title: "Pine candle", retailPrice: 24, status: "draft", isbn: "", photos: [], stockLevel: 0 });
    expect(at(`${path}/private/admin`)).toEqual({ costPrice: 9 });
    await undo();
    expect(at(path).status).toBe("archived");
  });
  it("adds an edition beside the ones there, counts the total, and Undo takes it away", async () => {
    const { undo } = await yes({ action: "product.add_choices", product: "tee", option: "Size", values: "Large", price: "34", stock: "4" });
    expect(at("books/tee")).toMatchObject({ stockLevel: 12 });
    expect(at("books/tee").variants[2]).toMatchObject({ name: "Large", price: 34, stockLevel: 4 });
    await undo();
    expect(at("books/tee")).toMatchObject(tee());
    expect(at("books/tee").variants).toHaveLength(2);
  });
  it("adds a value to a product's options, or gives a plain product its first ones", async () => {
    await yes({ action: "product.add_choices", product: "print", option: "size", values: "A3, A2", price: "30" });
    expect(at("books/print").options).toEqual([{ name: "Size", values: ["A4", "A3", "A2"] }]);
    expect(at("books/print").variants.map((v) => [v.name, v.price])).toEqual([["A4", 20], ["A3", 30], ["A2", 30]]);
    await yes({ action: "product.add_choices", product: "b", option: "color", values: "Black,Natural" });
    expect(at("books/b").variants.map((v) => [v.name, v.price])).toEqual([["Black", 22], ["Natural", 22]]);
    // Stock already counted without sizes can't be shared out by guessing.
    await expect(actions.propose({ action: "product.add_choices", product: "a", option: "Size", values: "Large" })).rejects.toThrow("8 in stock");
  });
  it("describes photos on the website and in a page, in Studio's draft too, and only the photo it was shown", async () => {
    const part = (alt) => ({ heroPage: { sections: [{ id: "s1", type: "X", settings: { title: "Studio", imageUrl: "https://p/1", ...(alt ? { imageAlt: alt } : {}), items: [{ id: "b1", photo: "https://p/2" }] } }] } });
    const body = '<p>Hi</p><img src="https://p/3?a=1&amp;b=2"><img alt="Kept" src="https://p/4">';
    await db.collection("settings").doc("website").set({ design: part() });
    await db.collection("themes").doc("workspace").set({ rev: 4, draft: part() });
    await db.collection("pages").doc("about").set({ title: "About", body });
    const at1 = ["heroPage", "sections", "#s1", "settings"];
    const items = [
      { at: at1, photo: "imageUrl", box: "imageAlt", url: "https://p/1", alt: "A kiln", on: "Studio" },
      { at: [...at1, "items", "#b1"], photo: "photo", box: "photoAlt", url: "https://p/2", alt: "Two mugs" },
      { pageId: "about", url: "https://p/3?a=1&b=2", alt: 'A "big" jug' },
    ];
    const plan = await actions.propose({ action: "photo.describe", items });
    expect(plan.summary).toBe("Describe 3 photos");
    expect(plan.changes.filter((c) => !c.twin).map((c) => [c.key, c.product, c.photo])).toEqual([["photo:0", "Studio", "https://p/1"], ["photo:1", "Website", "https://p/2"], ["photo:2", "About", "https://p/3?a=1&b=2"]]);
    await actions.apply(plan.id, "", undefined, [{ key: "photo:0", to: "Our kiln" }, { key: "photo:2" }]);
    expect(at("settings/website").design).toEqual(part("Our kiln"));
    expect(at("themes/workspace")).toMatchObject({ rev: 5, draft: part("Our kiln") });
    expect(at("pages/about").body).toBe('<p>Hi</p><img alt="A &quot;big&quot; jug" src="https://p/3?a=1&amp;b=2"><img alt="Kept" src="https://p/4">');
    await actions.undo(plan.id);
    expect(at("settings/website").design).toEqual(part());
    expect(at("pages/about").body).toBe(body);
    await expect(actions.propose({ action: "photo.describe", items: [{ ...items[0], url: "https://p/other" }] })).rejects.toThrow("isn't on your website");
    await expect(actions.propose({ action: "photo.describe", items: [{ ...items[0], box: "title" }] })).rejects.toThrow("isn't on your website");
  });

  it("writes a photo's description onto that photo only", async () => {
    const { undo } = await yes({ action: "photo.describe", items: [{ productId: "a", photoId: "p1", alt: "A lit candle" }] });
    expect(at("books/a").photos).toEqual([{ id: "p1", url: "x", altText: "A lit candle" }]);
    await undo();
    expect(at("books/a").photos).toEqual([{ id: "p1", url: "x" }]);
  });
});

describe("drafts of words", () => {
  const draft = { action: "post.draft", title: "Winter <3", body: "One.\n\n## Two\nMore & more.", products: "a" };
  it("keeps a post as a draft and shows the words as they were written", async () => {
    const { plan, undo } = await yes(draft);
    expect(plan.make.rows).toContainEqual(["Words", draft.body]);
    const [path] = Object.keys(db.docs).filter((p) => p.startsWith("posts/"));
    expect(at(path)).toMatchObject({ status: "draft", slug: "winter-3", featuredProductIds: ["a"], body: "<p>One.</p>\n<h2>Two</h2>\n<p>More &amp; more.</p>" });
    await undo();
    expect(at(path)).toBeUndefined();
  });
  it("Undo leaves a post the owner has worked on", async () => {
    const { undo } = await yes(draft);
    const [path] = Object.keys(db.docs).filter((p) => p.startsWith("posts/"));
    db.docs[path].data.body = "<p>Mine</p>";
    expect((await undo()).skipped[0].reason).toContain("worked on it");
    expect(at(path).body).toBe("<p>Mine</p>");
  });
  it("opens a product for the owner to publish, and says what is missing", async () => {
    db.docs["books/hid"] = { data: { title: "Salt Roads", status: "draft", retailPrice: 0, description: "" }, version: 1 };
    expect(await actions.open({ action: "product.publish", product: "hid" })).toMatchObject({ tab: "products/hid", rows: [["Product", "Salt Roads"], ["Still missing", "a price and a description"]] });
    expect(at("books/hid").status).toBe("draft");
    await expect(actions.open({ action: "product.publish", product: "a" })).rejects.toThrow("already in your shop");
    await expect(actions.propose({ action: "product.publish", product: "hid" })).rejects.toThrow("finish that one yourself");
  });
  it("opens a written post to publish, and never writes a new one for it", async () => {
    db.docs["posts/p1"] = { data: { title: "Night Walks, a zine", excerpt: "", status: "draft" }, version: 1 };
    const before = JSON.stringify(db.docs);
    expect(await actions.open({ action: "post.publish", post: "zine" })).toMatchObject({ tab: "studio/pages", title: "Publish Night Walks, a zine", prefill: { post: { id: "p1" } } });
    // None or several fit: the list opens and the owner chooses.
    expect(await actions.open({ action: "post.publish", post: "candles" })).toMatchObject({ tab: "studio/pages", rows: [["Look for", "candles"]], prefill: { post: { find: "" } } });
    // A blog post made on Studio's Pages is a page of its own kind; an ordinary page is never taken for one.
    db.docs["pages/g1"] = { data: { title: "Pine news", kind: "post", status: "draft" }, version: 1 };
    db.docs["pages/g2"] = { data: { title: "Pine wholesale", status: "draft" }, version: 1 };
    expect(await actions.open({ action: "post.publish", post: "pine" })).toMatchObject({ title: "Publish Pine news", prefill: { blogPost: { id: "g1" } } });
    delete db.docs["pages/g1"]; delete db.docs["pages/g2"];
    db.docs["posts/p1"].data.status = "published";
    await expect(actions.open({ action: "post.publish", post: "zine" })).rejects.toThrow("already on your website");
    db.docs["posts/p1"].data.status = "draft";
    expect(JSON.stringify(db.docs)).toBe(before);
  });
  it("opens what the owner wants deleted, and deletes nothing itself", async () => {
    db.docs["posts/p1"] = { data: { title: "Old news", status: "published" }, version: 1 };
    const before = JSON.stringify(db.docs), title = at("books/a").title;
    expect(await actions.open({ action: "delete.open", what: "product", which: "a" })).toMatchObject({ tab: "catalog", title: `Delete ${title}`, prefill: { products: { find: title } } });
    expect(await actions.open({ action: "delete.open", what: "post", which: "old news" })).toMatchObject({ tab: "studio/pages", prefill: { post: { find: "Old news" } } });
    await expect(actions.open({ action: "delete.open", what: "collection", which: "nothing" })).rejects.toThrow("no collection called");
    await expect(actions.open({ action: "delete.open", what: "order", which: "1010" })).rejects.toThrow("its own page");
    await expect(actions.propose({ action: "delete.open", what: "product", which: "a" })).rejects.toThrow("finish that one yourself");
    expect(JSON.stringify(db.docs)).toBe(before);
  });
  it("fills in a newsletter for the owner to send, writing nothing", async () => {
    const before = Object.keys(db.docs).length;
    const open = await actions.open({ action: "newsletter.draft", subject: "Two candles", body: "Hello.", products: "a,b" });
    expect(open).toMatchObject({ tab: "newsletter", prefill: { newsletter: { productIds: ["a", "b"] } } });
    // About "the sale": only what is on sale, or named by the owner.
    at("books/a").isOnSale = true;
    const shows = async (asked) => (await actions.open({ action: "newsletter.draft", subject: "The sale", body: "Hello.", products: "a,b", asked })).finish.args.itemIds;
    expect(await shows("Email all my customers about the sale")).toEqual(["a"]);
    expect(await shows(`Email people about the sale and ${at("books/b").title}`)).toEqual(["a", "b"]);
    expect(Object.keys(db.docs)).toHaveLength(before);
    await expect(actions.propose({ action: "newsletter.draft", subject: "x", body: "y" })).rejects.toThrow("finish that one yourself");
  });
});
