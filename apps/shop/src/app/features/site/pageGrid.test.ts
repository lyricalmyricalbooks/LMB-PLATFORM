import { describe, expect, it } from "vitest";
import { PAGE_GRID, pageGridCss, pageGridPhone, pageGridValues } from "./pageGrid";
import { buildStorefrontTokenVars } from "./themeTokens";

describe("one grid for the whole page", () => {
  it("draws nothing while it is off, so a website that never chose it stays as it was", () => {
    expect(pageGridCss({})).toBe("");
    expect(pageGridCss({ pageGridSide: 80 })).toBe("");
  });
  it("gives the page its four spaces, and phones smaller ones", () => {
    const css = pageGridCss({ pageGrid: true });
    expect(css).toContain("--page-side:40px;--page-gap:16px;--page-row:64px;--page-space:140px;");
    expect(css).toContain("--page-side:20px;");
    expect(pageGridPhone(pageGridValues({ pageGridSide: 0 })).side).toBe(0);
    expect(pageGridValues({ pageGridSide: "", pageGridGap: 999 })).toMatchObject({ side: PAGE_GRID.side, gap: 80 });
  });
  it("closes every rule it opens", () => {
    const css = pageGridCss({ pageGrid: true, baseFontSize: 18 });
    expect(css.split("{").length).toBe(css.split("}").length);
    expect(css).not.toMatch(/undefined|NaN|\$\{/);
  });
});

describe("a button on a coloured block", () => {
  it("swaps its colours only where it would disappear", () => {
    expect(buildStorefrontTokenVars({ textColor: "#111111", backgroundColor: "#ffffff", blockColor: "#111111" })).toContain("--block-btn: #ffffff;");
    expect(buildStorefrontTokenVars({ textColor: "#111111", backgroundColor: "#ffffff", blockColor: "#aa3322" })).not.toContain("--block-btn");
  });
});
