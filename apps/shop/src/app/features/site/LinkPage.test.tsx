// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, test, vi } from "vitest";
import { newLinkCard, type LinkCard } from "../../../shared/linkPage";

const site = vi.hoisted(() => ({ settings: { design: {} } as any, books: [] as any[], asked: [] as string[], events: null as any, weeks: null as any, joined: [] as string[], hold: null as Promise<unknown> | null, free: (() => {}) as (v?: unknown) => void }));
vi.mock("./useSiteData", () => ({ useSiteData: () => ({ settings: site.settings, pages: [], books: site.books, loading: false }) }));
vi.mock("../../CurrencyContext", () => ({ useCurrency: () => ({ formatPrice: (n: number) => `$${n}` }) }));
vi.mock("./StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("./bookTimeAsk", () => ({
  askBooking: async (action: string) => {
    site.asked.push(action);
    if (site.hold) await site.hold;
    return action === "bookingInfo"
      ? { on: true, zone: "America/New_York", currency: "CAD", today: "2026-12-26", services: [{ id: "cut", name: "Haircut", minutes: 45, priceMinor: 4500 }, { id: "colour", name: "Colour", minutes: 90, priceMinor: 9000 }] }
      : action === "bookingNextAvailableBatch"
        ? { on: true, nextByService: { cut: { day: "2026-12-26", start: "2026-12-26T18:00:00Z" }, colour: { day: "2026-12-27", start: "2026-12-27T21:30:00Z" } } }
        : { ok: true };
  },
}));
vi.mock("./eventsAsk", () => ({ askEvents: async () => { site.asked.push("events"); if (!site.events) throw new Error("offline"); return site.events; } }));
vi.mock("./classesAsk", () => ({ askTimetable: async () => { site.asked.push("classes"); return site.weeks; } }));
vi.mock("./newsletterSignup", () => ({ isEmailAddress: (e: string) => e.includes("@"), subscribeNewsletter: async (email: string, source: string) => { site.joined.push(`${email} ${source}`); } }));
const counted = vi.hoisted(() => ({ visits: 0, taps: [] as string[] }));
vi.mock("../../lib/linkPageTap", () => ({ countLinkVisit: () => { counted.visits += 1; }, countLinkTap: (id: string) => { counted.taps.push(id); } }));
import LinkPage from "./LinkPage";
import { endPrerenderedHandoff, keepPrerenderedPage } from "../../lib/prerenderedPage";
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

const soon = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const ticket = (more = {}) => ({ id: "g", name: "General", priceMinor: 1500, maxPerOrder: 10, left: 10, soldOut: false, ...more });
const event = (id: string, days: number, tickets = [ticket()], more = {}) => ({ id, title: `Event ${id}`, start: soon(days), online: false, open: true, cancelled: false, tickets, ...more });

test("events: the next ones on sale with what's left; sold out, called off and past ones leave", async () => {
  site.events = { on: true, zone: "America/New_York", currency: "CAD", events: [event("later", 9), event("next", 2, [ticket({ left: 3 })]), event("full", 3, [ticket({ left: 0, soldOut: true })]), event("off", 4, undefined, { cancelled: true }), event("past", -1)] };
  const host = await show({ eventsLive: true, ...withCards(newLinkCard("events")) });
  expect([...host.querySelectorAll(".fm-lp-row")].map((a) => a.getAttribute("href"))).toEqual(["/events?event=next", "/events?event=later"]);
  expect(host.textContent).toContain("3 left");
  // Ten is only the most one order may hold, never a count of what's left.
  expect(host.textContent).not.toContain("10 left");
});

test("a card for one event says its day and leaves when it is full; if the shop can't answer, the link still works", async () => {
  const cards = { eventsLive: true, ...withCards(newLinkCard("top", [], { to: "/events?event=next" })) };
  site.events = { on: true, currency: "CAD", events: [event("next", 2)] };
  expect((await show(cards)).textContent).toContain("Event next");
  site.events = { on: true, currency: "CAD", events: [event("next", 2, [ticket({ left: 0, soldOut: true })])] };
  expect((await show(cards)).querySelector(".fm-lp-top")).toBeNull();
  site.events = null;
  expect((await show(cards)).querySelector('.fm-lp-top[href="/events?event=next"]')).toBeTruthy();
});

