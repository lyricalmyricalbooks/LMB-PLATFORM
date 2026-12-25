import { describe, expect, it } from "vitest";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { DEFAULT_IMAGE } from "../../features/site/constants";
import { isPromise } from "../../features/site/promises";
import { applyStarter } from "./starterDesign";
import { THEME_LIBRARY } from "./themeLibrary";
import { GENERAL_LOOK_WORDS, SAMPLE_SHOP_KEYS } from "./themeLook";
import { presetPagesToAdd, sampleSectionList } from "./presetContent";
import { buildNavItems, withShopLink } from "../../features/site/navItems";
import { menuFromShop } from "./shopMenu";
import { stillSample } from "./makeItYours";

// Starter playbook stage 7, "Try it on a real shop" (plan "Starters on a real shop", step 5): every starter applied to a
// plain shop (no name, no logo, no photos, no categories, no pages) must read as that shop's own. Sample words may stay
// only inside sections marked Sample, and Make it yours must list every one of them.
const STARTERS = (THEME_LIBRARY as any[]).filter((t) => t.content?.sampleBrand).map((t) => [t.id, t] as const);

/** Every string in the design outside sections still marked Sample. */
function wordsOutsideSamples(design: unknown): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") { out.push(v); return; }
    if (!v || typeof v !== "object") return;
    if ((v as any).sample === true && typeof (v as any).type === "string") return;
    for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x);
  };
  walk(design);
  return out;
}

function banners(design: unknown): string[] {
  return (JSON.stringify(design).match(/"type":"MarqueeSection"[^}]*"text":"([^"]*)"/g) || []).map((m) => m.replace(/^.*"text":"/, "").replace(/"$/, ""));
}

describe("starters on a plain real shop", () => {
  it("there is at least one starter with its own sample shop", () => expect(STARTERS.length).toBeGreaterThan(0));

  it.each(STARTERS)("%s: no word that only fits its sample brand outside Sample sections", (_id, theme) => {
    const real = applyStarter({}, theme, getSectionMeta);
    const brand = String(theme.content.sampleBrand).toLowerCase();
    const leaks = wordsOutsideSamples(real).filter((s) => !s.startsWith("/starters/") && s.toLowerCase().includes(brand));
    expect(leaks).toEqual([]);
    for (const key of SAMPLE_SHOP_KEYS) expect([undefined, "", GENERAL_LOOK_WORDS[key]], key).toContain(real[key]);
  });

  it.each(STARTERS)("%s: no promise without a setting, and never the old stock photo", (_id, theme) => {
    const real = applyStarter({}, theme, getSectionMeta);
    for (const line of banners(real)) {
      for (const part of line.replace(/\{freeShippingOver\}/g, "").split(/\s+[·•|]\s+/)) expect(isPromise(part), part).toBe(false);
    }
    expect(JSON.stringify(real)).not.toContain(DEFAULT_IMAGE);
  });

  it.each(STARTERS)("%s: Make it yours lists every Sample section and the missing logo", (_id, theme) => {
    const real = applyStarter({}, theme, getSectionMeta);
    const samples = sampleSectionList(real);
    const items = stillSample(real, getSectionMeta as any, Infinity);
    expect(items.filter((i) => i.go?.kind === "section").map((i) => (i.go as any).id).sort()).toEqual(samples.map((s) => s.id).sort());
    expect(items.some((i) => i.id === "logo")).toBe(true);
  });

  it.each(STARTERS)("%s: the menu never looks empty (its pages show in Studio's preview, Make it yours lists them)", (_id, theme) => {
    const real = menuFromShop(applyStarter({}, theme, getSectionMeta), []);
    const pages = presetPagesToAdd(theme, []).map((p, i) => ({ id: `p${i}`, ...p }));
    const label = (items: any[]) => items.map((i) => i.label);
    const preview = withShopLink(buildNavItems(real.categories || [], pages, real.navOrder, true), real, "Shop");
    const shoppers = withShopLink(buildNavItems(real.categories || [], pages, real.navOrder, false), real, "Shop");
    expect(label(preview).length).toBeGreaterThan(1);
    expect(label(shoppers).every((l) => !pages.some((p) => p.title === l))).toBe(true);
    const listed = stillSample(real, getSectionMeta as any, Infinity, pages).map((i) => i.id);
    for (const p of pages.filter((p) => p.showInNav)) expect(listed).toContain(`page-${p.slug}`);
  });
});
