import { describe, expect, it } from "vitest";
import { CONNECTIONS, collectionOnWebsite, forProduct, keptIn, orderOnWebsite, pageInDesigner, pageOfPlace, productOnWebsite, shownOnWebsite } from "./connections";
import { SPOTS } from "./helper/goTo";
import { NAV } from "./riso/nav";
import { keysOf } from "./studio/topicSpec";
import { STYLE_TOPICS } from "./studio/styleTopics";
import { parseStudioLocation, studioHash } from "../lib/studioLocation";

const pages = new Set(NAV.flatMap((n) => [n.id, ...(n.children || []).map((c) => `settings/${c.id}`)]));

describe("the admin and the designer, both ways", () => {
  it("names only admin pages that exist", () => {
    for (const c of CONNECTIONS) {
      if (c.place.startsWith("spot/")) expect(SPOTS[c.place.slice(5)], c.place).toBeTruthy();
      expect(pages.has(pageOfPlace(c.place)), c.place).toBe(true);
    }
  });
  it("names only settings that exist, each as a link the designer opens", () => {
    for (const { at } of CONNECTIONS.flatMap((c) => c.shown)) {
      const [group, topic, key] = at.split("/"), spec = STYLE_TOPICS[group]?.find((t) => t.id === topic);
      expect(spec, at).toBeTruthy();
      if (key) expect(keysOf(spec!), at).toContain(key);
      expect(parseStudioLocation(studioHash({ setting: at }))).toEqual({ setting: at, leftTab: "style" });
    }
  });
  it("sends one page of settings to one place", () => {
    const loud = CONNECTIONS.flatMap((c) => c.shown.filter((s) => !s.quiet).map((s) => s.at));
    expect(new Set(loud).size).toBe(loud.length);
  });
  it("points only where most of the settings belong, and only to a page the shop has", () => {
    const yes = () => true;
    expect(keptIn(["productPage/delivery", "productPage/delivery"], yes)?.place).toBe("settings/shipping");
    expect(keptIn(["productPage/delivery", "productPage/layout"], yes)).toBeNull();
    expect(keptIn(["productPage/delivery"], () => false)).toBeNull();
    expect(keptIn([], yes)).toBeNull();
  });
  it("lists where a page shows, its parts together", () => {
    expect(shownOnWebsite("settings/shipping").map((s) => s.at)).toContain("cartDrawer/freeShip");
    expect(shownOnWebsite("settings/general").map((s) => s.at)).toEqual(expect.arrayContaining(["footer/social", "footer/shows", "elements/soon"]));
    expect(shownOnWebsite("team")).toEqual([]);
  });
  it("leads one product to its own page and to what it shows there, each a setting that exists", () => {
    const every = productOnWebsite({ slug: "tee", status: "published", variants: [{}, {}], description: "Soft", isOnSale: true, preorder: true });
    expect(every).toHaveLength(7);
    for (const { label, to } of every) {
      expect(to, label).toMatchObject({ templateId: "productPage", productSlug: "tee" });
      if (to.setting) { const [group, topic] = to.setting.split("/"); expect(STYLE_TOPICS[group]?.some((t) => t.id === topic), to.setting).toBe(true); }
      expect(parseStudioLocation(studioHash(to)), label).toMatchObject(to);
    }
    expect(productOnWebsite({ slug: "tee", status: "published", variants: [{}] }).map((l) => l.label)).toEqual(["This book’s page", "How its photos show", "How its price shows"]);
    expect(productOnWebsite({ slug: "tee", status: "draft" })).toEqual([]);
    expect(productOnWebsite(null)).toEqual([]);
  });
  it("leads an order to the pages its shopper saw, and nowhere when it was never on the website", () => {
    for (const { to, label } of orderOnWebsite({})) expect(parseStudioLocation(studioHash(to)), label).toEqual(to);
    expect(orderOnWebsite({})).toHaveLength(2);
    expect(orderOnWebsite({ source: "import" })).toEqual([]);
    expect(orderOnWebsite({ elsewhere: true })).toEqual([]);
  });
  it("leads one collection to its own page, and nowhere while it is hidden", () => {
    const links = collectionOnWebsite({ slug: "staff-picks", hidden: false });
    for (const { to, label } of links) {
      expect(parseStudioLocation(studioHash(to)), label).toMatchObject(to);
      expect(to, label).toMatchObject({ templateId: "collectionPage", collectionSlug: "staff-picks" });
      if (to.setting) { const [group, topic] = to.setting.split("/"); expect(STYLE_TOPICS[group]?.some((t) => t.id === topic), to.setting).toBe(true); }
    }
    expect(links).toHaveLength(2);
    expect(collectionOnWebsite({ slug: "staff-picks", hidden: true })).toEqual([]);
    expect(collectionOnWebsite(null)).toEqual([]);
  });
  it("opens the product itself while its page is shown", () => {
    const price = keptIn(["productCard/price"], () => true);
    expect(forProduct(price, "b1")).toMatchObject({ place: "products/b1", button: "Open this book" });
    expect(forProduct(price)).toBe(price);
    const shipping = keptIn(["productPage/delivery"], () => true);
    expect(forProduct(shipping, "b1")).toBe(shipping);
    expect(forProduct(null, "b1")).toBeNull();
  });
  it("opens a page as shoppers see it, and a blog post on its words", () => {
    for (const [page, to] of [[{ slug: "about" }, { templateId: "page:about" }], [{ slug: "spring", kind: "post" }, { leftTab: "pages", writing: "spring" }]] as const) {
      expect(pageInDesigner(page)).toEqual(to);
      expect(parseStudioLocation(studioHash(pageInDesigner(page)))).toEqual(to);
    }
    expect(parseStudioLocation("#designer?w=../../x")).toEqual({});
  });
});
