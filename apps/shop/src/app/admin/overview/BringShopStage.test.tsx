// @vitest-environment jsdom
// Setup's products page: bringing a whole shop over from its address or a file (move/MovePath.tsx), seen as an owner does.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const shop = vi.hoisted(() => ({ books: new Map<string, any>(), redirects: [] as any[], fail: new Set<string>() }));
const api = vi.hoisted(() => ({
  createBook: vi.fn(async (book: any, { id }: any = {}) => { if (shop.fail.delete(book.title)) throw new Error("offline"); shop.books.set(id, { ...book, id }); return { ...book, id }; }),
  updateBook: vi.fn(async (id: string, patch: any) => { shop.books.set(id, { ...shop.books.get(id), ...patch }); }),
  deleteBook: vi.fn(async (id: string) => { shop.books.delete(id); }), getBook: async (id: string) => shop.books.get(id) ?? null,
  getAllBooks: async () => [...shop.books.values()], getPages: async () => [], getAllOrders: async () => [], clearExampleProducts: async () => 0, updateSettings: async () => {},
  recordAuditLog: async () => {}, getPublicSettings: async () => ({}), getSettings: async () => ({}), getFirstWeek: async () => null,
  getRedirects: async () => shop.redirects, saveRedirects: async (r: any[]) => { shop.redirects = r; },
}));
const old = vi.hoisted(() => ({ readOldShopPart: vi.fn(), readOldDetails: vi.fn(), readOldLinks: vi.fn(), readOldCollections: vi.fn(), readOldPagesAndShelves: vi.fn(), readOldPosts: vi.fn(), copyOldPictures: vi.fn(async () => ({})) }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../oldShopApi", () => old);
vi.mock("../photoLinks", async (load) => ({ ...(await load<object>()), brokenPhotos: async () => new Set() }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { BringShopStage } = await import("./BringShopStage");
const { openMove, startAgain } = await import("../move/runMove");

// As the shop's own server answers an address (functions/moving/oldShop.mjs).
const CSV = "Handle,Title,Variant Price,Variant Inventory Qty,Image Src,Status\nmoth,Moth Zine,8,20,https://cdn.example/a.jpg,active\nplain,Plain Zine,6,2,,active\nloud,Loud Zine,7,1,https://cdn.example/b.jpg,active\n";
let root: Root | null = null;
beforeEach(async () => {
  shop.books.clear(); shop.fail.clear(); shop.redirects = [];
  old.readOldShopPart.mockResolvedValue({ host: "moth.example", csv: CSV, notes: [], groups: [], next: "", products: 3, of: 3, currency: "" });
  old.readOldDetails.mockResolvedValue({ host: "moth.example", name: "Moth", about: "", logo: "", email: "", phone: "", social: {}, feeds: [], services: [] });
  old.readOldLinks.mockResolvedValue({ host: "moth.example", paths: ["/"], notes: [] });
  old.readOldCollections.mockResolvedValue([]); old.readOldPosts.mockResolvedValue([]); old.readOldPagesAndShelves.mockResolvedValue({ pages: [], shelves: [] });
  await openMove(); await startAgain();
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const text = () => document.body.textContent || "";
const until = async (ok: () => unknown) => { for (let i = 0; i < 200 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); expect(ok(), text()).toBeTruthy(); };
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
const press = async (label: string) => { await until(() => button(label)); await act(async () => { button(label).click(); }); };
const saved = () => [...shop.books.values()].map((b) => [b.title, b.status]).sort();

async function mount() {
  const onDone = vi.fn(async () => {});
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(BringShopStage, { books: [], sells: "books", settings: { design: { showUnderConstruction: true } }, onDone })));
  await press("Bring your whole shop");
  return onDone;
}
async function readShop() {
  const onDone = await mount();
  const input = document.querySelector<HTMLInputElement>("input[inputmode=url]")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "moth.example"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await press("Look at my shop");
  return onDone;
}

describe("Bring your whole shop from its address", () => {
  it("lists what it found, saves nothing until asked, and leaves behind what is unticked", async () => {
    const onDone = await readShop();
    await until(() => text().includes("Moth can come over"));
    expect(text()).toContain("3 books");
    expect(api.createBook).not.toHaveBeenCalled();
    await press("Look through: 3 books");
    await act(async () => { [...document.querySelectorAll<HTMLLabelElement>("[role=dialog] label")].find((l) => l.textContent?.includes("Loud Zine"))!.querySelector("input")!.click(); });
    await press("Done");
    await press("Bring these over");
    await until(() => text().includes("Moth is here"));
    expect(saved()).toEqual([["Moth Zine", "published"], ["Plain Zine", "draft"]]);
    expect(text()).toContain("1 book is ready to sell. One needs something from you first.");
    await press("Back to Home");
    await until(() => onDone.mock.calls.length);
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ from: "online" }));
  });

  it("trying again after some failed brings only those, never a copy", async () => {
    shop.fail.add("Moth Zine");
    await readShop();
    await press("Bring these over");
    await until(() => text().includes("didn't all come over"));
    expect(saved()).toHaveLength(2);
    await press("Try again");
    await until(() => saved().length === 3 && text().includes("Moth is here") && !text().includes("didn't all come over"));
    expect(api.createBook).toHaveBeenCalledTimes(4);
  });

  it("takes it all back, once the owner has said yes", async () => {
    await readShop();
    await press("Bring these over");
    await until(() => text().includes("Moth is here"));
    await press("Take it all back");
    expect(saved()).toHaveLength(3);
    await press("Yes, take it all back");
    await until(() => text().includes("It's all been taken back"));
    expect(saved()).toEqual([]);
  });

  it("an address that doesn't open says so and offers the other ways", async () => {
    for (const read of [old.readOldShopPart, old.readOldDetails, old.readOldLinks]) read.mockRejectedValueOnce(new Error("no"));
    await readShop();
    await until(() => text().includes("We couldn't open that address"));
    expect(text()).toContain("They work even if your old shop is closed");
    expect(button("Try again")).toBeTruthy();
    expect(button("Bring files instead")).toBeTruthy();
  });
});

describe("Bring your whole shop from files", () => {
  it("the owner's own list is shown as it was read before anything else", async () => {
    await mount();
    const pick = document.querySelector<HTMLInputElement>('input[aria-label="Your spreadsheet"]')!;
    Object.defineProperty(pick, "files", { value: [new File(["What it is,Sells for,Left,Notes to self\nBlue vase,45,3,window\nTall jug,60,2,chip\n"], "my-list.csv", { type: "text/csv" })] });
    await act(async () => { pick.dispatchEvent(new Event("change", { bubbles: true })); });
    await until(() => text().includes("Is this right?"));
    expect([...document.querySelectorAll<HTMLSelectElement>(".mv-map select")].map((s) => s.selectedOptions[0].textContent)).toEqual(["Name", "Price", "In stock", "Leave out"]);
    await press("Yes, that's right");
    await press("Bring it all over");
    await until(() => text().includes("It's all here"));
    expect([...shop.books.values()].map((b) => [b.title, b.retailPrice, b.stockLevel])).toEqual([["Blue vase", 45, 3], ["Tall jug", 60, 2]]);
  });
});
