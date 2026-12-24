import { createRequire } from "node:module";
import { expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { EMAIL_LANGUAGES } = require("./emailLanguages.js");
const french = require("./emailFrench.js");
const { withRequiredPlaceholders } = require("./emailOutbox.js");

const blanks = (text) => [...new Set(String(text).match(/\{\{\w+\}\}/g) || [])].sort();
const MARKETING = ["customer_welcome", "contact_reply", "welcome_offer", "still_thinking", "price_drop", "launch_joined", "launch_early", "launch_out", "first_hello", "birthday_treat", "missed_you"];

it.each(Object.keys(EMAIL_LANGUAGES))("%s has every order email, line and status French has, with the same blanks", (lang) => {
  const words = EMAIL_LANGUAGES[lang];
  const orders = Object.keys(french.DEFAULT_NOTIFICATIONS_FR).filter((id) => !MARKETING.includes(id) && !id.startsWith("abandoned_cart"));
  expect(Object.keys(words.templates).sort()).toEqual(orders.sort());
  for (const id of orders) {
    const own = words.templates[id], fr = french.DEFAULT_NOTIFICATIONS_FR[id];
    for (const field of ["body", "signoff"]) expect(blanks(own[field]), `${id} ${field}`).toEqual(blanks(fr[field]));
    expect(!!own.buttonText, id).toBe(!!fr.buttonText);
  }
  expect(Object.keys(words.phrases).sort()).toEqual(Object.keys(french.PHRASES_FR).sort());
  expect(Object.keys(words.values).sort()).toEqual(Object.keys(french.VALUES_FR).sort());
});

it("an order's emails follow the language it was placed in", () => {
  expect(["es", "de", "fr-CA", "en-CA", "it", undefined].map((locale) => french.emailLanguage({ locale }))).toEqual(["es", "de", "fr", "en", "en", "en"]);
  expect(french.translatedTemplate("order_confirmation", {}, "es").subject).toBe("Pedido confirmado: {{order_id}}");
  expect(french.translatedTemplate("customer_welcome", {}, "es")).toBeNull();
  expect(french.sayer("de")("Shipping")).toBe("Versand");
  expect(french.sayer("en")("Shipping")).toBe("Shipping");
});

it("amounts, statuses and a missing name read as they do there", () => {
  expect(french.translatedValues({ total_price: "CA$1,234.50", status: "delivered", customer_name: "there", order_id: "7" }, "de"))
    .toEqual({ total_price: "1.234,50\u00a0CA$", status: "zugestellt", customer_name: "und guten Tag", order_id: "7" });
  expect(french.translatedValues({ amount: "€5.00", sender_name: "Someone" }, "es")).toEqual({ amount: "5,00\u00a0€", sender_name: "Alguien" });
});

it("a gift card email always carries its code", () => {
  expect(withRequiredPlaceholders("gift_card", "Hola", "es")).toBe("Hola\n\nEl código de tu tarjeta regalo: {{code}}");
});
