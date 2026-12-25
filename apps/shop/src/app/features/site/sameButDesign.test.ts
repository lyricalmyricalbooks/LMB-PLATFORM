import { expect, it } from "vitest";
import { sameButDesign } from "./useSiteData";

it("tells a design change from a change to what the shop sells", () => {
  const taxes = { on: true }, a = { shopKind: "products", taxes, design: { x: 1 }, draftDesign: { x: 1 } };
  expect(sameButDesign(a, { ...a, design: { x: 2 }, draftDesign: { x: 2 } })).toBe(true);
  expect(sameButDesign(a, { ...a, shopKind: "services" })).toBe(false);
  expect(sameButDesign(a, { ...a, extra: 1 })).toBe(false);
  expect(sameButDesign(a, null)).toBe(false);
});
