// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";

const site = vi.hoisted(() => ({ settings: { design: {} } as any }));
vi.mock("./useSiteData", () => ({ useSiteData: () => ({ settings: site.settings, pages: [], books: [], loading: false }) }));
vi.mock("./StoreChrome", () => ({ StoreChrome: ({ children }: any) => children }));
vi.mock("./StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("./bookTimeAsk", () => ({
  askBooking: async (action: string) => action === "bookingInfo"
    ? { on: true, zone: "America/New_York", currency: "CAD", today: "2026-12-26", services: [{ id: "cut", name: "Haircut", minutes: 45, priceMinor: 4500 }, { id: "colour", name: "Colour", minutes: 90, priceMinor: 9000 }] }
    : action === "bookingNextAvailableBatch"
      ? { on: true, openingsToday: 1, nextByService: { cut: { day: "2026-12-26", start: "2026-12-26T18:00:00Z" }, colour: { day: "2026-12-27", start: "2026-12-27T21:30:00Z" } } }
      : { ok: true },
}));
import LinksHub from "./LinksHub";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

async function show(settings: any) {
  site.settings = settings;
  const host = document.createElement("div");
  await act(async () => createRoot(host).render(<MemoryRouter initialEntries={["/links"]}><LinksHub /></MemoryRouter>));
  await act(async () => { await new Promise((done) => setTimeout(done, 0)); });
  return host;
}

test("shows the next free times on the shop's clock instead of failing", async () => {
  const host = await show({ design: {} });
  expect(host.textContent).toMatch(/Today 1:00/);
  expect(host.textContent).toMatch(/4:30/);
  expect(host.querySelector(".fm-track.fm-page main")).toBeTruthy();
});

test("offers memberships only while the shop sells them", async () => {
  expect((await show({ design: {} })).querySelector('a[href="/membership"]')).toBeNull();
  expect((await show({ design: {}, membershipsLive: true })).querySelector('a[href="/membership"]')).toBeTruthy();
});
