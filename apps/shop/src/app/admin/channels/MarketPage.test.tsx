// @vitest-environment jsdom
// The eBay page against a pretend server: listing asks for every detail first, a refusal stays on screen in eBay's words,
// taking off asks first, and a price that isn't a number is never sent.
import { act, createElement as h, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MarketStatus } from "./market";

const api = vi.hoisted(() => ({ marketplaces: vi.fn() }));
vi.mock("../api", () => ({ adminApi: api }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { MarketPage } = await import("./MarketPage");
const { marketById } = await import("./market");
const { channelSales } = await import("./channelSales");
const { ToastProvider } = await import("../riso/components");

const BOOKS = [
  { id: "mug", title: "Blue mug", kind: "other", status: "published", retailPrice: 25, photoUrl: "https://img.example/m.jpg" },
  { id: "bowl", title: "Bowl", kind: "other", status: "published", retailPrice: 40, photoUrl: "https://img.example/b.jpg" },
  { id: "pdf", title: "Pattern", kind: "ebook", status: "published", retailPrice: 5 },
];
const listing = (id: string, title: string) => ({ productId: id, place: "ebay", title, state: "on", url: "https://market.example/1", problem: null, condition: "new", categoryId: "1", categoryName: "Mugs", details: {}, lines: [{ variantId: "", price: 28, quantity: 3 }], listedAt: null, changedAt: null });
const EBAY = { network: "ebay", name: "eBay", available: true, connected: true, problem: null, accountName: "moth", places: [], catalog: null } as any;

let root: Root | null = null;
let answers: Record<string, (args: any) => any>;
beforeEach(() => {
  answers = {
    ready: () => ({ state: "ready", link: "https://market.example", policies: {} }),
    prepare: (a) => ({ categories: [{ id: "1", name: "Mugs", path: "Home" }], categoryId: a.categoryId || "1", title: "Bowl", photos: 1, lines: [{ variantId: "", name: "", price: 44.8, quantity: 2 }], asks: [{ name: "Brand", own: true, values: [], value: "Moth" }, { name: "Type", own: false, values: ["Bowl", "Mug"], value: "" }] }),
    list: (a) => ({ listing: listing(a.productId, "Bowl") }), end: (a) => ({ ended: a.productIds }), markup: (a) => ({ markup: a.percent }),
  };
  api.marketplaces.mockImplementation(async (step: string, args: any) => answers[step](args));
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };
const text = () => document.body.textContent || "";
const press = async (label: string) => {
  const b = [...document.querySelectorAll<HTMLElement>("button, [role=menuitem], [role=tab]")].filter((x) => x.textContent?.trim() === label || x.getAttribute("aria-label") === label).pop();
  if (!b) throw new Error(`no ${label}: ${text()}`);
  await act(async () => { b.click(); }); await flush();
};
const sent = (step: string) => api.marketplaces.mock.calls.filter(([s]) => s === step).map(([, a]) => a);
const set = async (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true })); }); await flush();
};
const field = (label: string) => { const l = [...document.querySelectorAll("label")].find((x) => x.textContent?.trim().startsWith(label))!; return (l.control || document.getElementById(l.htmlFor)) as HTMLInputElement; };

async function open(over: any = {}) {
  const first: MarketStatus = { enabled: true, places: [{ place: "ebay", name: "eBay", markup: 12, problem: null, checkedAt: null, untold: 0 }], listings: [listing("mug", "Blue mug")] as any };
  function Page() {
    const [status, setStatus] = useState<any>(first);
    return h(MarketPage, { market: marketById("ebay")!, network: EBAY, status, onStatus: setStatus, onRetry: vi.fn(), sales: channelSales([], []), onSalesRetry: vi.fn(), orders: [], books: BOOKS, price: (n: number) => `$${n.toFixed(2)}`,
      busy: null, notice: null, onBack: vi.fn(), onOpenBook: vi.fn(), onConnect: vi.fn(), onDisconnect: vi.fn(), ...over });
  }
  const div = document.body.appendChild(document.createElement("div"));
  root = createRoot(div);
  await act(async () => { root!.render(h(ToastProvider, null, h(Page))); }); await flush();
}
const pickBowl = async () => {
  await press("Not listed1");
  await act(async () => { (document.querySelector(".mk-rows input") as HTMLInputElement).click(); }); await flush();
  await press("List 1 product");
};

describe("the eBay page", () => {
  it("shows what is listed, what isn't, and what can't go there with the reason", async () => {
    await open();
    expect(text()).toContain("Blue mug"); expect(text()).toContain("$28.00"); expect(text()).toContain("+12%");
    await press("Can't go there1");
    expect(text()).toContain("It's a download");
  });
  it("won't list until every detail is filled in, then sends them and shows it as listed", async () => {
    await open(); await pickBowl();
    await press("List it");
    expect(sent("list")).toEqual([]); expect(text()).toContain("Fill this in");
    await set(field("Type"), "Bowl"); await press("List it");
    expect(sent("list")).toEqual([{ place: "ebay", productId: "bowl", condition: "new", categoryId: "1", categoryName: "Mugs", details: { Brand: "Moth", Type: "Bowl" } }]);
    expect(document.querySelectorAll(".mk-rows > li")).toHaveLength(2);
  });
  it("keeps the window open with eBay's own words when it says no", async () => {
    answers.list = () => { throw new Error("eBay said: The photo is too small."); };
    await open(); await pickBowl(); await set(field("Type"), "Bowl"); await press("List it");
    expect(document.querySelector("[role=dialog] [role=alert]")?.textContent).toBe("It wasn't listed. eBay said: The photo is too small.");
    expect(field("Type").value).toBe("Bowl");
  });
  it("asks before taking something off", async () => {
    await open();
    await press("More for Blue mug"); await press("Take it off eBay");
    expect(sent("end")).toEqual([]); expect(text()).toContain("stays for sale on your website");
    await press("Take it off");
    expect(sent("end")).toEqual([{ place: "ebay", productIds: ["mug"] }]);
  });
  it("never sends a price change that isn't a number from 0 to 200", async () => {
    await open(); await press("Change");
    await set(field("Add to every price"), "900"); await press("Save");
    expect(sent("markup")).toEqual([]); expect(text()).toContain("Pick a number from 0 to 200");
    await set(field("Add to every price"), "15"); await press("Save");
    expect(sent("markup")).toEqual([{ place: "ebay", percent: 15 }]);
  });
  it("says what a lost connection means and offers to connect again", async () => {
    await open({ network: { ...EBAY, connected: false, problem: "lost" } });
    expect(text()).toContain("Your listings are still up there"); expect(text()).toContain("Connect again");
    expect(api.marketplaces).not.toHaveBeenCalled();
  });
});