test("classes: next dates with places, never a full one, and nothing is asked while the shop has none", async () => {
  site.weeks = { on: true, zone: "America/New_York", currency: "CAD", classes: [{ id: "wheel", name: "Wheel", minutes: 60, priceMinor: 3500, places: 8 }], courses: [],
    sessions: [{ classId: "wheel", day: "2026-12-30", start: soon(1), left: 0 }, { classId: "wheel", day: "2026-12-31", start: soon(2), left: 1 }] };
  const host = await show({ classesLive: true, ...withCards(newLinkCard("classes")) });
  expect([...host.querySelectorAll(".fm-lp-row")].map((a) => a.getAttribute("href"))).toEqual(["/book?service=wheel&day=2026-12-31"]);
  expect(host.textContent).toContain("Last place");
  await show(withCards(newLinkCard("classes"), newLinkCard("events")));
  expect(site.asked).toEqual([]);
});

test("a card waits for its first day and goes after its last", async () => {
  const host = await show(withCards(newLinkCard("text", [], { title: "Not yet", from: soon(3).slice(0, 10) }), newLinkCard("text", ["text-1"], { title: "Over", until: soon(-3).slice(0, 10) }), newLinkCard("text", ["text-1", "text-2"], { title: "Now", from: soon(-3).slice(0, 10), until: soon(3).slice(0, 10) })));
  expect(host.querySelector("main")!.textContent).toContain("Now");
  expect(host.textContent).not.toMatch(/Not yet|Over/);
});

test("email sign-up joins the newsletter from here, and goes when the shop's newsletter is off", async () => {
  const cards = withCards(newLinkCard("signup", [], { title: "Stay close" }));
  const host = await show(cards), input = host.querySelector("input")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "ada@example.com"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  document.body.append(host);
  await act(async () => { host.querySelector("form")!.requestSubmit(); });
  expect(site.joined).toEqual(["ada@example.com link-page"]);
  expect(host.querySelector('[role="status"]')).toBeTruthy();
  expect((await show({ ...cards, featuresOff: ["newsletter"] })).textContent).not.toContain("Stay close");
});

test("counts a visit, and a tap on a card but not on its words", async () => {
  counted.visits = 0; counted.taps.length = 0;
  const link = newLinkCard("link", [], { title: "Our film", to: "https://example.com/film" });
  const host = await show(withCards(link, newLinkCard("text", [link.id], { title: "About us", text: "Made by hand." })));
  expect(counted.visits).toBe(1);
  const to = host.querySelector<HTMLAnchorElement>('a[href="https://example.com/film"]')!;
  to.addEventListener("click", (e) => e.preventDefault());
  await act(async () => { to.click(); [...host.querySelectorAll<HTMLElement>("[data-cards]")][1].querySelector<HTMLElement>("p, h2, h3")!.click(); });
  expect(counted.taps).toEqual([link.id]);
});

test("says when a drawn copy may be taken, and until which day it holds", async () => {
  const host = await show(withCards(newLinkCard("products"), { ...newLinkCard("text"), title: "Boxing week", until: "2999-12-31" }), [mug]);
  expect(host.querySelector('[data-links="ready"][data-links-until="2999-12-31"] main h1')).toBeTruthy();
  site.events = null;
  const half = await show({ eventsLive: true, ...withCards(newLinkCard("events"), newLinkCard("link", [], { to: "/" })) });
  expect(half.querySelector("main h1")).toBeTruthy();
  expect(half.querySelector("[data-links]")).toBeNull();
});

test("a drawn copy stays up until the answers are in; its links open in the page, and a started email is kept", async () => {
  window.history.replaceState(null, "", "/links");
  const root = document.createElement("div");
  root.innerHTML = '<main data-cards="services-1"><a href="/">Shop</a><form class="fm-lp-form"><input></form></main>';
  root.querySelector("input")!.value = "ana@exa";
  keepPrerenderedPage(root);
  site.settings = { design: {}, bookingsLive: true, ...withCards(newLinkCard("services"), newLinkCard("signup")) };
  counted.taps.length = 0;
  const page = () => { const host = document.createElement("div"); document.body.append(host); return host; };
  const draw = async (host: HTMLElement) => act(async () => createRoot(host).render(<MemoryRouter initialEntries={["/links"]}><Routes><Route path="/links" element={<LinkPage />} /><Route path="/" element={<p>Front page</p>} /></Routes></MemoryRouter>));
  site.hold = new Promise((done) => { site.free = done; });
  const tapped = page();
  await draw(tapped);
  expect(tapped.querySelector("h1")).toBeNull();
  await act(async () => { tapped.querySelector("a")!.click(); });
  expect([tapped.textContent, ...counted.taps]).toEqual(["Front page", "services-1"]);
  const waited = page();
  await draw(waited);
  await act(async () => { site.free(); await new Promise((done) => setTimeout(done, 0)); });
  expect(waited.querySelector("h1")).toBeTruthy();
  expect(waited.querySelector<HTMLInputElement>(".fm-lp-form input")!.value).toBe("ana@exa");
  expect(waited.querySelector("form")!.getAttribute("method")).toBe("dialog");
  endPrerenderedHandoff();
});
