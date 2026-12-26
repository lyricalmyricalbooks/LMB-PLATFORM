// Themes › Use this look reports which of the press's own edits carried over (plan 2.12).
import { describe, expect, it } from "vitest";
import { defaultSettings } from "../defaultSettings";
import { THEME_LIBRARY } from "./themeLibrary";
import { themedDesign } from "./themeLook";
import { applyLook, bringBack, lookSignature, ownEdits, resetToLook, starterName, styleDefaults, switchSummary, themeSwitchReport, updatedTheme, updateLookKeepingEdits } from "./themeSwitch";

const BASE = defaultSettings().design;
const theme = (id: string): any => THEME_LIBRARY.find((t: any) => t.id === id);
const sw = (before: any, id: string) => {
  const after = themedDesign(theme(id), before);
  return { after, report: themeSwitchReport(before, after, BASE, theme(id)) };
};

describe("the shop's own switches", () => {
  it("no look opens a private shop or turns its cookie notice back on", () => {
    const shop = { showUnderConstruction: true, showUnderConstructionAdmin: false, showCookieBanner: false };
    for (const look of THEME_LIBRARY as any[]) expect(applyLook(shop, look), look.id).toMatchObject(shop);
  });
});

describe("the last look's leftovers", () => {
  const from = (id: string, design: any = BASE) => applyLook(design, theme(id));
  it("go when another look is used, so a drawing is never laid over the new footer's links", () => {
    const tilbrook = from("starter-homeware");
    expect(tilbrook).toMatchObject({ footerDrawing: true, notFoundDrawing: true, footerDrawingSize: 760 });
    const denim = from("starter-denim", tilbrook);
    for (const key of ["footerDrawing", "notFoundDrawing", "footerDrawingSize"]) expect(denim[key], key).toBeUndefined();
    expect(denim.phoneMenuDrawing).toBe(true);
    expect(from("starter-homeware", denim).page404?.pagePhotoUrl).toBeUndefined();
  });
  it("end the same as picking the new look first, for every look after every starter", () => {
    const starters = (THEME_LIBRARY as any[]).filter((t) => t.id.startsWith("starter-"));
    for (const one of starters) for (const two of starters) {
      const { themeBase: _a, ...after } = applyLook(applyLook(BASE, one), two), { themeBase: _b, ...first } = applyLook(BASE, two);
      expect(after, `${one.id} then ${two.id}`).toEqual(first);
    }
  });
  it("keeps what the owner changed, and page parts", () => {
    const own = { ...from("starter-homeware"), footerDrawingSize: 300, page404: { sections: [{ id: "mine" }] } };
    const next = from("starter-riso", own);
    expect(next.footerDrawingSize).toBe(300);
    expect(from("starter-homeware", own).page404.sections).toEqual([{ id: "mine" }]);
  });
});

