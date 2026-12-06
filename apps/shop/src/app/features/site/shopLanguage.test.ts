import { describe, expect, it } from "vitest";
import {
  activeLanguageFromPath,
  hreflangLinks,
  isBilingual,
  localizedField,
  localizedPath,
  shopLanguageOf,
  stripLanguagePrefix,
} from "./shopLanguage";

describe("shopLanguage", () => {
  it("keeps single-language defaults backward compatible", () => {
    expect(shopLanguageOf({})).toBe("en");
    expect(shopLanguageOf({ language: "fr" })).toBe("fr");
    expect(isBilingual({})).toBe(false);
    expect(activeLanguageFromPath("/fr/books/test", { language: "en" })).toBe("en");
  });

  it("resolves bilingual paths, localized fields, and hreflang links", () => {
    const design = { language: "en", bilingual: true };
    expect(activeLanguageFromPath("/fr/journal", design)).toBe("fr");
    expect(activeLanguageFromPath("/journal", design)).toBe("en");
    expect(stripLanguagePrefix("/fr/books/demo")).toBe("/books/demo");
    expect(stripLanguagePrefix("/fr")).toBe("/");
    expect(localizedPath("/books/demo", "fr", "en")).toBe("/fr/books/demo");
    expect(localizedPath("/fr/books/demo", "en", "en")).toBe("/books/demo");

    const book = { title: "Art Book", translations: { fr: { title: "Livre d'art" } } };
    expect(localizedField(book, "title", "fr")).toBe("Livre d'art");
    expect(localizedField(book, "title", "en")).toBe("Art Book");

    const links = hreflangLinks("https://shop.example", "/fr/journal", design);
    expect(links).toEqual([
      { hreflang: "en-CA", href: "https://shop.example/journal" },
      { hreflang: "fr-CA", href: "https://shop.example/fr/journal" },
      { hreflang: "x-default", href: "https://shop.example/journal" },
    ]);
  });
});
