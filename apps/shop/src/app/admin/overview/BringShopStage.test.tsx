// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  createBook: vi.fn(async (book: any) => ({ id: `id-${book.title}`, ...book })), clearExampleProducts: vi.fn(async () => {}),
  recordAuditLog: vi.fn(async () => {}), getPublicSettings: vi.fn(async () => null),
  getRedirects: vi.fn(async () => []), saveRedirects: vi.fn(async () => {}),
}));
const old = vi.hoisted(() => ({ readOldShopAddress: vi.fn() }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../oldShopApi", () => old);
vi.mock("../photoLinks", async (load) => ({ ...(await load<object>()), useBrokenPhotos: () => ({ broken: new Set(), checking: false }) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { BringShopStage } = await import("./BringShopStage");

let root: Root | null = null;
beforeEach(() => old.readOldShopAddress.mockResolvedValue({ host: "moth.example", csv: "Title,Price,Stock,Image URL\nMoth Zine,8,20,https://cdn.example/a.jpg\nPlain Zine,6,2,\nLoud Zine,7,1,https://cdn.example/b.jpg\n" }));
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
const press = async (label: string) => { await act(async () => { button(label).click(); }); await flush(); };

async function readShop() {
  const onDone = vi.fn(async () => {});
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(BringShopStage, { books: [], sells: "books", onDone })));
  await press("Bring your whole shop");
  const input = document.querySelector<HTMLInputElement>("input[inputmode=url]")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "moth.example"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await press("Look");
  return onDone;
}

describe("Bring your whole shop from its address", () => {
  it("lists what it found, saves nothing until asked, and leaves behind what is unticked", async () => {
    const onDone = await readShop();
    expect(text()).toContain("3 books found");
    expect(api.createBook).not.toHaveBeenCalled();
    await act(async () => { document.querySelectorAll<HTMLInputElement>("[data-found] input")[2].click(); });
    await press("Bring 2 books");
    expect(api.createBook.mock.calls.map(([b]) => [b.title, b.status])).toEqual([["Moth Zine", "published"], ["Plain Zine", "draft"]]);
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ from: "online" }));
  });

  it("a second press after some failed brings only those, never a copy", async () => {
    api.createBook.mockImplementationOnce(async () => { throw new Error("offline"); });
    const onDone = await readShop();
    await press("Bring 3 books");
    expect(text()).toContain("1 book couldn't be saved");
    expect(onDone).not.toHaveBeenCalled();
    await press("Bring 1 book");
    expect(api.createBook).toHaveBeenCalledTimes(4);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("an address that doesn't open says so and offers the other ways", async () => {
    old.readOldShopAddress.mockReset();
    old.readOldShopAddress.mockRejectedValueOnce(new Error("We couldn't read the products at that address."));
    await readShop();
    expect(text()).toContain("That address didn't open");
    expect(text()).toContain("Works even if your old shop is closed");
    expect(button("Try again")).toBeTruthy();
  });
});
