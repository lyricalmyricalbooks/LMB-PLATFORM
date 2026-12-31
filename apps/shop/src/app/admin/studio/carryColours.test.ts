// A finished shop going from one colour version to another: the colours its starter wrote into the sections follow, and
// the owner's own stay (31 December 2026).
import { describe, expect, it } from "vitest";
import { STARTER_SITES, libraryLook } from "../lookGallery";
import { applyPresetSections, presetSections } from "./presetContent";
import { stylesFor, withStyle } from "./starterStyles";
import { applyLook } from "./themeSwitch";
import { carrySectionColours } from "./recolourSections";

const meta = () => ({ defaults: {} }) as any;
const worn = (theme: any) => applyPresetSections({ ...applyLook({}, theme), themeLibraryPreset: theme.id }, theme, meta);
/** Every colour in a page's sections, in order. */
const colours = (design: any, id: string) => {
  const found: string[] = [];
  const walk = (v: any, k = "") => { if (typeof v === "string") { if (/^#[0-9a-f]{6}$/i.test(v)) found.push(`${k} ${v.toLowerCase()}`); } else if (v && typeof v === "object") for (const [n, x] of Object.entries(v)) walk(x, n); };
  walk((design[id]?.sections || []).map((s: any) => s.settings));
  return found;
};

describe("a finished shop in another colour version", () => {
  it.each(STARTER_SITES)("%s: its pages end up as if made in that theme, and back again", (id) => {
    const starter = libraryLook(id)!, pages = Object.keys(presetSections(starter));
    const own = worn(starter);
    for (const style of [stylesFor(id)[4], stylesFor(id).at(-1)!]) {
      const theme = withStyle(starter, style.id), next = applyLook(own, theme), fresh = worn(theme);
      const back = applyLook(next, starter);
      for (const page of pages) {
        expect(colours(next, page), `${style.id} ${page}`).toEqual(colours(fresh, page));
        expect(colours(back, page), `${page} back`).toEqual(colours(own, page));
      }
    }
  });

  it("really has colours to carry", () => {
    const changed = STARTER_SITES.filter((id) => { const s = libraryLook(id)!; return String(colours(worn(s), "heroPage")) !== String(colours(worn(withStyle(s, stylesFor(id)[4].id)), "heroPage")); });
    expect(changed.length).toBeGreaterThan(5);
  });

  it("never leaves words hard to read beside a colour the owner picked", () => {
    const was = [{ type: "Words", settings: { panelColor: "#1a2a5a", panelTextColor: "#ffffff" } }];
    const now = [{ type: "Words", settings: { panelColor: "#a9c8f5", panelTextColor: "#1b294c" } }];
    const carried = (settings: any) => carrySectionColours([{ type: "Words", settings }], was, now)[0].settings;
    // Their own dark panel keeps the white words, and their own pale words keep the dark panel.
    expect(carried({ panelColor: "#101010", panelTextColor: "#ffffff" })).toEqual({ panelColor: "#101010", panelTextColor: "#ffffff" });
    expect(carried({ panelColor: "#1a2a5a", panelTextColor: "#ffeedd" })).toEqual({ panelColor: "#1a2a5a", panelTextColor: "#ffeedd" });
    // Their own pale panel reads well with the theme's dark words, so those come.
    expect(carried({ panelColor: "#ffe9a8", panelTextColor: "#ffffff" }).panelTextColor).toBe("#1b294c");
  });

  it("keeps a colour the owner picked and follows a section that was moved", () => {
    const was = [{ type: "Tiles", settings: { tiles: [{ tileColor: "#aa0000" }, { tileColor: "#00aa00" }] } }, { type: "Words", settings: { bgColor: "#eeeeee" } }];
    const now = [{ type: "Tiles", settings: { tiles: [{ tileColor: "#111111" }, { tileColor: "#222222" }] } }, { type: "Words", settings: { bgColor: "#333333" } }];
    const list = [{ type: "Words", settings: { bgColor: "#abcdef" } }, { type: "Tiles", settings: { tiles: [{ tileColor: "#00AA00", title: "Bags" }, { tileColor: "#123456" }] } }];
    const next = carrySectionColours(list, was, now);
    expect(next[0]).toBe(list[0]);
    expect(next[1].settings.tiles).toEqual([{ tileColor: "#222222", title: "Bags" }, { tileColor: "#123456" }]);
  });
});
