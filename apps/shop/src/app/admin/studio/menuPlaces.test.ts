// Which menu links lead to a page, collection or product, as the page editor and the admin's cards read them.
import { describe, expect, it } from "vitest";
import { parseStudioLocation, studioHash } from "../../lib/studioLocation";
import { addableFooterLinks, editFooterLink, findFooterLink, footerGroupRows } from "./footerPanel";
import { addableLinks, menuRows } from "./headerPanel";
import { leadsTo, linksTo, menuLines, menuPlaces, menuRowsFor, menuWords, namedKind } from "./menuPlaces";

const pages = [
  { id: "p1", title: "About", slug: "about", status: "published", showInNav: true },
  { id: "p2", title: "Stockists", slug: "stockists", status: "published", showInNav: false, showInFooter: true },
  { id: "p3", title: "Plans", slug: "plans", status: "draft", showInNav: true },
] as any[];
const collections = [{ id: "c1", name: "Staff picks", slug: "staff-picks", productIds: [] }];
const design = {
  categories: [{ id: "mugs", name: "Mugs", showInNav: true }],
  storefront: { catalogLayoutStyle: "modern", navShopLink: "menu" },
  menus: { header: [{ id: "m1", label: "Our picks", type: "url", value: "/collections/staff-picks", children: [{ id: "m2", label: "The blue mug", type: "url", value: "/books/blue-mug" }] }] },
};
const shop = { design, settings: { collections }, pages };
const places = menuPlaces(shop);

describe("the website's menus", () => {
  it("finds the links to one address in both menus, whoever made them", () => {
    expect(menuWords(linksTo(places, "/page/about"))).toBe("In header & footer");
    expect(menuWords(linksTo(places, "/page/stockists"))).toBe("In the footer");
    expect(linksTo(places, "/collections/staff-picks").map((l) => l.key)).toEqual(["menu:m1"]);
    // Under another link, and by a product's older address.
    expect(linksTo(places, "/products/blue-mug").map((l) => l.key)).toEqual(["menu:m2"]);
    expect(linksTo(places, "/collections/mugs").some((l) => l.key === "cat:mugs")).toBe(true);
    expect(linksTo(places, "/page/nowhere")).toEqual([]);
  });

  it("keeps a hidden menu's links and leads to the menu itself, where it can be shown again", () => {
    const hidden = { ...shop, design: { ...design, storefront: { ...design.storefront, hideFooterLinks: true, hideMenuLinks: true } } }, all = menuPlaces(hidden);
    expect(all.length).toBe(places.length);
    expect(menuWords(linksTo(all, "/page/about"))).toBe("Not in menus");
    // Not offered again: it is in there already.
    expect(menuLines(all, "/collections/staff-picks", { offer: true })).toEqual([{ label: "Menu at the top, hidden for now", to: { leftTab: "sections", menu: "top" } }]);
    expect(menuRowsFor(hidden).map((m) => m.links)).toEqual(["Hidden on your website", "Hidden on your website"]);
  });

  it("gives an admin page its lines, and offers the menu at the top only when asked", () => {
    expect(menuLines(places, "/collections/staff-picks", { offer: true })).toEqual([{ label: "Menu at the top, as “Our picks”", to: { leftTab: "sections", menu: "top:/collections/staff-picks" } }]);
    expect(menuLines(places, "/collections/other", { offer: true })[0].label).toBe("Put it in the menu at the top");
    expect(menuLines(places, "/products/other")).toEqual([]);
  });

  it("gives an older footer's links the same key every time, so a link found here opens and changes in its panel", () => {
    const older = { ...design, menus: { footer: [{ id: "footer-page-p1", label: "Our story", type: "page", value: "about" }] } } as any;
    const old = { design: older, settings: {}, pages }, link = linksTo(menuPlaces(old), "/page/about").find((l) => l.at === "bottom" && l.label === "Our story")!;
    expect(findFooterLink(footerGroupRows(older, {}, pages), link.key)?.row.label).toBe("Our story");
    const changed = editFooterLink(older, { settings: {}, pages }, link.key, { label: "About the press" });
    expect(findFooterLink(footerGroupRows(changed, {}, pages), link.key)?.row.label).toBe("About the press");
  });

  it("names each menu's links for Online store, without pages still being written", () => {
    const [top, bottom] = menuRowsFor(shop);
    expect(top.links).toContain("About");
    expect(top.links).not.toContain("Plans");
    expect(bottom.links).toContain("Stockists");
  });

  it("knows what a link leads to", () => {
    const kept = { pages, collections, categories: ["mugs"], productId: (slug: string) => (slug === "blue-mug" ? "b1" : undefined) };
    expect(leadsTo("/page/about#team", kept)).toEqual({ kind: "page", slug: "about" });
    expect(leadsTo("/collections/staff-picks", kept)).toEqual({ kind: "collection", id: "c1" });
    expect(leadsTo("/collections/mugs", kept)).toEqual({ kind: "category" });
    expect(leadsTo("/books/blue-mug", kept)).toEqual({ kind: "product", id: "b1" });
    // A product with no address of its own, or sharing one, is found by its id.
    expect(leadsTo("/products/AbC123", { ...kept, productId: (slug) => (slug === "AbC123" ? slug : undefined) })).toEqual({ kind: "product", id: "AbC123" });
    for (const to of ["/page/gone", "/products/gone", "https://example.com/page/about", "mailto:owner@example.com", "#"]) expect(leadsTo(to, kept)).toBeNull();
  });

  it("offers the shop's own collections in both menus until they are there, and calls them collections", () => {
    const bare = { ...design, menus: {} };
    expect(addableLinks(bare, pages, "Shop", collections).map((l) => l.label)).toContain("Staff picks");
    expect(addableLinks(design, pages, "Shop", collections).map((l) => l.label)).not.toContain("Staff picks");
    expect(addableFooterLinks(bare, { collections }, pages).find((l) => l.label === "Staff picks")?.kind).toBe("Collection");
    const row = menuRows(design, pages, "Shop").find((r) => r.key === "menu:m1")!;
    expect(namedKind(row, collections)).toBe("Collection");
    expect(namedKind(row, [])).toBe("Category");
  });

  it("travels in a link to the designer, and nothing but the shop's own addresses does", () => {
    for (const menu of ["top", "bottom:/page/about", "top:/collections/staff-picks"] as const) expect(parseStudioLocation(studioHash({ menu }))).toMatchObject({ menu, leftTab: "sections" });
    for (const bad of ["left", "top:https://example.com", "top:about", "top:/a b"]) expect(parseStudioLocation(`#designer?m=${encodeURIComponent(bad)}`)?.menu).toBeUndefined();
  });
});
