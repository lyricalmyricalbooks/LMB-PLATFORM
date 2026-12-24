// What building a clothing shop and a hair salon by hand in the designer asked for (stage 6, 24 December 2026).
import { describe, expect, it } from "vitest";
import { SECTION_REGISTRY, getBlockFields, getBlocksKey, getSectionFields } from "../ThemeEditorExtensions";
import { openingPhoto } from "../../features/site/headerOnPhoto";
import { previewBookings } from "../../features/site/bookTimePreview";
import { contrastRatio } from "../../features/site/colorSchemes";
import { applyDotMove } from "./canvasPhoto";
import { ownBookings, tradeSamples } from "./designerBookings";
import { pickPatch } from "./mediaLibrary";
import { readyPart } from "./readyPart";
import { SECTION_KINDS, currentDesignId, designGroups, sectionDesigns, withDesign } from "./sectionDesigns";
import { inSiteStyle } from "./siteStyle";
import { applyPalette, changeLookColour, SITE_PALETTES } from "./siteStyles";

const reg = SECTION_REGISTRY as any[];
const home = (...sections: any[]) => ({ heroPage: { sections } });
const photo = "https://example.com/a.jpg";

describe("the header on the opening photo", () => {
  it("only lies over a photo that is really first on the home page", () => {
    const opening = { id: "a", type: "PhotoOpeningSection", settings: { imageUrl: photo } };
    expect(openingPhoto(home(opening))).toBe(opening);
    expect(openingPhoto(home({ ...opening, visible: false }, { id: "b", type: "RichTextSection", settings: {} }))).toBeNull();
    expect(openingPhoto(home({ ...opening, settings: {} }))).toBeNull();
    expect(openingPhoto(home({ ...opening, settings: { imageUrl: photo, layout: "words" } }))).toBeNull();
    expect(openingPhoto({ ...home(opening), headerSections: [{ id: "s", type: "PromoStripSection", settings: {} }] })).toBeNull();
    expect(openingPhoto({})).toBeNull();
  });
});

describe("a part for a shop that sells its time", () => {
  const all = JSON.stringify;
  it("books instead of shops, in the part's own words", () => {
    const part = all(readyPart("ImageBannerSection", { services: true }).settings);
    expect(part).toContain("Book a time");
    expect(part).toContain("/book");
    expect(part).not.toMatch(/Shop now|collections\/all/);
    expect(all(readyPart("FAQSection", { services: true }).settings)).not.toMatch(/delivery|postage/i);
    expect(all(readyPart("ImageBannerSection").settings)).toContain("Shop now");
  });
  it("a shop without categories yet is asked for its own, not shown a bookshop's", () => {
    const titles = (categories?: string[]) => readyPart("CollectionListSection", { categories }).settings.items.map((i: any) => i.title);
    expect(titles([])).toEqual(["First category", "Second category", "Third category"]);
    expect(titles(["Coats", "Knitwear"])).toEqual(["Coats", "Knitwear"]);
  });
  it("Add a part opens on bookings; other shops keep their order", () => {
    const list = sectionDesigns(reg), first = (services: boolean) => designGroups(list, "", null, undefined, services)[0].kind;
    expect(first(true)).toBe("bookings");
    expect(first(false)).toBe(SECTION_KINDS[0].id);
  });
});

describe("the shop's own services while designing", () => {
  const info = (over: any = {}) => ({ on: true, services: [{ id: "s", name: "Own cut" }], staff: [], hours: [[], []], reviews: [], cancelHours: 12, ...over }) as any;
  it("shows samples from its trade until it takes bookings, then its own", () => {
    const samples = tradeSamples("hair")!;
    expect(samples.services.length).toBeGreaterThan(0);
    expect(tradeSamples("clothing")).toBeUndefined();
    expect(ownBookings(null, samples)).toBe(samples);
    expect(ownBookings(info({ services: [] }), samples)).toBe(samples);
    const own = ownBookings(info(), samples)!;
    expect(own.services[0].name).toBe("Own cut");
    expect(own.staff).toBe(samples.staff);
    expect(own).not.toHaveProperty("hours");
    expect(own.cancelHours).toBe(12);
  });
  it("reaches the page through the preview only", () => {
    expect(previewBookings({ settings: { previewBookings: { services: [] } } })).toEqual({ services: [] });
    expect(previewBookings({ settings: {} })).toBeNull();
    expect(previewBookings(null)).toBeNull();
  });
});

