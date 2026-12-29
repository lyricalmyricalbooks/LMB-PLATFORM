import { describe, expect, it } from "vitest";
import { bandCategories, bandColours, bandInk, bandWord, categoryBand, checkoutPanel, headerDots, pageColour, productBand, productColour, standSizes } from "./bandLayout";
import { contrastRatio } from "./colorSchemes";

const shop = { primaryColor: "#0a5c36", textColor: "#1a1a1a", bandColor1: "#ffb27a", bandColor2: "#ffe27d", bandColor3: "#a8c6ff", bandColor4: "#ffbccb", categories: [{ id: "a", name: "Bread" }, { id: "b", name: "Jam" }, { id: "c", name: "Rye", parentId: "a" }, "Oil", "Tea", "Salt"] };

describe("a category keeps one colour everywhere", () => {
  it("takes the four colours in turn, and a category inside another has its parent's", () => {
    expect(["Bread", "Jam", "Oil", "Tea", "Salt"].map((n) => categoryBand(shop, n))).toEqual([0, 1, 2, 3, 0]);
    expect(categoryBand(shop, "Rye")).toBe(0);
    expect(bandCategories(shop)).toHaveLength(5);
    expect(productColour(shop, { category: "Jam" })).toBe("#ffe27d");
    expect(pageColour(shop, { shopPageLayout: "band" }, "/collections/jam", [])).toBe("#ffe27d");
    expect(pageColour(shop, { pdpLayout: "band" }, "/products/plum", [{ slug: "plum", categories: ["Jam"] }])).toBe("#ffe27d");
    expect(headerDots(shop).find((d) => d.name === "Jam")).toMatchObject({ colour: "#ffe27d", path: "/collections/jam" });
  });
  it("leaves every other design's header alone", () => {
    for (const path of ["/", "/collections/jam", "/collections/all", "/products/plum", "/cart"]) expect(pageColour(shop, {}, path, [{ slug: "plum", categories: ["Jam"] }])).toBe("");
  });
  it("gives each product a colour that never changes when the shop has no categories", () => {
    const bare = { ...shop, categories: [] }, one = productBand(bare, { id: "x1", title: "Plum" });
    expect(productBand(bare, { id: "x1", title: "Plum, renamed" })).toBe(one);
    expect(one).toBeGreaterThanOrEqual(0);
    expect(one).toBeLessThan(4);
  });
});

describe("colours an owner never picked still read", () => {
  it("makes four from the accent", () => {
    const four = bandColours({ primaryColor: "#0a5c36" });
    expect(new Set(four).size).toBe(4);
    for (const c of four) expect(contrastRatio(bandInk(c, { textColor: "#1a1a1a" }), c)!).toBeGreaterThan(4.5);
  });
  it("changes the words' colour on a band the shop's own text can't be read on", () => {
    expect(bandInk("#ffe27d", shop)).toBe("#1a1a1a");
    expect(contrastRatio(bandInk("#201a3a", shop), "#201a3a")!).toBeGreaterThan(4.5);
    expect(bandWord("#ffe27d")).not.toBe("#ffe27d");
  });
  it("a value with CSS in it can't leave its place", () => expect(bandColours({ bandColor1: "red;} body{display:none" })[0]).not.toMatch(/[;{}]/));
  it("colours the checkout only in the designs that ask for it", () => {
    expect(checkoutPanel({ ...shop, checkoutLook: "band" }, { category: "Jam" })).toMatchObject({ "--band": "#ffe27d" });
    expect(checkoutPanel({ ...shop, checkoutLook: "" }, { category: "Jam" })).not.toMatchObject({ "--band": "#ffe27d" });
  });
});

it("one product stands large and the rest smaller, or all the same", () => {
  expect(standSizes(3, true)).toEqual([0.58, 1, 0.8]);
  expect(standSizes(2, true)[0]).toBe(1);
  expect(standSizes(3, false)).toEqual([1, 1, 1]);
  expect(standSizes(0, true)).toEqual([]);
});
