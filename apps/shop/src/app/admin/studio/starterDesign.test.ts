import { isGroupSurface } from "../../features/site/sectionGroups";
import { describe, expect, it } from "vitest";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { applyStarter, starterContents, starterForShop, starterPagesToAdd } from "./starterDesign";
import { themeProblems } from "./themeCheck";
import { THEME_LIBRARY } from "./themeLibrary";
import { presetSections } from "./presetContent";
import { getSections } from "./studioModel";
import { COPY_SCHEMA } from "../../features/site/storeCopy";

// Plan "Editable starter websites", step 1: a starter is a whole website made only of Studio parts. Every library
// entry must pass the theme check and apply cleanly as a whole site.
const LIBRARY = (THEME_LIBRARY as any[]).map((t) => [t.id, t] as const);

describe("starter designs", () => {
  it.each(LIBRARY)("%s is made only of parts Studio edits", (_id, theme) => {
    expect(themeProblems(theme)).toEqual([]);
  });

  it.each(LIBRARY)("%s applies as a whole site, and applying twice is the same as once", (_id, theme) => {
    const once = applyStarter({}, theme, getSectionMeta, undefined, undefined, { place: "Halifax, NS" });
    expect(once.themeBase?.id).toBe(theme.id);
    for (const [id, specs] of Object.entries(presetSections(theme))) {
      const sections = getSections(once, isGroupSurface(id) ? { kind: "global", group: id } as any : { kind: "template", id });
      expect(sections.map((s: any) => s.type)).toEqual(specs.map((s) => s.type));
      for (const s of sections) expect(getSectionMeta(s.type)).toBeTruthy();
    }
    const twice = applyStarter(once, theme, getSectionMeta, undefined, undefined, { place: "Halifax, NS" });
    const strip = (d: any) => JSON.parse(JSON.stringify(d, (k, v) => (k === "id" ? undefined : v)));
    expect(strip(twice)).toEqual(strip(once));
  });

  it("keeps sections on pages the starter doesn't shape", () => {
    const theme = LIBRARY[0][1];
    const own = { productPage: { sections: [{ id: "mine", type: "RichText", settings: { text: "Mine" } }] } };
    const shaped = Object.keys(presetSections(theme));
    if (shaped.includes("productPage")) return;
    expect(applyStarter(own, theme, getSectionMeta).productPage.sections[0].id).toBe("mine");
  });

  it("puts the shop's own words in the starter", () => {
    const theme = LIBRARY.find(([, t]) => Object.keys(presetSections(t)).length)?.[1];
    if (!theme) return;
    const loud = applyStarter({}, theme, getSectionMeta, (t) => t.toUpperCase());
    const text = JSON.stringify(Object.keys(presetSections(theme)).map((id) => getSections(loud, { kind: "template", id })));
    expect(text).not.toMatch(/"(title|heading)":"[^"]*[a-z][^"]*"/);
  });

  it("lists what a starter sets up, and adds only the starter pages a shop lacks", () => {
    const theme = LIBRARY.find(([, t]) => t.content?.starterPages?.length)![1];
    const contents = starterContents(theme);
    expect(contents.starterPages.length).toBe(theme.content.starterPages.length);
    const all = starterPagesToAdd(theme, []);
    expect(all.every((p) => p.status === "draft")).toBe(true);
    expect(starterPagesToAdd(theme, all)).toEqual([]);
  });
  it("gives a services shop no Shipping & returns page, and keeps it for products and Both", () => {
    for (const [, theme] of LIBRARY.filter(([, t]) => t.content?.starterPages?.includes("shipping"))) {
      expect(starterForShop(theme, "services").content.starterPages).not.toContain("shipping");
      expect(starterForShop(theme, "services").content.starterPages).toEqual(expect.arrayContaining(["about", "contact"]));
      expect(starterForShop(theme, "products").content.starterPages).toContain("shipping");
      expect(starterForShop(theme, "both").content.starterPages).toContain("shipping");
    }
  });
});

describe("a look's colour schemes", () => {
  const slow: any = THEME_LIBRARY.find((t: any) => t.id === "juniper-slow-season");
  it("follow the look while the shop hasn't made its own, and stay once the owner edits one", async () => {
    const { themeLookKeys } = await import("./themeLook");
    const { setSchemeRole } = await import("./colorSchemeOps");
    const keys = themeLookKeys(slow, {});
    const dark = keys.colorSchemes.find((s: any) => s.id === "scheme-inverse");
    expect(dark.background).toBe(slow.global.textColor);
    const edited = setSchemeRole(keys.colorSchemes, "scheme-inverse", "background", "#123456");
    expect(themeLookKeys(slow, { colorSchemes: edited }).colorSchemes).toBeUndefined();
    expect(themeLookKeys(slow, { colorSchemes: keys.colorSchemes }).colorSchemes).toEqual(keys.colorSchemes);
  });
});

