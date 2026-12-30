import { expect, it } from "vitest";
import { heightOf, lineSizes, roomVars } from "./roomLayout";

it("reads a product's height from its size, in any unit", () => {
  expect(heightOf({ dimensions: "224 x 95 x 84 cm" })).toBe(84);
  expect(heightOf({ dimensions: "20 × 30 in" })).toBeCloseTo(76.2);
  expect(heightOf({ dimensions: "1.2 m tall" })).toBe(120);
  expect(heightOf({ dimensions: "Medium" })).toBeNull();
  expect(heightOf({ dimensions: "250 g" })).toBeNull();
  expect(heightOf({})).toBeNull();
});
it("draws products to one scale only when every one says its height", () => {
  const sofa = { dimensions: "224 x 95 x 84 cm" }, lamp = { dimensions: "40 x 40 x 168 cm" };
  expect(lineSizes([sofa, lamp], true)).toEqual([0.5, 1]);
  expect(lineSizes([sofa, { title: "Gift card" }], true)).toEqual([1, 1]);
  expect(lineSizes([sofa, lamp], false)).toEqual([1, 1]);
  expect(lineSizes([], true)).toEqual([]);
});
it("something tiny beside something tall is still seen", () => expect(lineSizes([{ dimensions: "4 x 4 x 2 cm" }, { dimensions: "40 x 40 x 200 cm" }], true)[0]).toBe(0.2));
it("the owner's own wall and floor win", () => {
  expect(roomVars({ roomFloorColor: "#6b4a2f" }, {}, "#f0b8a6")).toMatchObject({ "--band": "#f0b8a6", "--floor": "#6b4a2f" });
  expect((roomVars({ primaryColor: "#0a5c36" }, { id: "a" }) as any)["--floor"]).toContain("color-mix");
});
