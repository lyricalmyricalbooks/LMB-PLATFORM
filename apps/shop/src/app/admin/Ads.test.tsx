// @vitest-environment jsdom
// Marketing › Ads against a pretend ads service: starting asks once and names the most it can cost, a retry reuses the same
// ad, a place that isn't ready can't start, and the list pauses, ends and says when nothing is offered.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ ads: vi.fn(), social: vi.fn(), getAllBooks: vi.fn() }));
const paid = vi.hoisted(() => ({ orders: vi.fn() }));
vi.mock("./api", () => ({ adminApi: api }));
vi.mock("./ordersCache", () => ({ getOrdersCached: paid.orders }));
vi.mock("./channels/usePhotoSides", () => ({ usePhotoSides: () => new Map() }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { Ads } = await import("./Ads");
const { ToastProvider } = await import("./riso/components");
const { leaveSeed } = await import("./ads/adsView");

const GOOGLE = { place: "google", name: "Google", audiences: ["looking"], takesWords: false, maxProducts: 50 };
const BOOKS = [{ id: "nm", slug: "night-moths", title: "Night Moths", retailPrice: 24, stockLevel: 5, status: "published", description: "Poems for the dark, bound by hand.", photos: [{ url: "https://img.example/a.jpg", width: 1200, height: 1200 }] }];
const AD = { adId: "abcdefgh12", place: "google", name: "Night Moths", products: [{ id: "nm", title: "Night Moths" }], words: "", audience: "looking", country: "CA", daily: 10, total: 140, currency: "CAD", start: "2026-12-20", end: "2027-01-02",
  status: "on", pausedBy: null, daysLeft: 10, problem: null, stillRunning: false, days: {}, spent: 0, clicks: 0, shown: 0, figuresAt: null, atHome: "https://ads.example/", createdAt: "2026-12-20T12:00:00Z" };

let root: Root | null = null, world: { status: any; ready: any; start: any };
const onMaking = vi.fn(), onChannels = vi.fn();
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };
const text = () => document.body.textContent || "";
const buttons = (label: string) => [...document.querySelectorAll("button")].filter((b) => (b.getAttribute("aria-label") || b.textContent || "").trim() === label);
const click = async (label: string) => { const b = buttons(label).pop(); if (!b) throw new Error(`no button ${label}: ${text()}`); await act(async () => { b.click(); }); await flush(); };
const type = async (label: string, value: string) => {
  const id = [...document.querySelectorAll("label")].find((l) => l.textContent?.includes(label))!.htmlFor;
  const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
};
const show = async (making = false, closed = false) => {
  const el = document.body.appendChild(document.createElement("div"));
  root = createRoot(el);
  await act(async () => { root!.render(h(ToastProvider, null, h(Ads, { making, closed, onMaking, onChannels, shopName: "Moth Press", settings: {} }))); });
  await flush();
};
const steps = (step: string) => api.ads.mock.calls.filter((c) => c[0] === step);
beforeEach(() => {
  world = { status: { enabled: true, places: [GOOGLE], ads: [AD] }, ready: { state: "ready", currency: "CAD", minDaily: 1, today: "2026-12-24" }, start: () => ({ ad: AD }) };
  api.getAllBooks.mockResolvedValue(BOOKS);
  paid.orders.mockResolvedValue([]);
  api.ads.mockImplementation(async (step: string, args: any) => step === "status" ? world.status : step === "ready" ? world.ready : step === "start" ? world.start() : { ad: { ...AD, status: step === "end" ? "ended" : step === "pause" ? "paused" : "on", pausedBy: step === "pause" ? "owner" : null, adId: args.adId } });
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });

describe("the list", () => {
  it("pauses an ad and offers to start it again", async () => {
    await show();
    await click("Pause Night Moths");
    expect(steps("pause")[0][1]).toEqual({ adId: AD.adId });
    expect(buttons("Start Night Moths")).toHaveLength(1);
  });
  it("ends an ad only after asking", async () => {
    await show();
    await click("More for Night Moths");
    await click("End it");
    expect(steps("end")).toHaveLength(0);
    await click("End it");
    expect(steps("end")).toHaveLength(1);
  });
  it("leaves a sold-out ad to start again by itself", async () => {
    world.status = { ...world.status, ads: [{ ...AD, status: "paused", pausedBy: "soldout" }] };
    await show();
    expect(buttons("Start Night Moths")).toHaveLength(0);
  });
  it("still shows what was spent when the orders can't be read", async () => {
    paid.orders.mockRejectedValue(new Error("offline"));
    await show();
    expect(text()).toContain("Your orders couldn't be read");
    expect(buttons("Pause Night Moths")).toHaveLength(1);
  });
  it("points to Channels while no place takes ads", async () => {
    world.status = { enabled: false, places: [], ads: [] };
    await show();
    await click("Open Channels");
    expect(onChannels).toHaveBeenCalled();
  });
});

describe("a new ad", () => {
  const seeded = async () => { leaveSeed({ place: "google", productIds: ["nm"], daily: 5 }); await show(true); };
  it("names the most it can cost, and starts nothing until that is agreed", async () => {
    await seeded();
    await click("Start the ad");
    expect(text()).toMatch(/up to \S*70/);
    expect(steps("start")).toHaveLength(0);
    await click("Start the ad");
    expect(steps("start")[0][1]).toMatchObject({ place: "google", productIds: ["nm"], daily: 5, total: 70, end: "2027-01-06", audience: "looking", words: "" });
    expect(onMaking).toHaveBeenCalledWith(false);
  });
  it("tries again as the same ad, so a lost answer never makes two", async () => {
    world.start = () => { throw new Error("offline"); };
    await seeded();
    for (let i = 0; i < 2; i++) { await click("Start the ad"); await click("Start the ad"); }
    expect(steps("start")).toHaveLength(2);
    expect(steps("start")[0][1].adId).toBe(steps("start")[1][1].adId);
    expect(onMaking).not.toHaveBeenCalled();
  });
  it("is another ad once anything is changed, so it can't keep the first try's limit", async () => {
    world.start = () => { throw new Error("offline"); };
    await seeded();
    await click("Start the ad"); await click("Start the ad");
    await type("Each day, CAD", "4");
    await click("Start the ad"); await click("Start the ad");
    const [first, second] = steps("start").map((s) => s[1]);
    expect(second.total).toBeLessThan(first.total);
    expect(second.adId).not.toBe(first.adId);
  });
  it("can't start at a place that isn't ready, and says what to do", async () => {
    world.ready = { state: "connect", words: "Connect Google first." };
    await seeded();
    expect((buttons("Start the ad")[0] as HTMLButtonElement).disabled).toBe(true);
    await click("Connect Google");
    expect(onChannels).toHaveBeenCalledWith("google");
  });
  it("shows an ad to visitors only once the shop's own code there is set", async () => {
    world.status.places = [{ place: "meta", name: "Facebook & Instagram", audiences: ["new", "back"], minDays: 2, takesWords: true, maxProducts: 20 }];
    await seeded();
    await type("Who sees it", "back");
    await click("Start the ad");
    expect(text()).toContain("Facebook can't tell who visited yet.");
    expect(steps("start")).toHaveLength(0);
  });
  it("opens the company's sign-in page again when it never said yes to ads", async () => {
    world.status.places = [{ place: "meta", name: "Facebook & Instagram", audiences: ["new"], takesWords: true, maxProducts: 20 }];
    world.ready = { state: "connect", words: "Connect Facebook & Instagram first, and say yes when it asks about ads." };
    api.social.mockRejectedValue(new Error("offline"));
    await seeded();
    await click("Connect Facebook & Instagram");
    expect(api.social).toHaveBeenCalledWith("connect", expect.objectContaining({ network: "meta", returnUrl: expect.stringContaining("#channels/meta") }));
    expect(onChannels).not.toHaveBeenCalled();
    expect(buttons("Connect Facebook & Instagram")).toHaveLength(1);
  });
  it("asks for a product before anything else", async () => {
    await show(true);
    await click("Start the ad");
    expect(text()).toContain("Pick at least one product.");
  });

  it("with Ads off in the control room, a running ad can be paused and ended but no new one can be made", async () => {
    world.status = { ...world.status, ads: [AD] };
    await show(false, true);
    expect(buttons("Make an ad")).toHaveLength(0);
    expect(buttons("Pause Night Moths")).toHaveLength(1);
  });
});