describe("theme switch report", () => {
  it("reports nothing when the press hadn't changed anything, from the start or from another look", () => {
    expect(sw(BASE, "press-broadsheet").report).toMatchObject({ kept: [], replaced: [] });
    const imprint = themedDesign(theme("press-imprint"), BASE);
    const { report } = sw(imprint, "press-broadsheet");
    expect(report.kept).toEqual([]);
    expect(report.replaced).toEqual([]);
    expect(switchSummary(report)).toBe("You hadn't changed any style settings, so “Broadsheet” replaced nothing of yours.");
  });

  it("keeps edits the new look doesn't set and names the ones it replaced, in Studio's words", () => {
    const before = { ...themedDesign(theme("press-imprint"), BASE), footerColumnGap: 120, primaryColor: "#123456", copy: { footerCopyright: "© us", shopTitle: "Ours" } };
    const { after, report } = sw(before, "press-broadsheet");
    expect(report.kept.map(i => i.key)).toEqual(["footerColumnGap"]);
    expect(report.replaced.map(i => i.key)).toEqual(["primaryColor"]);
    expect(report.replaced[0]).toMatchObject({ before: "#123456", after: after.primaryColor });
    expect(report.replaced[0].label).toMatch(/› Accent$/);
    expect(report.wordsKept).toBe(2);
    expect(switchSummary(report)).toBe("1 of your style changes carried over; 1 was replaced by “Broadsheet”.");
  });

  it("counts a page-only setting the look cleared, and Bring back puts edits back where they were", () => {
    const before = { ...BASE, primaryColor: "#123456", productPage: { ...(BASE.productPage || {}), headerBg: "#abcdef" } };
    const { after, report } = sw(before, "press-imprint");
    const page = report.replaced.find(i => i.surface === "productPage");
    expect(page).toMatchObject({ key: "headerBg", before: "#abcdef" });
    expect(page!.label).toMatch(/\(Book page only\)$/);
    const restored = bringBack(after, report.replaced);
    expect(restored.primaryColor).toBe("#123456");
    expect(restored.productPage.headerBg).toBe("#abcdef");
    // Everything else stays as the new look set it.
    expect(restored.headingFont).toBe(after.headingFont);
  });

  it("stores the look apart from the press's edits, lists the edits and resets them to the look (plan 3.5)", () => {
    const zine = theme("press-zine");
    const applied = applyLook(BASE, zine);
    expect(applied.themeBase).toMatchObject({ id: "press-zine", name: "Zine", sig: lookSignature(zine) });
    expect(applied.themeBase.look.themeLibraryPreset).toBeUndefined();
    expect(applied.headingFont).toBe("Archivo Black");
    expect(ownEdits(applied, BASE)).toEqual([]);
    expect(updatedTheme(applied)).toBeNull();

    const mine = { ...applied, headingFont: "Oswald", footerColumnGap: 120, productPage: { ...(applied.productPage || {}), headerBg: "#abcdef" } };
    const edits = ownEdits(mine, BASE);
    expect(edits.map(e => `${e.surface || "all"}:${e.key}`).sort()).toEqual(["all:footerColumnGap", "all:headingFont", "productPage:headerBg"]);
    expect(edits.find(e => e.key === "headingFont")).toMatchObject({ before: "Oswald", after: "Archivo Black" });
    const reset = resetToLook(mine, edits);
    expect(reset.headingFont).toBe("Archivo Black");
    expect(reset.productPage?.headerBg).toBeUndefined();
    expect(ownEdits(reset, BASE)).toEqual([]);
  });

  it("measures a switch against the stored look, and carries edits onto a newer version of the same theme", () => {
    const zine = theme("press-zine");
    // The shop applied an older Zine (a different accent and catalog heading), then changed the title font.
    const older = { ...zine, global: { ...zine.global, catalogHeading: "Old issues", primaryColor: "#aa0055" } };
    const mine = { ...applyLook(BASE, older), headingFont: "Oswald" };
    expect(ownEdits(mine, BASE).map(e => e.key)).toEqual(["headingFont"]);
    expect(updatedTheme(mine)?.id).toBe("press-zine");
    const updated = updateLookKeepingEdits(mine, BASE, zine);
    expect(updated.catalogHeading).toBe(zine.global.catalogHeading);
    expect(updated.primaryColor).toBe(applyLook(BASE, zine).primaryColor);
    expect(updated.headingFont).toBe("Oswald");
    expect(updatedTheme(updated)).toBeNull();
    // Switching from the stored look reports only the press's own edit.
    const { report } = sw(updated, "press-index");
    expect(report.replaced.map(i => i.key)).toEqual(["headingFont"]);
  });

  it("gives the plain summary for kept-only switches", () => {
    const { report } = sw({ ...BASE, footerColumnGap: 120, wordmarkSize: 3.2 }, "press-broadsheet");
    expect(switchSummary(report)).toBe("2 of your style changes carried over; “Broadsheet” replaced none of them.");
  });
});

describe("Style controls measure changes against the starter (three layers)", () => {
  it("a starter's own values are not the owner's changes, and Reset gives the starter's value back", async () => {
    const { changedCounts, defaultFor, isChanged } = await import("./settingsMap");
    const { STYLE_GROUPS } = await import("./styleSchema");
    const larder = applyLook(BASE, theme("starter-larder"));
    const base = styleDefaults(larder, BASE);
    expect(changedCounts(STYLE_GROUPS, larder, base).total).toBe(0);
    expect(changedCounts(STYLE_GROUPS, larder, BASE).total).toBeGreaterThan(0);
    const field: any = STYLE_GROUPS.flatMap((g) => g.fields).find((f) => f.key === "headingFont");
    const mine = { ...larder, headingFont: "Oswald" };
    expect(isChanged(field, mine, styleDefaults(mine, BASE))).toBe(true);
    expect(defaultFor(field, styleDefaults(mine, BASE))).toBe(larder.headingFont);
    expect(starterName(mine)).toBe(larder.themeBase.name);
  });

  it("a design with no starter keeps the plain defaults", () => {
    expect(styleDefaults(BASE, BASE)).toBe(BASE);
    expect(starterName(BASE)).toBeNull();
    // A base left over from another look (the preset changed by hand) is ignored.
    const larder = applyLook(BASE, theme("starter-larder"));
    expect(styleDefaults({ ...larder, themeLibraryPreset: "press-broadsheet" }, BASE)).toBe(BASE);
  });
});
