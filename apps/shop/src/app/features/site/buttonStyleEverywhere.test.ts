// The buttons' style reaches sections once it is picked in the designer; a website from before keeps its look.
import { describe, expect, it } from "vitest";
import { buttonStyleEverywhereCss, openEdge, openFace } from "./buttonStyleEverywhere";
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
});