describe("layouts", () => {
  const swap = (section: any, id: string) => withDesign(section, id, reg);
  it("kind words can stand side by side or very large, and keep their quotes", () => {
    const part = { id: "t", ...readyPart("TestimonialsSection~columns") } as any;
    expect(currentDesignId(part)).toBe("TestimonialsSection~columns");
    const huge = swap(part, "TestimonialsSection~huge");
    expect(currentDesignId(huge)).toBe("TestimonialsSection~huge");
    expect(huge.settings.items).toEqual(part.settings.items);
    expect(currentDesignId(swap(huge, "TestimonialsSection"))).toBe("TestimonialsSection");
    expect(readyPart("TestimonialsSection~huge").settings).toMatchObject({ title: "" });
    expect(readyPart("TestimonialsSection~huge").settings.items).toHaveLength(1);
  });
  it("a product row keeps its own number, count and photo shape when its cards change", () => {
    const row = { id: "g", type: "ProductShowcaseGridSection", settings: { columnsDesktop: 3, columnsMobile: 1, productLimit: 5, imageAspectRatio: "1:1" } };
    const ruled = swap(row, "ProductShowcaseGridSection~ruled");
    expect(ruled.settings).toMatchObject({ ...row.settings, gridStyle: "ruled" });
    expect(swap(ruled, "ProductShowcaseGridSection").settings.gridStyle).toBeFalsy();
  });
  it("four categories fill one row instead of leaving one alone", () => {
    const list = { id: "c", type: "CollectionListSection", settings: { items: [1, 2, 3, 4].map(n => ({ id: `${n}`, title: `C${n}` })) } };
    expect(swap(list, "CollectionListSection~on").settings.columns).toBe(4);
  });
});

describe("a part just added follows the website", () => {
  const added = { type: "FeatureGridSection", settings: {} };
  it("takes the website's capitals, never a mix of both", () => {
    const with_ = (...t: string[]) => home(...t.map((textTransform, i) => ({ id: `${i}`, type: "RichTextSection", settings: { textTransform } })));
    expect(inSiteStyle(with_("none", "none"), added).settings.textTransform).toBe("none");
    expect(inSiteStyle(with_("none", "uppercase"), added).settings).not.toHaveProperty("textTransform");
    expect(inSiteStyle({ ...home(), pageTitleUppercase: false }, added).settings.textTransform).toBe("none");
    expect(inSiteStyle(home(), added).settings).toEqual({});
    expect(inSiteStyle(with_("none"), { ...added, settings: { textTransform: "uppercase" } }).settings.textTransform).toBe("uppercase");
  });
});

describe("a new photo and its dots", () => {
  it("the old photo's description leaves with it", () => {
    const item = (over: any = {}) => ({ id: "m", variants: [{ url: over.url || "https://example.com/new.jpg", w: 1200 }], ...over }) as any;
    expect(pickPatch("imageUrl", item(), { imageUrl: photo, imageAlt: "A red coat" }).imageAlt).toBe("");
    expect(pickPatch("imageUrl", item({ alt: "A blue coat" }), { imageUrl: photo, imageAlt: "A red coat" }).imageAlt).toBe("A blue coat");
    expect(pickPatch("imageUrl", item({ url: photo }), { imageUrl: photo, imageAlt: "A red coat" })).not.toHaveProperty("imageAlt");
    expect(pickPatch("imageUrl__phone", item(), { imageUrl: photo, imageAlt: "A red coat" })).not.toHaveProperty("imageAlt");
  });
  it("a dragged dot stays on its photo, and nothing else can be moved", () => {
    const schema = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
    const key = getBlocksKey("ShoppablePhotoSection"), d = home({ id: "p", type: "ShoppablePhotoSection", settings: { [key]: [{ id: "d1", x: 50, y: 50 }] } });
    const dot = (over: any) => (applyDotMove(d, { sectionId: "p", blockId: "d1", key: "x", x: 30, y: 140, ...over }, schema));
    expect(dot({}).heroPage.sections[0].settings[key][0]).toMatchObject({ x: 30, y: 96 });
    for (const bad of [{ key: "title" }, { blockId: "nope" }, { x: "30" }, { sectionId: 4 }]) expect(dot(bad)).toBe(d);
  });
});

describe("Look, colours one by one", () => {
  const look = applyPalette({}, SITE_PALETTES[0]);
  const scheme = (d: any, id: string) => d.colorSchemes.find((s: any) => s.id === id);
  it("everything drawn in the old page colour follows, with the starting schemes", () => {
    const d = changeLookColour({ ...look, headerBg: look.backgroundColor, cartDrawerBg: "#123456" }, "backgroundColor", "#fcf5f2");
    expect(d).toMatchObject({ backgroundColor: "#fcf5f2", headerBg: "#fcf5f2", cartDrawerBg: "#123456" });
    expect(scheme(d, "scheme-default").background).toBe("#fcf5f2");
  });
  it("Bright follows the panels colour and stays readable", () => {
    const start = { ...look, surfaceColor: scheme(look, "scheme-accent").background }, d = changeLookColour(start, "surfaceColor", "#f4dcd5"), bright = scheme(d, "scheme-accent");
    expect(bright.background).toBe("#f4dcd5");
    expect(contrastRatio(bright.text, bright.background) ?? 0).toBeGreaterThanOrEqual(4.5);
  });
  it("a dark accent never disappears into the dark scheme", () => {
    const d = changeLookColour(look, "primaryColor", scheme(look, "scheme-inverse").background), dark = scheme(d, "scheme-inverse");
    expect(contrastRatio(dark.accent, dark.background) ?? 0).toBeGreaterThan(1.6);
    expect(contrastRatio(dark.buttonBg, dark.background) ?? 0).toBeGreaterThan(1.6);
  });
  it("schemes the owner made stay as they are", () => {
    const own = { ...look, colorSchemes: [...look.colorSchemes, { id: "mine", background: look.backgroundColor, text: "#111111" }] };
    expect(changeLookColour(own, "backgroundColor", "#fcf5f2").colorSchemes).toEqual(own.colorSchemes);
  });
});
