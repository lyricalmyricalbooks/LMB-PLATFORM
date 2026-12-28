// The buttons' style reaches sections once it is picked in the designer; a website from before keeps its look.
import { describe, expect, it } from "vitest";
import { buttonDetailsEverywhereCss, buttonStyleEverywhereCss, openEdge, openFace } from "./buttonStyleEverywhere";
import { storefrontOverridesCss } from "./StorefrontOverrides";

describe("button style everywhere", () => {
  it("changes nothing on a website that never picked it, or with filled buttons", () => {
    expect(buttonStyleEverywhereCss({ buttonStyle: "outline" })).toBe("");
    expect(buttonStyleEverywhereCss({ buttonStyle: "solid", buttonStyleEverywhere: true })).toBe("");
  });
  it("draws Soft as a light tint once picked, and as before on a website from before", () => {
    expect([openFace({ buttonStyle: "soft" }), openEdge({ buttonStyle: "soft" }, "red")]).toEqual(["transparent", "1px solid red"]);
    expect(openFace({ buttonStyle: "soft", buttonStyleEverywhere: true })).toContain("14%");
  });
  it("draws outline and soft differently, on the storefront's own style sheet", () => {
    const outline = buttonStyleEverywhereCss({ buttonStyle: "outline", buttonStyleEverywhere: true }), soft = buttonStyleEverywhereCss({ buttonStyle: "soft", buttonStyleEverywhere: true });
    expect(outline).toContain("1px solid currentColor");
    expect(outline).not.toContain("color-mix");
    expect(soft).toContain("color-mix");
    expect(storefrontOverridesCss({ buttonStyle: "outline", buttonStyleEverywhere: true })).toContain(outline);
  });
  it("draws capitals and the shadow in every section once picked, and leaves a website from before alone", () => {
    expect(buttonDetailsEverywhereCss({ buttonUppercase: true, buttonShadow: true })).toBe("");
    const on = buttonDetailsEverywhereCss({ buttonUppercase: true, buttonUppercaseEverywhere: true, buttonShadow: true, buttonShadowEverywhere: true });
    expect(on).toContain("text-transform:var(--own-case,uppercase)");
    expect(on).toContain("box-shadow:var(--template-btn-shadow,0 10px");
    expect(on).toContain(".fm-cl-open-btn2");
    expect(storefrontOverridesCss({ buttonUppercase: true, buttonUppercaseEverywhere: true })).toContain("text-transform:var(--own-case,uppercase)");
  });
  it("turns them off again, and draws no shadow behind an outline button", () => {
    expect(buttonDetailsEverywhereCss({ buttonUppercase: false, buttonUppercaseEverywhere: true })).toContain("var(--own-case,none)");
    expect(buttonDetailsEverywhereCss({ buttonShadow: true, buttonShadowEverywhere: true, buttonStyle: "outline", buttonStyleEverywhere: true })).toContain("var(--template-btn-shadow,none)");
  });
  it("leaves a button whose part picked Solid filled, with the website's shadow", () => {
    const outline = buttonStyleEverywhereCss({ buttonStyle: "outline", buttonStyleEverywhere: true });
    expect(outline.match(/\[data-fm-store\]/g)).toHaveLength(outline.match(/:not\(\[style\*="--own-solid"\]\)/g)!.length);
    const shade = buttonDetailsEverywhereCss({ buttonShadow: true, buttonShadowEverywhere: true, buttonStyle: "outline", buttonStyleEverywhere: true });
    expect(shade).toMatch(/--own-solid"\]\{box-shadow:var\(--template-btn-shadow,0 10px/);
  });
});
