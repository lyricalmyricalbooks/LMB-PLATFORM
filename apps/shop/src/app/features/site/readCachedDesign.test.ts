import { describe, it, expect, vi } from "vitest";
import { SITE_CACHE_KEY } from "./constants";
import { getCopy } from "./storeCopy";

vi.mock("../../admin/api", () => ({ adminApi: {} }));

describe("readCachedDesign", () => {
  it("reads the site cache without throwing (regression: the whole storefront crashed)", async () => {
    const store: Record<string, string> = { };
    (globalThis as any).window = globalThis;
    (globalThis as any).location = { search: "" };
    (globalThis as any).sessionStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
    };
    const { readCachedDesign } = await import("./useSiteData");
    expect(() => readCachedDesign()).not.toThrow();
    expect(typeof readCachedDesign()).toBe("object");
  });

  it("reads the saved design in the shop's own words, as its pages do", async () => {
    const settings = { sells: "clothing", shopName: "Harbour Knits", info: {}, design: { showUnderConstruction: true, copy: { ucTag: "Workshop is busy", ucBody: "Open on Friday." } } };
    sessionStorage.setItem(SITE_CACHE_KEY, JSON.stringify({ books: [], pages: [], settings, cachedAt: "2026-12-24T00:00:00.000Z" }));
    const { readCachedDesign } = await import("./useSiteData");
    const words = (key: string) => getCopy(readCachedDesign(), key);
    expect([words("ucTag"), words("ucBody"), words("siteName")]).toEqual(["Back soon", "Open on Friday.", "Harbour Knits"]);
  });
});
