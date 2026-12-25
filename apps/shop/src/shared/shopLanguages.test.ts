import { expect, it } from "vitest";
import { cleanWebsiteWords, inLanguage, otherLanguages, withWebsiteWords, wordsMark } from "./shopLanguages";

it("offers languages only while the extra feature is on, never the shop's own", () => {
  const settings = { design: { language: "fr" }, languages: { en: true, fr: true, de: true, xx: true } };
  expect(otherLanguages(settings)).toEqual([]);
  expect(otherLanguages({ ...settings, extras: { languages: true } })).toEqual(["en", "de"]);
  expect(otherLanguages({ ...settings, design: { language: "es", __shopperLang: "es", __primaryLang: "en" }, extras: { languages: true } })).toEqual(["fr", "de"]);
  expect(otherLanguages(undefined)).toEqual([]);
});

it("swaps the owner's translated words in word settings only, and leaves the rest alone", () => {
  const words = cleanWebsiteWords({ words: [{ from: "New", to: "Nuevo " }, { from: "New", to: "Otro" }, { from: "Sale", to: "" }], fields: ["heading", "heading", 3] });
  expect(words).toEqual({ words: [{ from: "New", to: "Nuevo" }], fields: ["heading"] });
  const design = { style: "New", sections: [{ heading: "New", kind: "New" }, { heading: "Old" }] };
  const next = withWebsiteWords(design, words);
  expect(next).toEqual({ style: "New", sections: [{ heading: "Nuevo", kind: "New" }, { heading: "Old" }] });
  expect(next.sections[1]).toBe(design.sections[1]);
  expect(withWebsiteWords(design, null)).toBe(design);
});

it("reads a product in a language piece by piece, with no search words left in the original", () => {
  const oil = { id: "a", title: "Olive oil", description: "Pressed cold.", seoTitle: "Buy olive oil", translations: { es: { title: "Aceite de oliva" }, de: {} } };
  expect(inLanguage(oil, "es")).toMatchObject({ id: "a", title: "Aceite de oliva", description: "Pressed cold.", seoTitle: "" });
  expect(inLanguage(oil, "de").title).toBe("Olive oil");
  expect(inLanguage(oil, "fr")).toBe(oil);
});

it("marks a change to the original words", () => {
  expect(wordsMark("Olive oil", "Pressed")).toBe(wordsMark("Olive oil", "Pressed"));
  expect(wordsMark("Olive oil", "Pressed")).not.toBe(wordsMark("Olive oilPressed", ""));
});
