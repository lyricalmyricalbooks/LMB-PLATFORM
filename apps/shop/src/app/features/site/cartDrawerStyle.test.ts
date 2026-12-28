import { describe, it, expect } from "vitest";
import { cartDrawerCss, cartDrawerFontNames, cartDrawerWidth } from "./cartDrawerStyle";

describe("shopping bag style", () => {
  it("follows the theme tokens when nothing is set", () => {
    const css = cartDrawerCss({});
    expect(css).toContain(".fm-bag{background:var(--bg-color, Canvas)");
    expect(css).toContain("border-left:var(--rp-outline-w, 2px)");
    expect(css).toContain(".fm-bag .fm-bag-fill{height:100%;background:var(--accent)");
    expect(cartDrawerWidth({})).toBe(460);
    expect(cartDrawerFontNames({})).toEqual([]);
  });

  it("uses every Studio control and clamps numbers", () => {
    const css = cartDrawerCss({
      cartDrawerBg: "#111", cartDrawerSide: "left", cartDrawerEdgeWidth: 9, cartDrawerProgressColor: "#f00",
      cartDrawerTitleSize: 40, cartDrawerTitleCase: "none", cartDrawerCheckoutBg: "#0f0", cartDrawerCheckoutShadow: false,
      cartDrawerThumbWidth: 96, cartDrawerThumbOutline: false,
    });
    expect(css).toContain(".fm-bag{background:#111");
    expect(css).toContain("border-right:6px solid");
    expect(css).toContain("background:#f00");
    expect(css).toContain("font-size:40px;line-height:.95;text-transform:none");
    expect(css).toContain("background:#0f0");
    expect(css).toContain("width:96px;aspect-ratio:3/4;flex-shrink:0;overflow:hidden;background:var(--bag-surface);}");
    expect(css).not.toMatch(/\.fm-bag-cta\{[^}]*box-shadow:/);
    expect(cartDrawerWidth({ cartDrawerWidth: 9999 })).toBe(640);
    expect(cartDrawerFontNames({ cartDrawerTitleFont: "Anton", cartDrawerMetaFont: "DM Mono" })).toEqual(["Anton", "DM Mono"]);
  });

  it("lays the empty bag out from the left with a grid of products, unless the shop picked the soft bag", () => {
    const css = cartDrawerCss({});
    expect(css).toContain(".fm-bag-empty");
    expect(css).toContain(".fm-bag-empty-link");
    expect(cartDrawerCss({ cartDrawerDesign: "soft" })).not.toContain(".fm-bag-empty-link");
  });

  it("keeps the photo shape the shop picked, and the tall frame where it picked none", () => {
    for (const shape of ["4/3", "1/1", "2/3"]) expect(cartDrawerCss({ imageAspectRatio: shape }).replace(/ /g, "")).toContain(`aspect-ratio:${shape};align-self`);
    expect(cartDrawerCss({})).toContain("aspect-ratio:3/4;flex-shrink:0");
  });

  it("has one filled button: a suggestion's is an outline", () => {
    expect(cartDrawerCss({})).toContain(".fm-bag-upsell .fm-bag-upsell-btn{background:transparent;color:inherit;border:1px solid currentColor;}");
  });

  it("spaces out a button's letters only in capitals", () => {
    expect(cartDrawerCss({})).toContain("text-transform:uppercase;letter-spacing:.14em");
    expect(cartDrawerCss({ buttonUppercase: false })).toContain("text-transform:none;letter-spacing:.01em");
  });

  it("strips characters that could break out of the style block", () => {
    expect(cartDrawerCss({ cartDrawerBg: "red;}</style><script>" })).not.toMatch(/<\/?s/);
  });
});
