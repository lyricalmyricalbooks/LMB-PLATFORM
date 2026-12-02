import { describe, expect, it } from "vitest";
import { contrastRatio } from "./colorSchemes";
import { fillerColors, fillerOutline, fillerTile, isFillerTile } from "./fillerTile";
import { placeholderImage } from "./constants";
import { THEME_LIBRARY } from "../../admin/studio/themeLibrary";

describe("the filler tile for products with no photo", () => {
  it("is drawn in the website's own colours, calm but visible, in every look", () => {
    for (const look of THEME_LIBRARY as any[]) {
      const design = { backgroundColor: look.global?.backgroundColor ?? look.backgroundColor, textColor: look.global?.textColor ?? look.textColor };
      const { tile, line } = fillerColors(design);
      const page = design.backgroundColor || "#000000";
      expect(contrastRatio(tile, page)!, look.id).toBeLessThan(1.25);
      expect(contrastRatio(line, tile)!, look.id).toBeGreaterThan(1.6);
      expect(decodeURIComponent(fillerTile(design))).toContain(`fill="${tile}"`);
    }
  });

  it("outlines the kind of product, and a plain picture when the product has no kind", () => {
    expect(fillerOutline("clothing")).not.toBe(fillerOutline(null));
    expect(fillerOutline("ebook")).toBe(fillerOutline("book"));
    expect(fillerOutline("something new")).toBe(fillerOutline(undefined));
    expect(placeholderImage({}, { kind: "music" })).toBe(fillerTile({}, "music"));
    expect(isFillerTile(placeholderImage({}))).toBe(true);
    expect(isFillerTile("https://shop.example/a.jpg")).toBe(false);
  });
});
