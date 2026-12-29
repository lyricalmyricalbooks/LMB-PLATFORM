// @vitest-environment jsdom
// The admin search also finds the inventory app's books (docs/INVENTORY_LINK.md › One search box).
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const opened = vi.hoisted(() => [] as string[]);
vi.mock("../api", () => ({ adminApi: { getAllBooks: vi.fn(async () => [{ id: "w1", title: "Moth Hours", author: "Ana Ruiz" }]) } }));
vi.mock("../ordersCache", () => ({ getOrdersCached: vi.fn(async () => []) }));
vi.mock("../appSwitch", async (real) => ({ ...(await real<any>()), openInventoryApp: (_w: any, url: string) => { opened.push(url); return true; } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { GlobalSearch } = await import("./shellParts");

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; opened.length = 0; });
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const mount = async (props: any) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(GlobalSearch, { destinations: [], onOpenBook: () => {}, ...props })));
  await flush();
};
const options = () => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent || "");

describe("admin search across the apps", () => {
  // First: the catalog is read once per page, so this must run before the others load it.
  it("shows no app rows while the website's own books are still loading, so Enter can't jump to the app", async () => {
    const { adminApi } = await import("../api");
    let fail: (e: Error) => void = () => {};
    (adminApi.getAllBooks as any).mockImplementationOnce(() => new Promise((_ok, no) => { fail = no; }));
    await mount({ appConnected: true, appBooks: [{ id: "moth-app", title: "Moth Hours", author: "", isbn: "" }], request: { q: "zz", n: 1 } });
    expect(document.body.textContent).toContain("Loading…");
    expect(document.body.textContent).not.toContain("In the inventory app");
    // A failed read is forgotten, so the next test reads the catalog afresh.
    await act(async () => { fail(new Error("offline")); });
    await flush();
  });
  it("opens with a #search= request, lists the app's books after the website's, and opens them in the app", async () => {
    await mount({ appConnected: true, appBooks: [{ id: "moth-app", title: "Moth Hours", author: "", isbn: "" }], request: { q: "moth", n: 1 } });
    expect((document.querySelector("input[type='search']") as HTMLInputElement).value).toBe("moth");
    expect(document.body.textContent).toContain("In the inventory app");
    const rows = options();
    expect(rows[0]).toContain("Moth Hours");
    expect(rows.at(-1)).toContain("Search the inventory app for “moth”");
    const appRow = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent?.includes("Inventory app")) as HTMLElement;
    await act(async () => { appRow.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); });
    expect(opened[0]).toContain("#book=moth-app");
  });
  it("offers nothing from the app while the link isn't connected", async () => {
    await mount({ appConnected: false, appBooks: [{ id: "moth-app", title: "Moth Hours", author: "", isbn: "" }], request: { q: "moth", n: 1 } });
    expect(document.body.textContent).not.toContain("In the inventory app");
  });
});


describe("the search box before anything is typed", () => {
  const ran: string[] = [];
  const page = (id: string, label: string) => ({ id, label, run: () => ran.push(id) });
  const browse = [{ id: "orders", label: "Orders", pages: [page("orders", "Orders"), page("repeats", "Repeat deliveries")] }, { id: "discounts", label: "Marketing", pages: [page("discounts", "Discounts")] }];
  const everything = () => document.querySelector('nav[aria-label="Everything in your shop"]');
  const box = () => document.querySelector("input[type='search']") as HTMLInputElement;
  it("lists everything by menu item, names nothing twice, and opens what is picked", async () => {
    await mount({ browse });
    expect(everything()).toBeNull();
    act(() => box().focus());
    expect([...everything()!.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Orders", "Repeat deliveries", "Discounts"]);
    act(() => everything()!.querySelectorAll("button")[1].click());
    expect(ran).toEqual(["repeats"]);
    expect(everything()).toBeNull();
  });
  it("lets go of the cursor before it opens a pick, so a question on the way can't bring the panel back", async () => {
    let held: Element | null = null;
    await mount({ browse: [{ id: "orders", label: "Orders", pages: [{ id: "orders", label: "Orders", run: () => { held = document.activeElement; } }] }] });
    act(() => box().focus());
    act(() => everything()!.querySelector("button")!.click());
    expect(held).toBe(document.body);
  });
  it("leaves Enter to the button it is pressed on", async () => {
    await mount({ browse });
    act(() => box().focus());
    const press = (el: Element) => { const e = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }); act(() => { el.dispatchEvent(e); }); return e.defaultPrevented; };
    expect(press(everything()!.querySelector("button")!)).toBe(false);
    expect(press(box())).toBe(true);
  });
  it("closes with Escape and opens again on a click", async () => {
    await mount({ browse });
    act(() => box().focus());
    act(() => { box().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(everything()).toBeNull();
    act(() => box().click());
    expect(everything()).not.toBeNull();
  });
});
