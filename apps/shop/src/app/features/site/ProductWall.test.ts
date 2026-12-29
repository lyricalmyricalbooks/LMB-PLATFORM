import { describe, expect, it } from "vitest";
import { applyCatalogControls, filterView } from "./CatalogControls";
import { shopFilterSettings } from "./catalogFilters";
import { wallPick } from "./ProductWall";

const made = (id: string, options: { name: string; values: string[] }[]) => ({
  id, title: id, retailPrice: 10, options,
  variants: options[0].values.flatMap((first) => (options[1]?.values ?? [""]).map((second) => ({ id: `${id}-${first}-${second}`, name: [first, second].filter(Boolean).join(" / "), values: second ? [first, second] : [first], price: 10, stock: 3 }))),
});
const products = [
  made("coat", [{ name: "Size", values: ["S", "M"] }, { name: "Colour", values: ["Navy", "Red"] }]),
  made("shirt", [{ name: "Size", values: ["M", "L"] }, { name: "Colour", values: ["Sky", "Red"] }]),
  made("vest", [{ name: "Size", values: ["S", "L"] }]),
];

describe("the choice in the joined bar", () => {
  it("takes the choice most products come in, or the named one", () => {
    expect(wallPick(products)?.name).toBe("Size");
    expect(wallPick(products, "Colour")?.name).toBe("Colour");
    expect(wallPick(products, "Finish")).toBeNull();
  });
  it("leaves out a filter the owner switched off", () => {
    const sizeOff = shopFilterSettings({ shown: { size: false } });
    expect(filterView(products, sizeOff).optionFilters.some((f) => f.key === "size")).toBe(false);
    expect(wallPick(products, "", sizeOff)?.name).toBe("Colour");
    expect(wallPick(products, "Size", sizeOff)).toBeNull();
  });
  it("offers only values the list filters by, under the owner's names", () => {
    const own = shopFilterSettings({ names: { size: "Fit" } });
    expect(wallPick(products, "Fit", own)?.name).toBe("Fit");
    expect(wallPick(products, "Size", own)?.name).toBe("Fit");
    const view = filterView(products, own);
    const pick = wallPick(products, "", own)!;
    expect(pick.values).toEqual(view.optionFilters.find((f) => f.key === pick.key)!.values);
    for (const value of pick.values) {
      const left = applyCatalogControls(products, "", "featured", false, [0, Infinity], [], false, false, { [pick.key]: [value.key] }, view.colours);
      expect(left.length).toBeGreaterThan(0);
      expect(left.length).toBeLessThan(products.length);
    }
  });
});
