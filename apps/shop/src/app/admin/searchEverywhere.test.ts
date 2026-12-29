import { describe, expect, it } from "vitest";
import { pagesIn } from "./helper/goTo";
import { NAV, adminMenu, menuWithout, sidebarItems, type MenuKind } from "./riso/nav";
import { findPlaces, findPlacesLoosely, searchPlaces } from "./searchEverywhere";
import { adminWordsFor } from "./sells";

const w = adminWordsFor("general" as any);
const places = (off: string[] = [], kind: MenuKind = "shop", combined = true) => {
  const hidden = new Set(off);
  const pages = pagesIn(sidebarItems(NAV, menuWithout(adminMenu(combined, kind), hidden)), { combined, hidden, w });
  return searchPlaces(pages, { combined, services: kind === "services", off, hidden: new Set(), w });
};
const first = (typed: string, from = places()) => findPlaces(from, typed)[0]?.place;

describe("the search box finds pages by everyday words", () => {
  // Each of these found nothing before 26 December 2026.
  it.each([
    ["coupon", "discounts"], ["promo code", "discounts"], ["abandoned cart", "bringBack"], ["linktree", "linkPage"], ["cash register", "stockroom/pos"], ["etsy", "channels"], ["categories", "collections"],
    ["preorder", "catalog"], ["royalties", "stockroom/artists"], ["consignment", "stockroom/consignment"], ["expenses", "stockroom/expenses"], ["receipts", "stockroom/expenses"], ["profit", "stockroom/books"],
    ["payouts", "stockroom/payouts"], ["refund", "orders"], ["low stock", "reorder"], ["stocktake", "inventory"], ["barcode", "catalog"], ["logo", "spot/look"], ["colors", "spot/look"], ["blog", "spot/site-pages"],
    ["quote", "stockroom/quotes"], ["welcome offer", "spot/welcome-offer"], ["gift voucher", "giftCards"], ["appointments", "bookings"], ["tax return", "stockroom/taxcenter"], ["mileage", "stockroom/expenses"],
    ["import", "settings/move"], ["delete account", "settings/close"], ["redirect", "spot/redirects"], ["seo", "searchCheck"], ["coupons", "discounts"], ["wholesale", "trade"], ["loyalty", "points"],
    ["seo title", "searchCheck"], ["meta description", "searchCheck"], ["tips", "giving"],
  ])("%s", (typed, place) => { expect(first(typed)).toBe(place); });

  // What an owner types when they say what they want to do. Each found nothing before 29 December 2026.
  it.each([
    ["close for vacation", "spot/status"], ["add customer", "customers"], ["change my password", "settings/security"], ["change price", "catalog"], ["get paid", "settings/payments"], ["put on sale", "discounts"],
    ["change logo", "spot/look"], ["opening hours", "settings/general"], ["cancel order", "orders"], ["how do I cancel an order?", "orders"], ["print label", "orders"], ["packing slip", "orders"], ["who owes me", "stockroom/invoices"],
    ["how much did i make", "stockroom/books"], ["upload photos", "catalog"], ["write to customer", "customers"], ["craft fair", "stockroom/pos"], ["pay a bill", "stockroom/expenses"], ["discuont", "discounts"],
  ])("%s", (typed, place) => { expect((findPlaces(places(), typed)[0] ?? findPlacesLoosely(places(), typed)[0])?.place).toBe(place); });
  it("still finds nothing for words no page is about", () => {
    expect(findPlacesLoosely(places(), "moth press")).toEqual([]);
    expect(findPlacesLoosely(places(), "change zebra")).toEqual([]);
  });

  it("puts the page's own name first, and names each page once", () => {
    expect(first("orders")).toBe("orders");
    expect(first("shipping")).toBe("settings/shipping");
    expect(findPlaces(places(), "invoice").map((p) => p.label).filter((l) => l === "Invoices")).toHaveLength(1);
  });
  it("doesn't match the middle of a word people didn't mean", () => {
    expect(findPlaces(places(), "ship").map((p) => p.place)).not.toContain("memberships");
  });
  it("opens the switch for something that is off", () => {
    const off = places(["events", "trade"]);
    expect(findPlaces(off, "tickets")[0]).toMatchObject({ label: "Events", where: "Switched off", place: "spot/ways" });
    expect(findPlaces(off, "wholesale")[0]).toMatchObject({ label: "Trade accounts", where: "Switched off", place: "spot/extras" });
  });
  it("offers a services shop no till or stockist, and a shop without the stockroom none of its pages", () => {
    expect(places([], "services").some((p) => /pos|consignment|intel/.test(p.place))).toBe(false);
    expect(places([], "shop", false).some((p) => p.place.startsWith("stockroom/"))).toBe(false);
  });
  it("uses plain words in what it shows", () => {
    expect(places().map((p) => `${p.label} ${p.where}`).join(" ")).not.toMatch(/\b(firebase|webhook|oauth|dns|api|undefined)\b/i);
  });
});
