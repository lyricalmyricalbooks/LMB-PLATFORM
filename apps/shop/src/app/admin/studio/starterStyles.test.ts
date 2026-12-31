import { describe, expect, it } from "vitest";
import { STARTER_STYLES, STYLED_LOOKS, styledName, stylesFor, withStyle } from "./starterStyles";
import { COLOUR_THEMES } from "./colourThemes";
import { THEME_LIBRARY } from "./themeLibrary";
import { applyLook, updatedTheme } from "./themeSwitch";
import { offeredStyles, STARTER_SITES } from "../lookGallery";

const theme = (id: string) => (THEME_LIBRARY as any[]).find((t) => t.id === id);

describe("starter styles (next starters plan phase 2)", () => {
  it("gives every starter four styles of its own, its own first, then every colour theme, with unique ids", () => {
    for (const id of STARTER_SITES) {
      const styles = stylesFor(id);
      expect(styles.filter((s) => !s.shared), id).toHaveLength(4);
      expect(styles.slice(4).map((s) => s.id), id).toEqual(COLOUR_THEMES.map((c) => c.id));
      expect(new Set(styles.map((s) => s.id)).size, id).toBe(styles.length);
      expect(styles[0].global, `${id}: the first style is the starter as it ships`).toBeUndefined();
      expect(styles[0].sections).toBeUndefined();
    }
    expect(Object.keys(STARTER_STYLES).sort()).toEqual([...STARTER_SITES].sort());
  });

  it("leaves the starter unchanged in its own style or an unknown one", () => {
    const aurel = theme("aurel-editorial");
    expect(withStyle(aurel, "cobalt")).toBe(aurel);
    expect(withStyle(aurel, "nope")).toBe(aurel);
    expect(withStyle(aurel, undefined)).toBe(aurel);
  });

  it("lays a style's colours over the look and its patches over every section of that type", () => {
    const slow = theme("juniper-slow-season");
    const pink = STARTER_STYLES["juniper-slow-season"].find((x) => x.id === "sage")!;
    // No website patches its sections today, so the test brings its own patch and takes it away again.
    pink.sections = { FAQSection: { bgColor: "#123456" } };
    try {
      const styled = withStyle(slow, "sage") as any;
      expect(styled.id).toBe(slow.id);
      expect(styled.styleId).toBe("sage");
      expect(styledName(styled)).toBe(`${slow.name} ${pink.name}`);
      expect(styled.global.primaryColor).toBe((pink.global as any).primaryColor);
      expect(styled.global.primaryColor).not.toBe(slow.global.primaryColor);
      const faq = (t: any) => t.content.sections.heroPage.find((x: any) => x.type === "FAQSection").settings;
      expect(faq(styled)).toEqual({ ...faq(slow), bgColor: "#123456" });
      // The library's own starter is never changed.
      expect(faq(slow).bgColor).not.toBe("#123456");
    } finally { delete pink.sections; }
  });

  it("is checked by the theme checks in every style but the starter's own", () => {
    expect(STYLED_LOOKS.map((t) => t.checkId).sort()).toEqual(
      Object.entries(STARTER_STYLES).flatMap(([id, s]) => s.slice(1).map((x) => `${id}/${x.id}`)).sort());
  });

  it("remembers the style it was applied in, so its own colours never read as an update", () => {
    const night = withStyle(theme("juniper-catalogue"), "night");
    const design = { ...applyLook({}, night), themeLibraryPreset: "juniper-catalogue" };
    expect(design.themeBase.style).toBe("night");
    expect(design.themeBase.name).toBe("Catalogue Navy");
    expect(updatedTheme(design)).toBeNull();
    const own = { ...applyLook({}, theme("juniper-catalogue")), themeLibraryPreset: "juniper-catalogue" };
    expect(own.themeBase.style).toBeUndefined();
    expect(updatedTheme(own)).toBeNull();
  });

  it("offers a second pair of fonts in every starter, not only new colours (plan step 6, 26 November 2026)", () => {
    for (const [id, styles] of Object.entries(STARTER_STYLES)) {
      const pairs = new Set(styles.map((s) => {
        const g = withStyle(theme(id), s.id).global as any;
        return `${g.headingFont} / ${g.bodyFont}`;
      }));
      expect(pairs.size, id).toBeGreaterThanOrEqual(2);
    }
  });

  it("lets the control room hide a style, never the starter's own", () => {
    expect(offeredStyles("aurel-editorial").slice(0, 4).map((s) => s.id)).toEqual(["cobalt", "sand", "night", "oxblood"]);
    expect(offeredStyles("aurel-editorial", { hiddenStyles: ["aurel-editorial/sand", "aurel-editorial/cobalt", "aurel-editorial/oat"] }).map((s) => s.id)).toEqual(["cobalt", "night", "oxblood", ...COLOUR_THEMES.map((c) => c.id).filter((c) => c !== "oat")]);
    expect(offeredStyles("press-atlas")).toEqual([]);
  });
});

describe("a starter's body font reaches the shop", () => {
  // The Website font (`font`) wins over Body font on the shop (resolveTypography), so the two must agree.
  it("draws every starter, in every style, in the body font it names", () => {
    for (const t of THEME_LIBRARY as any[]) {
      if (!t.content?.sampleBrand) continue;
      for (const s of [{ id: undefined }, ...stylesFor(t.id)]) {
        const look = withStyle(t, s.id) as any;
        const design = applyLook({}, look);
        const named = look.global?.bodyFont;
        if (named) expect(design.font ?? design.bodyFont, `${t.id}/${s.id ?? "own"}`).toBe(named);
      }
    }
  });
});