// Starter playbook part 7 (1 December 2026): a starter's own Text & labels words, under the shop's own.
describe("a starter's own shop words", () => {
  // The candle shop: its sample has a newsletter line of its own, and the bakery has none.
  const candles: any = (THEME_LIBRARY as any[]).find((t) => t.id === "juniper-slow-season");
  const other: any = (THEME_LIBRARY as any[]).find((t) => t.id === "starter-larder");
  const line = candles.content.shopWords.newsletterHeading;
  const copyKeys = new Set<string>((COPY_SCHEMA as any[]).flatMap((g: any) => g.fields.map((f: any) => f.key)));

  it("are words Text & labels edits", () => {
    for (const t of THEME_LIBRARY as any[]) for (const key of Object.keys(t.content?.shopWords || {})) expect(copyKeys.has(key), `${t.id}: ${key}`).toBe(true);
  });

  it("fill in only the starter's sample shop, never over the owner's own", () => {
    expect(applyStarter({}, candles, getSectionMeta, undefined, undefined, { sample: true }).copy.newsletterHeading).toBe(line);
    const mine = applyStarter({ copy: { newsletterHeading: "Our list" } }, candles, getSectionMeta, undefined, undefined, { sample: true });
    expect(mine.copy.newsletterHeading).toBe("Our list");
    expect(mine.copy.catalogAllCategories).toBe("All");
  });

  it("stay out of a real shop: general words, and the shop page heading reads Shop all", () => {
    const real = applyStarter({}, candles, getSectionMeta);
    expect(real.copy?.newsletterHeading).toBeUndefined();
    expect(real.catalogHeading).toBe("Shop all");
    expect(real.catalogIntro).toBeUndefined();
    expect(real.announcementText).toBeUndefined();
    const sample = applyStarter({}, candles, getSectionMeta, undefined, undefined, { sample: true });
    expect(sample.catalogHeading).toBe("Candles and supplies");
    expect(sample.announcementText).toMatch(/Free delivery/);
  });

  it("left on a shop from an earlier pick are tidied, and the owner's own words stay", () => {
    const before = { ...applyStarter({}, candles, getSectionMeta, undefined, undefined, { sample: true }) };
    before.copy = { ...before.copy, coThanks: "Thanks, friend" };
    const tidied = applyStarter(before, candles, getSectionMeta);
    expect(tidied.copy.newsletterHeading).toBeUndefined();
    expect(tidied.copy.coThanks).toBe("Thanks, friend");
    expect(tidied.catalogHeading).toBe("Shop all");
    const moved = applyStarter(before, other, getSectionMeta);
    expect(moved.copy.newsletterHeading).toBeUndefined();
    expect(moved.copy.coThanks).toBe("Thanks, friend");
    const own = applyStarter({ catalogIntro: "Plants and pots from our greenhouse." }, candles, getSectionMeta);
    expect(own.catalogIntro).toBe("Plants and pots from our greenhouse.");
    expect(applyStarter({ catalogHeading: "Our plants" }, candles, getSectionMeta).catalogHeading).toBe("Our plants");
  });

  it("a real shop's banner makes no promise the shop hasn't set; the sample shop keeps the brand's (part 2)", () => {
    // No website has a moving banner today, so the candle shop is given one with a promise and a time in it.
    const candles: any = THEME_LIBRARY.find((t: any) => t.id === "juniper-slow-season");
    const sections = { ...candles.content.sections, heroPage: [{ type: "MarqueeSection", settings: { text: "Order by 8 pm · Tomorrow in Toronto · Free delivery over $60" } }] };
    const larder: any = { ...candles, content: { ...candles.content, sections } };
    const banners = (d: any) => JSON.stringify(d).match(/"type":"MarqueeSection"[^}]*"text":"([^"]*)"/g) || [];
    const real = applyStarter({}, larder, getSectionMeta);
    const sample = applyStarter({}, larder, getSectionMeta, undefined, undefined, { sample: true });
    expect(banners(sample).join()).toContain("Order by 8 pm");
    expect(banners(real).join()).not.toMatch(/\$\d|\bpm\b|Tomorrow|Toronto/);
    expect(banners(real).join()).toContain("Free delivery over {freeShippingOver}");
    // Every starter: no amount, time or delivery day reaches a real shop's banner.
    for (const theme of THEME_LIBRARY as any[]) {
      for (const line of banners(applyStarter({}, theme, getSectionMeta))) expect(line.replace("{freeShippingOver}", ""), theme.id).not.toMatch(/\$\s?\d|\d\s?(am|pm)\b|tomorrow/i);
    }
  });
});

// A starter's made-up address never reaches a real shop's website (24 December 2026).
describe("the made-up shop's address on a real shop", () => {
  const all = (design: any) => Object.values(design).flatMap((v: any) => Array.isArray(v) ? v : Array.isArray(v?.sections) ? v.sections : []).filter((s: any) => ["MapSection", "BookingHoursSection"].includes(s?.type));
  it("becomes the shop's own town, or nothing before it has one", () => {
    for (const theme of THEME_LIBRARY) {
      const shown = all(applyStarter({}, theme, () => null, undefined, undefined, { sample: true })).filter((s: any) => s.settings.address);
      const own = all(applyStarter({}, theme, () => null, undefined, undefined, { place: "Halifax, NS" })).filter((s: any) => s.settings.address);
      expect(own.map((s: any) => s.settings.address), theme.id).toEqual(shown.map(() => "Halifax, NS"));
      const none = all(applyStarter({}, theme, () => null));
      expect(none.some((s: any) => s.type === "MapSection" || s.settings.address), theme.id).toBe(false);
    }
  });

  it("covers the visit card beside a contact form too", () => {
    const rushton = THEME_LIBRARY.find((t: any) => t.id === "starter-commission")!;
    const visit = (opts: any) => Object.values(applyStarter({}, rushton, () => null, undefined, undefined, opts)).flatMap((v: any) => Array.isArray(v) ? v : Array.isArray(v?.sections) ? v.sections : []).find((s: any) => s?.type === "ContactFormSection" && s.settings.visitTitle)?.settings.visitAddress;
    expect(visit({ sample: true })).toBeTruthy();
    expect(visit({ place: "Halifax, NS" })).toBe("Halifax, NS");
    expect(visit({})).toBe("");
  });
});
