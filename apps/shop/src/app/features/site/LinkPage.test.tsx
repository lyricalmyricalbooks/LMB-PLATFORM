// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, test, vi } from "vitest";
import { newLinkCard, type LinkCard } from "../../../shared/linkPage";

const site = vi.hoisted(() => ({ settings: { design: {} } as any, books: [] as any[], asked: [] as string[] }));
vi.mock("./useSiteData", () => ({ useSiteData: () => ({ settings: site.settings, pages: [], books: site.books, loading: false }) }));
vi.mock("../../CurrencyContext", () => ({ useCurrency: () => ({ formatPrice: (n: number) => `$${n}` }) }));
vi.mock("./StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("./bookTimeAsk", () => ({
  askBooking: async (action: string) => {
    site.asked.push(action);
    return action === "bookingInfo"
      ? { on: true, zone: "America/New_York", currency: "CAD", today: "2026-12-26", services: [{ id: "cut", name: "Haircut", minutes: 45, priceMinor: 4500 }, { id: "colour", name: "Colour", minutes: 90, priceMinor: 9000 }] }
      : action === "bookingNextAvailableBatch"
        ? { on: true, nextByService: { cut: { day: "2026-12-26", start: "2026-12-26T18:00:00Z" }, colour: { day: "2026-12-27", start: "2026-12-27T21:30:00Z" } } }
        : { ok: true };
  },
}));
import LinkPage from "./LinkPage";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

async function show(settings: any, books: any[] = []) {
  site.settings = { design: {}, ...settings }; site.books = books; site.asked.length = 0;
  const host = document.createElement("div");
  await act(async () => createRoot(host).render(<MemoryRouter initialEntries={["/links"]}><Routes><Route path="/links" element={<LinkPage />} /><Route path="/" element={<p>Front page</p>} /></Routes></MemoryRouter>));
  await act(async () => { await new Promise((done) => setTimeout(done, 0)); });
  return host;
}
const withCards = (...cards: LinkCard[]) => ({ linkPage: { on: true, intro: "", photo: "", layout: "list", cards } });
const mug = { id: "mug", slug: "mug", title: "Stoneware mug", price: 24, stockLevel: 3 };

test("a shop still on the older bookings page keeps it, with free times on the shop's clock", async () => {
  const host = await show({ bookingsLive: true });
  expect(host.textContent).toMatch(/Today 1:00/);
  expect(host.textContent).toMatch(/4:30/);
  expect(host.querySelector('a[href^="/book?service=cut&day=2026-12-26"]')).toBeTruthy();
  expect(host.querySelector(".fm-lp.fm-page main")).toBeTruthy();
});

test("while it is off, a visitor lands on the shop", async () => {
  expect((await show({})).textContent).toBe("Front page");
  expect((await show({ bookingsLive: true, linkPage: { on: false, cards: [] } })).textContent).toBe("Front page");
});

test("offers memberships only while the shop sells them", async () => {
  expect((await show({ bookingsLive: true })).querySelector('a[href="/membership"]')).toBeNull();
  expect((await show({ bookingsLive: true, membershipsLive: true })).querySelector('a[href="/membership"]')).toBeTruthy();
});

test("products say how few are left, and the sold out ones leave", async () => {
  const host = await show(withCards(newLinkCard("products", [], { items: ["gone", "bowl", "mug"] })), [mug, { id: "bowl", slug: "bowl", title: "Bowl", price: 30, stockLevel: 0 }]);
  expect(host.textContent).toContain("Stoneware mug");
  expect(host.textContent).toMatch(/3 left/i);
  expect(host.textContent).not.toContain("Bowl");
  expect(site.asked).toEqual([]);
});

test("a card for a product takes its name and leaves with it", async () => {
  const cards = withCards(newLinkCard("top", [], { to: "/products/mug" }), newLinkCard("products"), newLinkCard("link", [], { to: "https://example.com/film", title: "The film" }));
  const host = await show(cards, [mug]);
  // The big card's product isn't shown again under "New in".
  expect(host.textContent!.match(/Stoneware mug/g)).toHaveLength(1);
  expect(host.querySelector('a[href="https://example.com/film"]')!.getAttribute("rel")).toContain("noopener");
  expect((await show(cards, [])).textContent).not.toContain("Stoneware");
});

test("never an empty page: with nothing left to show, the shop is one tap away", async () => {
  expect((await show(withCards(newLinkCard("products")), [])).querySelectorAll('main .fm-lp-card a[href="/"]')).toHaveLength(1);
});
