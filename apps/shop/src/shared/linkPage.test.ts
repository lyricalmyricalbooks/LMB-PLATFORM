import { expect, it } from "vitest";
import { cardDays, cleanLinkPage, linkCardTo, linkPageFrom, linkPageShown, linkedEventId, readLinkInput, starterLinkPage } from "./linkPage";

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
