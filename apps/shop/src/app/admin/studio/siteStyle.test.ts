import { describe, expect, it } from "vitest";
import { designTokensCss } from "../../features/site/designTokens";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { applyPhotoShape, inSiteStyle, matchTheRest, ownLook, partsOnTheirOwn } from "./siteStyle";
import { THEME_LIBRARY } from "./themeLibrary";

const grid = (id: string, imageAspectRatio?: string) => ({ id, type: "ProductShowcaseGridSection", settings: { title: id, ...(imageAspectRatio ? { imageAspectRatio } : {}) } });
const shapes = (d: any) => d.heroPage.sections.map((s: any) => s.settings.imageAspectRatio);

describe("one style for the whole website", () => {
  it("product photos take one shape everywhere; a row changed by hand after that keeps its own until it is matched", () => {
    let d: any = { imageAspectRatio: "3:4", heroPage: { sections: [grid("a", "1:1"), grid("b", "4:5")] } };
    d = applyPhotoShape(d, "2:3");
    expect([d.imageAspectRatio, ...shapes(d)]).toEqual(["2:3", "2:3", "2:3"]);
    d.heroPage.sections[1] = grid("b", "3:2");
    d = applyPhotoShape(d, "1:1");
    expect(shapes(d)).toEqual(["1:1", "3:2"]);
    expect(partsOnTheirOwn(d).map(p => [p.id, p.own])).toEqual([["b", ["photo shape"]]]);
    expect(shapes(matchTheRest(d, ["b"]))).toEqual(["1:1", "1:1"]);
    expect(inSiteStyle(d, grid("new", "4:5")).settings.imageAspectRatio).toBe("1:1");
  });

  it("Match the rest takes away the look made by hand and nothing else", () => {
    const part = { id: "x", type: "RichTextSection", settings: { title: "Hello", layout: "left", paddingTop: 24, headingFontOverride: "Syne", btnBg: "#123456", cornerRadius: "lg", colorSchemeId: "scheme-yours", ownColours: { background: "#fff" },
      wordStyles: { title: { size: "L", italic: true, color: "#ff0000" }, body: { size: "S" } }, blocks: [{ id: "b1", text: "Hi", wordStyles: { text: { bold: true, color: "accent" } } }] } };
    const d = { heroPage: { sections: [part] } };
    expect(ownLook(part as any)).toEqual(["letters", "buttons", "corners", "colours", "words"]);
    const { settings } = (matchTheRest(d, ["x"]) as any).heroPage.sections[0];
    expect(settings).toEqual({ title: "Hello", layout: "left", paddingTop: 24, ownColours: { background: "#fff" }, wordStyles: { title: { italic: true } }, blocks: [{ id: "b1", text: "Hi", wordStyles: { text: { bold: true } } }] });
    expect(ownLook({ type: part.type, settings } as any)).toEqual([]);
  });

  it("no starter and no new part counts as changed by hand", () => {
    const found: string[] = [];
    const walk = (v: any, where: string) => {
      if (Array.isArray(v)) v.forEach(x => walk(x, where));
      else if (v && typeof v === "object") { if (typeof v.type === "string" && /Section$/.test(v.type) && v.settings) { const own = ownLook(v); if (own.length) found.push(`${where} ${v.type}: ${own}`); } Object.values(v).forEach(x => walk(x, where)); }
    };
    for (const t of THEME_LIBRARY as any[]) walk(t, t.id);
    for (const meta of SECTION_REGISTRY as any[]) { const type = meta.type, own = ownLook({ type, settings: meta.defaults || {} } as any); if (own.length) found.push(`new ${type}: ${own}`); }
    expect(found.filter(f => !/^(juniper-catalogue|starter-roster)/.test(f))).toEqual([]);
  });

  it("one corner is off until it is picked", () => {
    expect(designTokensCss({})).not.toContain("--rp-card-radius");
    expect(designTokensCss({ siteCorners: "round" })).toContain("--rp-card-radius:20px");
    expect(designTokensCss({ siteCorners: "square" })).toContain("border-radius:0px");
  });
});
