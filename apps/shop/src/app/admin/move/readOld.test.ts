// Reading an old shop: the two lists of what isn't a page agree, shelves become collections, and what has been found is
// told on the way.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  copyOldPictures: vi.fn(), readOldCollections: vi.fn(async () => []), readOldDetails: vi.fn(async () => ({ host: "fernandpine.example", name: "Fern & Pine", logo: "" })),
  readOldLinks: vi.fn(async (): Promise<any> => ({ paths: ["/", "/kitchen", "/about", "/category/gifts"] })), readOldPagesAndShelves: vi.fn(), readOldPosts: vi.fn(async () => []), readOldShopPart: vi.fn(),
}));
vi.mock("../oldShopApi", () => api);
import { readOld, sortShelves, type SoFar } from "./readOld";

const csv = (names: string[]) => ["Handle,Title,Variant Price,Status", ...names.map((n) => `${n},${n},10,active`)].join("\n");
const part = (names: string[], more: object = {}) => ({ host: "fernandpine.example", csv: csv(names), notes: [], groups: [], stockShown: false, next: "", products: names.length, of: 0, currency: "USD", ...more });
const shelf = (path: string, products: string[], body = "<p>Words</p>") => ({ path, slug: path.split("/").pop()!, title: "Kitchen", name: "Kitchen", body, images: 0, products });

describe("reading an old shop", () => {
  beforeEach(() => { api.readOldPagesAndShelves.mockReset(); api.readOldShopPart.mockReset(); });

  it("skips the same addresses as the server", () => {
    const line = (file: string) => /const NOT_A_PAGE = .*/.exec(readFileSync(file, "utf8"))?.[0];
    expect(line("src/app/admin/move/readOld.ts")).toBe(line("functions/moving/oldPages.mjs"));
  });

  it("makes a collection of a shelf whose products came, and a page of one whose didn't", () => {
    const known = new Set(["/products/mug", "/products/cup", "/products/bowl"]);
    const got = sortShelves([shelf("/kitchen", ["/products/Mug", "/products/cup/"]), shelf("/story", ["/products/gone"]), shelf("/category/old", [])], known, false);
    expect(got.collections.map((c) => [c.oldPath, c.products.length])).toEqual([["/kitchen", 2]]);
    expect(got.pages.map((p) => p.path)).toEqual(["/story"]);
  });

  it("tells what it has found, keeps the currency, and can stop part way without losing the pages", async () => {
    api.readOldShopPart.mockImplementation(async (_at: string, cursor?: string) => (cursor ? part(["cup"], { next: "3" }) : part(["mug"], { of: 3, next: "2" })));
    api.readOldPagesAndShelves.mockResolvedValue({ pages: [{ path: "/about", slug: "about", title: "About", body: "<p>Us</p>", images: 0 }], shelves: [] });
    const heard: SoFar[] = [];
    const found = await readOld("fernandpine.example", { onFound: (s) => heard.push(s), enough: () => heard.at(-1)?.products?.n === 2 });
    expect(found.currency).toBe("USD");
    expect(found.csvs).toHaveLength(2);
    expect(found.pages).toHaveLength(1);
    expect(found.notes.join()).toMatch(/stopped part way/);
    expect(heard.some((h) => h.products?.n === 1 && h.products.of === 3 && !h.products.done)).toBe(true);
    expect(heard.at(-1)).toMatchObject({ name: "Fern & Pine", pagesDone: true, products: { done: true } });
  });

  it("says nothing about the currency when the shop shows two", async () => {
    api.readOldShopPart.mockImplementation(async (_at: string, cursor?: string) => (cursor ? part(["cup"], { currency: "GBP" }) : part(["mug"], { next: "2" })));
    api.readOldPagesAndShelves.mockResolvedValue({ pages: [], shelves: [] });
    expect((await readOld("fernandpine.example")).currency).toBeUndefined();
  });
});
