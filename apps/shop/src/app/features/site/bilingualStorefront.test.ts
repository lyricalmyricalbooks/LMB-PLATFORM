import { describe, it, expect } from "vitest";
import {
  resolveShopperLanguage,
  saveShopperLanguage,
  localizedField,
  designWithLanguage,
  LANG_STORAGE_KEY,
} from "./bilingualStorefront";
import { getCopy } from "./storeCopy";

function memoryStore(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe("bilingualStorefront", () => {
  it("resolves query param > localStorage > shop default", () => {
    const store = memoryStore({ [LANG_STORAGE_KEY]: "fr" });
    expect(resolveShopperLanguage({ design: { language: "en" }, search: "?lang=en", store })).toBe("en");
    expect(resolveShopperLanguage({ design: { language: "en" }, search: "", store })).toBe("fr");
    expect(resolveShopperLanguage({ design: { language: "fr" }, search: "", store: memoryStore() })).toBe("fr");
  });

  it("persists language choice and selects localized product fields with fallback", () => {
    const store = memoryStore();
    expect(saveShopperLanguage("fr", store)).toBe("fr");
    expect(store.getItem(LANG_STORAGE_KEY)).toBe("fr");

    const book = { title: "Winter Notes", titleFr: "Notes d'hiver", subtitle: "Jane Doe" };
    expect(localizedField(book, "title", "fr")).toBe("Notes d'hiver");
    expect(localizedField(book, "title", "en")).toBe("Winter Notes");
    expect(localizedField(book, "subtitle", "fr")).toBe("Jane Doe");
  });

  it("renders getCopy in French or English when wrapped with designWithLanguage", () => {
    const frDesign = designWithLanguage({}, "fr");
    const enDesign = designWithLanguage({ language: "fr" }, "en");
    expect(getCopy(frDesign, "cartTitle")).toBe("Panier");
    expect(getCopy(enDesign, "cartTitle")).toBe("Shopping bag");
  });
});
