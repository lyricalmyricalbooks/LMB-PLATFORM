import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Inter is the fallback typeface and several starters' own. index.html does not load it, so a loader that skips it
// leaves every shopper without Inter installed looking at a stand-in (found 23 December 2026 by the picture check).
describe("the storefront loads Inter like any other typeface", () => {
  for (const file of ["MainSite.tsx", "sectionRender.tsx"]) {
    it(`${file} does not skip it`, () => {
      const source = readFileSync(resolve(__dirname, file), "utf8");
      expect(source).toContain("link.href = googleFontHref(font)");
      expect(source).not.toMatch(/font\s*===\s*["']Inter["']/);
    });
  }
});
