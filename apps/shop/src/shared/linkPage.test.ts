import { describe, expect, it, test } from "vitest";
import { MAX_LINK_CARDS, cardDays, cleanLinkPage, linkAddressFor, linkCardTo, linkPageFrom, linkPageLive, linkPageShown, linkPageUntil, linkedEventId, putOnTop, readLinkInput, starterLinkPage } from "./linkPage";

it("keeps only addresses that are safe to send a shopper to", () => {
  expect(linkCardTo("/products/mug?size=l")).toBe("/products/mug?size=l");
  expect(linkCardTo("https://example.com/a")).toBe("https://example.com/a");
  expect(linkCardTo("mailto:hi@example.com")).toBe("mailto:hi@example.com");
  for (const bad of ["http://example.com", "javascript:alert(1)", "//evil.example", "/admin", "https://bank.example@evil.example/", "https://localhost", "data:text/html,x", ""]) expect(linkCardTo(bad)).toBe("");
});

it("understands what an owner pastes", () => {
  const read = (s: string) => readLinkInput(s, "https://shop.example/");
  expect(read("https://shop.example/collections/new")).toBe("/collections/new");
  expect(read("https://shop.example")).toBe("/");
  expect(read("https://shop.example.evil.example/x")).toBe("https://shop.example.evil.example/x");
  expect(read("example.com/portfolio")).toBe("https://example.com/portfolio");
  expect(read("http://example.com")).toBe("https://example.com/");
  expect(read("hi@example.com")).toBe("mailto:hi@example.com");
  expect(read("+1 555 010 0199")).toBe("tel:+1 555 010 0199");
  expect(read("just words")).toBe("");
});

it("cleans a saved page: unknown cards go, ids stay different, words are cut", () => {
  const page = cleanLinkPage({ on: true, layout: "spiral", intro: "x".repeat(300), cards: [{ id: "a", kind: "link", title: " Hi ", to: "http://x.example" }, { id: "a", kind: "text" }, { kind: "video" }, null] });
  expect(page).toMatchObject({ on: true, layout: "list" });
  expect(page.intro).toHaveLength(200);
  expect(page.cards.map((c) => c.kind)).toEqual(["link", "text"]);
  expect(new Set(page.cards.map((c) => c.id)).size).toBe(2);
  expect(page.cards[0]).toMatchObject({ title: "Hi", to: "" });
  expect(cleanLinkPage(page)).toEqual(page);
});

it("moves the older bookings page over with everything it had", () => {
  const page = linkPageFrom({ bio: "Hair by appointment", featuredServiceIds: ["cut"], showShop: false, showGiftCards: false, showHours: false, customLinks: [{ label: "Portfolio", url: "https://example.com" }] });
  expect(page).toMatchObject({ on: true, intro: "Hair by appointment" });
  expect(page.cards.map((c) => [c.kind, c.title, c.items])).toEqual([["services", "", ["cut"]], ["gifts", "", ["memberships"]], ["link", "Portfolio", []]]);
});

it("shows the owner's page, the older one while bookings are on, or nothing", () => {
  expect(linkPageShown({}, null)).toBeNull();
  expect(linkPageShown({ bookingsLive: true }, undefined)).toBe("loading");
  expect(linkPageShown({ bookingsLive: true }, null)).toMatchObject({ on: true });
  expect(linkPageShown({ bookingsLive: true, linkPage: { on: false } }, null)).toBeNull();
  expect(linkPageShown({ linkPage: { ...starterLinkPage({ products: true, services: false }), on: true } }, null)).toMatchObject({ on: true });
});

it("starts with the shop's own things, off until the owner turns it on", () => {
  expect(starterLinkPage({ products: true, services: false })).toMatchObject({ on: false });
  expect(starterLinkPage({ products: true, services: false }).cards.map((c) => c.kind)).toEqual(["products", "gifts", "link", "social"]);
  expect(starterLinkPage({ products: false, services: true }).cards[0].kind).toBe("services");
});

it("shows a card on its own days, both included", () => {
  const days = { from: "2026-12-27", until: "2026-12-31" };
  expect(["2026-12-26", "2026-12-27", "2026-12-31", "2027-01-01"].map((d) => cardDays(days, d))).toEqual(["soon", "now", "now", "over"]);
  expect(cardDays({ from: "", until: "" }, "2026-12-26")).toBe("now");
  expect(cleanLinkPage({ cards: [{ kind: "text", from: "tomorrow", until: "2026-13-45" }] }).cards[0]).toMatchObject({ from: "", until: "" });
});

it("knows which event a card opens", () => {
  expect(linkedEventId("/events?event=evt-launch")).toBe("evt-launch");
  expect(linkedEventId("/events")).toBe("");
  expect(linkedEventId("/book?event=x")).toBe("");
});

describe("sharing it", () => {
  test("each place has an address of its own", () => {
    expect(linkAddressFor("https://shop.example/", "instagram")).toBe("https://shop.example/links?from=instagram");
    expect(linkAddressFor("https://shop.example")).toBe("https://shop.example/links");
  });
  test("a product put on the page goes first, and what was there stays just below", () => {
    const page = { ...starterLinkPage({ products: true }), on: true };
    const once = putOnTop(page, "/products/mug")!;
    expect(once.cards[0]).toMatchObject({ kind: "top", to: "/products/mug" });
    expect(once.cards).toHaveLength(page.cards.length + 1);
    const twice = putOnTop(once, "/products/bowl")!;
    expect(twice.cards.slice(0, 2).map((c) => [c.kind, c.to])).toEqual([["top", "/products/bowl"], ["link", "/products/mug"]]);
    // Pressing it again, or bringing the first one back, never doubles anything.
    expect(putOnTop(twice, "/books/bowl")!.cards).toHaveLength(twice.cards.length);
    const back = putOnTop(twice, "/books/mug")!;
    expect(back.cards.slice(0, 2).map((c) => c.to)).toEqual(["/books/mug", "/products/bowl"]);
    expect(new Set(back.cards.map((c) => c.id)).size).toBe(back.cards.length);
    expect(cleanLinkPage(back)).toEqual(back);
  });
  test("a full page says no rather than dropping something", () => {
    const full = cleanLinkPage({ on: true, cards: Array.from({ length: MAX_LINK_CARDS }, (_, i) => ({ id: `t-${i}`, kind: "text", title: "x" })) });
    expect(putOnTop(full, "/products/mug")).toBeNull();
  });
});

test("a drawn copy is right until the first card or date that ends, on or off the page yet", () => {
  const card = (more: object) => ({ from: "", until: "", off: false, ...more });
  expect(linkPageUntil([card({})], "2026-12-26")).toBe("");
  expect(linkPageUntil([card({ until: "2026-12-30" }), card({ from: "2026-12-29" })], "2026-12-26")).toBe("2026-12-28");
  expect(linkPageUntil([card({ until: "2026-12-27", off: true }), card({ until: "2026-12-20" })], "2026-12-26", ["2026-12-31", "2026-12-25"])).toBe("2026-12-31");
});
test("a shop has a page before anything is asked: the owner's while it is on, the older bookings one until they save", () => {
  expect([{}, { bookingsLive: true }, { linkPage: { on: true, cards: [] } }, { bookingsLive: true, linkPage: { on: false } }].map(linkPageLive)).toEqual([false, true, true, false]);
});
test("a new page starts with the newest pictured product on top and the shop's own line", () => {
  const page = starterLinkPage({ products: true, top: "/products/mug", intro: "Small-batch\npottery" });
  expect(page.cards[0]).toMatchObject({ kind: "top", to: "/products/mug" });
  expect(page.intro).toBe("Small-batch pottery");
});
