import { describe, it, expect } from "vitest";
import { THEME_LIBRARY } from "../../admin/studio/themeLibrary";
import { contrastRatio } from "./colorSchemes";
import { colourTokens, themeColourPairs } from "../../admin/studio/themeReadability";

describe("Zero-violation theme A11y baseline across all themes", () => {
  it("guarantees a >= 3.0:1 focus-ring contrast ratio on every preset theme", () => {
    expect(THEME_LIBRARY.length).toBeGreaterThanOrEqual(20);
    for (const preset of THEME_LIBRARY) {
      const tokens = colourTokens(preset.design);
      const ring = tokens["--focus-ring"];
      const bg = tokens["--bg-color"];
      const ratio = contrastRatio(ring, bg);
      expect(ratio, `theme ${preset.name} focus-ring ${ring} on ${bg}`).not.toBeNull();
      expect(ratio!, `theme ${preset.name} focus-ring contrast`).toBeGreaterThanOrEqual(3);
    }
  });

  it("maintains WCAG contrast across primary body and button colour pairs for all themes", () => {
    for (const preset of THEME_LIBRARY) {
      const pairs = themeColourPairs(preset.design);
      for (const pair of pairs) {
        if (pair.part === "Page text" || pair.part === "Button") {
          const ratio = contrastRatio(pair.text, pair.on);
          expect(ratio, `${preset.name} (${pair.part})`).toBeGreaterThanOrEqual(pair.min);
        }
      }
    }
  });
});
