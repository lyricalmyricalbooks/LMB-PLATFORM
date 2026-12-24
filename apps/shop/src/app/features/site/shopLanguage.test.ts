import { afterEach, expect, it } from "vitest";
import { hreflangLinks, isBilingual, noteOtherLanguages, offeredLanguages, readingLanguage, shopLanguageOf } from "./shopLanguage";

afterEach(() => noteOtherLanguages([]));

it("a shop in one language offers no choice and lists no other addresses", () => {
  expect(shopLanguageOf({})).toBe("en");
  expect(shopLanguageOf({ language: "fr" })).toBe("fr");
  expect(isBilingual({ language: "fr" })).toBe(false);
  expect(hreflangLinks("https://shop.example", "/", {})).toEqual([]);
});

it("offers the shop's own language first, whichever one is being read", () => {
  noteOtherLanguages(["en", "es"]);
  const reading = { language: "es", __shopperLang: "es", __primaryLang: "fr" };
  expect(offeredLanguages(reading)).toEqual(["fr", "en", "es"]);
  expect(readingLanguage(reading)).toBe("es");
  expect(hreflangLinks("https://shop.example", "/journal", reading)).toEqual([
    { hreflang: "fr-CA", href: "https://shop.example/journal" },
    { hreflang: "en", href: "https://shop.example/en/journal" },
    { hreflang: "es", href: "https://shop.example/es/journal" },
    { hreflang: "x-default", href: "https://shop.example/journal" },
  ]);
  expect(hreflangLinks("https://shop.example", "/", reading)[1].href).toBe("https://shop.example/en");
});
