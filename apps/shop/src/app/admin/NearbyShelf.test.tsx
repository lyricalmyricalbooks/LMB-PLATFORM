// @vitest-environment jsdom
// Settings › Google › In stock near you: switched on only with Google and a counter, saved before Google is asked, and
// switched off at Google too.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
let google: any;
vi.mock("./googleConnect", async (real) => ({ ...(await real<any>()), useGoogleConnect: () => google }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { googleConnectApi } = await import("./googleConnect");
const { adminApi } = await import("./api");
const { NearbyShelf, counters, suggestedCode } = await import("./NearbyShelf");

const place = { id: "front", enabled: true, name: "Counter", price: 0, address: { street: "12 Example Street", city: "Toronto", state: "ON", zip: "", country: "CA" }, hours: "Tue to Sat" };
const settings = (extra: any = {}) => ({ info: { name: "Moth Press" }, localFulfillment: { pickupLocations: [place] }, ...extra });
let root: Root | null = null;
let order: any[];
beforeEach(() => {
  order = [];
  google = { mode: "ready", reload: vi.fn(), status: { connected: true, accountEmail: "owner@example.com", steps: [{ step: "merchantCenter", state: "done" }] } };
  (adminApi as any).getAllBooks = async () => [{ id: "a", title: "Salt Hours", retailPrice: 24, trackInventory: true, stockLevel: 3, photos: [{ url: "https://img.test/a.jpg" }] }];
  (adminApi as any).setShelf = async (s: any) => { order.push(["save", s]); return s; };
  googleConnectApi.shelf = vi.fn(async (on: boolean, done?: boolean) => { order.push(["google", on, done]); return { available: true, file: on, maps: "asked", check: "waiting", problem: "" } as any; });
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
async function mount(s: any, onSaved = vi.fn()) {
  const el = document.createElement("div");
  document.body.append(el);
  root = createRoot(el);
  await act(async () => { root!.render(h(NearbyShelf, { settings: s, onSaved, onBack: () => {} })); });
  return { el, onSaved };
}
const toggle = (el: Element) => el.querySelector<HTMLElement>("[role=switch]")!;
const press = async (word: string) => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim().startsWith(word))!; await act(async () => b.click()); };

describe("In stock near you", () => {
  it("suggests a short code from the shop's name", () => {
    expect(suggestedCode("Moth Press")).toBe("MOTH-PRESS-1");
    expect(suggestedCode("L'Épée & Co. Books")).toBe("LEPEE-CO-1");
    expect(suggestedCode("書店")).toBe("SHOP-1");
  });
  it("counts only places with a street address", () => {
    expect(counters({ localFulfillment: { pickupLocations: [place, { id: "x", address: { street: " " } }, { id: "y" }] } })).toHaveLength(1);
    expect(counters(undefined)).toEqual([]);
  });
  it("can't be switched on without a counter", async () => {
    const { el } = await mount(settings({ localFulfillment: undefined }));
    expect((toggle(el) as HTMLButtonElement).disabled).toBe(true);
    expect(order).toEqual([]);
  });
  it("saves the choice, and asks Google nothing before that", async () => {
    const { el, onSaved } = await mount(settings());
    expect(el.textContent).toContain("1 of 1 item in stock");
    expect(order).toEqual([]);
    await act(async () => toggle(el).click());
    await press("Save");
    expect(order[0]).toEqual(["save", { on: true, code: "MOTH-PRESS-1", codeDone: false, locationId: "front" }]);
    expect(onSaved).toHaveBeenCalled();
  });
  it("while on, asks Google how it's going and names the email to open", async () => {
    const { el } = await mount(settings({ shelf: { on: true, code: "MOTH-1" } }));
    expect(order).toEqual([["google", true, false]]);
    expect(el.textContent).toContain("Google emailed owner@example.com");
  });
  it("switching off saves first, then tells Google; Google not answering doesn't undo it", async () => {
    const { el, onSaved } = await mount(settings({ shelf: { on: true, code: "MOTH-1" } }));
    googleConnectApi.shelf = vi.fn(async () => { throw new Error("down"); });
    await act(async () => toggle(el).click());
    await press("Save");
    expect(googleConnectApi.shelf).toHaveBeenCalledWith(false);
    expect(onSaved.mock.calls[0][0].on).toBe(false);
  });
});
