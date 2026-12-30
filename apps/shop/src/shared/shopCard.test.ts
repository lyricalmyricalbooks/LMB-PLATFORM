import { expect, it } from "vitest";
import { CARD_COLOURS, cardCodeFrom, cardInk, cleanCardCode, cleanShopCard } from "./shopCard";

it("a card nobody set up is off, and odd values fall back to the ready-made look", () => {
  expect(cleanShopCard(undefined)).toEqual({ on: false, colour: CARD_COLOURS[0].value, picture: "tiles", shows: { points: true, gift: true, visit: false, plan: false }, afterPay: true, inReceipts: true });
  expect(cleanShopCard({ on: "yes", colour: "red;}", picture: "javascript:alert(1)" })).toMatchObject({ on: false, colour: CARD_COLOURS[0].value, picture: "tiles" });
  expect(cleanShopCard({ colour: "#ABCDEF", picture: "https://files.example/card.webp?a=1" })).toMatchObject({ colour: "#abcdef", picture: "https://files.example/card.webp?a=1" });
});

it("words on every ready-made colour stay readable", () => {
  expect(CARD_COLOURS.map((c) => cardInk(c.value))).toEqual(["#ffffff", "#ffffff", "#ffffff", "#1f1e1b", "#1f1e1b", "#ffffff"]);
});

it("reads a card however it is typed, and nothing else", () => {
  const code = cardCodeFrom(Array.from({ length: 20 }, (_, i) => i * 13));
  expect(code).toMatch(/^CARD-[2-9A-HJ-NP-Z]{20}$/);
  expect(cleanCardCode(` ${code.toLowerCase().replace("-", " ")} `)).toBe(code);
  for (const other of ["", null, "9780262046305", "card", `${code}X`, code.replace(/.$/, "0"), "Cardamom buns, a dozen of them"]) expect(cleanCardCode(other)).toBe("");
});
