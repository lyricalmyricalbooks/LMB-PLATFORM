import { expect, it } from "vitest";
import { halfColour, halfOpening, halfSide, halfVars, rowLabel } from "./halfLayout";

const shop = { textColor: "#1a1a1a", bandColor1: "#174a35", bandColor2: "#e8d9b5", categories: ["Pots", "Evenings"] };
it("the picture is on the left unless the owner moves it", () => {
  expect(halfSide({})).toBe("left");
  expect(halfSide({ leadSide: "right" })).toBe("right");
});
it("the header knows which half it lies over, and no other opening counts", () => {
  const page = (settings: any) => ({ heroPage: { sections: [{ id: "a", type: "ProductShowcaseGridSection", enabled: true, settings }] } });
  expect(halfOpening(page({ gridStyle: "cards" }))).toBeNull();
  expect(halfOpening({})).toBeNull();
  expect(halfOpening(page({ gridStyle: "halves", leadImageUrl: "/a.webp" }))).toBe("left");
  expect(halfOpening(page({ gridStyle: "halves", leadImageUrl: "/a.webp", leadSide: "right" }))).toBe("right");
});
it("the header takes the half's colour from the first moment, only in this design", () => {
  expect(halfColour(shop, { shopPageLayout: "halves" }, "/collections/evenings", [])).toBe("#e8d9b5");
  expect(halfColour(shop, { shopPageLayout: "halves" }, "/collections/all", [])).toBe("#174a35");
  expect(halfColour(shop, { pdpLayout: "halves" }, "/products/jug", [{ slug: "jug", categories: ["Evenings"] }])).toBe("#e8d9b5");
  expect(halfColour(shop, {}, "/collections/evenings", [])).toBe("");
  expect(halfColour(shop, { shopPageLayout: "halves" }, "/cart", [])).toBe("");
});
it("words on a dark half turn light", () => expect(halfVars("#174a35", shop)["--half-ink"]).not.toBe("#1a1a1a"));
it("a row's short word is the product's own category, or nothing", () => {
  expect(rowLabel({ categories: ["Pots"] })).toBe("Pots");
  expect(rowLabel({})).toBe("");
});
