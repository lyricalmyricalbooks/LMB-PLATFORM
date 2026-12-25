import { expect, it } from "vitest";
import { DEFAULT_COPY, getCopy, addLanguageWords } from "../storeCopy";
import { WORDS as ES } from "./es";
import { WORDS as DE } from "./de";
import { WORDS as FR } from "./fr";
import { settingsIn, booksIn } from "../inShopperLanguage";

const tokens = (value: string) => (value.match(/\{[a-zA-Z]+\}/g) || []).sort().join();
// The same in every language: a name, a symbol, a code.
const SAME = new Set(["footerLinkInstagram", "footerCurrencyEUR", "bookShareFacebook", "bookSharePinterest", "bookShareWhatsApp", "specIsbn", "searchCloseLabel", "searchKeyEsc", "coPaypalOption", "coCardBrands"]);

it.each([["es", ES], ["de", DE]] as const)("every shopper word is written in %s, with its blanks", (_lang, words) => {
  const missing = Object.entries(DEFAULT_COPY).filter(([key, value]) => /[a-z]{2}/i.test(value.replace(/\{\w+\}/g, "")) && !SAME.has(key) && !words[key]);
  expect(missing.map(([key]) => key)).toEqual([]);
});
it.each([["es", ES], ["de", DE], ["fr", FR]] as const)("no word in %s is for something the shop no longer says", (_lang, words) => {
  expect(Object.keys(words).filter((key) => !(key in DEFAULT_COPY))).toEqual([]);
  expect(Object.entries(words).filter(([key, value]) => value && tokens(value) !== tokens(DEFAULT_COPY[key])).map(([key]) => key)).toEqual([]);
});

it("reads the shop in another language: built-in words, then what the owner wrote", () => {
  addLanguageWords("es", ES);
  const settings = { extras: { languages: true }, design: { copy: { siteName: "Olive & Co", cartCheckoutButton: "Pay up", footerAbout: "Oil from one hill." }, sections: [{ heading: "Fresh this week" }] } };
  const read = settingsIn(settings, "es", { words: [{ from: "Fresh this week", to: "Fresco esta semana" }], fields: ["heading"] });
  expect(read.design.sections[0].heading).toBe("Fresco esta semana");
  expect(getCopy(read.design, "siteName")).toBe("Olive & Co");
  expect(getCopy(read.design, "footerAbout")).toBe("Oil from one hill.");
  expect(getCopy(read.design, "cartCheckoutButton")).toBe(ES.cartCheckoutButton);
  expect(settings.design.copy.cartCheckoutButton).toBe("Pay up");
});

it("a product keeps its address in every language", () => {
  const [book] = booksIn([{ id: "a", title: "Olive oil", translations: { es: { title: "Aceite" } } }], "es");
  expect(book).toMatchObject({ slug: "olive-oil", title: "Aceite" });
});
