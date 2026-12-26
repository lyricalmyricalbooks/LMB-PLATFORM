import { describe, expect, it } from "vitest";
import { SECTION_REGISTRY, getBlockFields, getBlocksKey, getSectionFields } from "../ThemeEditorExtensions";
import { currentDesignId, designsToTry, keptWords, kindOf, withDesign } from "./sectionDesigns";

const reg = SECTION_REGISTRY as any[];
const meta = (type: string) => reg.find(m => m.type === type)!;
const section = (type: string, settings: Record<string, any> = {}) => ({ id: "s1", type, visible: true, settings: { ...meta(type).defaults, ...settings } });

describe("Try another design", () => {
  it("offers only designs of the same kind, never a pop-up for a page band", () => {
    const list = designsToTry(section("ImageBannerSection"), reg);
    expect(list.length).toBeGreaterThan(2);
    expect(list.every(d => kindOf(d.type) === "opening")).toBe(true);
    expect(designsToTry(section("NewsletterSection"), reg).some(d => d.type === "NewsletterPopupSection")).toBe(false);
    expect(designsToTry(section("PageContentSection"), reg).every(d => d.type === "PageContentSection")).toBe(true);
  });
  it("keeps the owner's words, photo and link across section types", () => {
    const before = section("ImageBannerSection", { title: "Autumn pottery", body: "Small batches, fired by hand.", ctaText: "See the mugs", ctaUrl: "/collections/mugs", imageUrl: "https://example.com/a.jpg" });
    const after = withDesign(before, "SplitOpeningSection", reg, getBlocksKey);
    expect(after.type).toBe("SplitOpeningSection");
    expect(after.settings.title).toBe("Autumn pottery");
    expect(after.settings.body).toBe("Small batches, fired by hand.");
    expect(after.settings.ctaText).toBe("See the mugs");
    expect(after.settings.ctaUrl).toBe("/collections/mugs");
    const video = withDesign(before, "VideoHeroSection", reg, getBlocksKey);
    expect(video.settings.headline).toBe("Autumn pottery");
    expect(video.settings.subheadline).toBe("Small batches, fired by hand.");
    expect(video.settings.ctaLink).toBe("/collections/mugs");
  });
  it("keeps each card's words, photo and link when the new design uses another kind of card", () => {
    const keys = (type: string) => getBlockFields(type).map(f => f.key);
    const cards = [
      { id: "c1", title: "Pick your bread", body: "Baked the night before.", imageUrl: "https://example.com/bread.jpg", imageAlt: "A loaf", linkText: "Breads", linkUrl: "/collections/bread" },
      { id: "c2", title: "Add the pantry", body: "Oils, jams and coffee." },
    ];
    const before = section("MulticolumnSection", { title: "How it works", [getBlocksKey("MulticolumnSection")]: cards });
    const after = withDesign(before, "FeatureGridSection", reg, getBlocksKey, keys);
    const moved = after.settings[getBlocksKey("FeatureGridSection")];
    expect(moved.map((c: any) => [c.id, c.title, c.description])).toEqual([["c1", "Pick your bread", "Baked the night before."], ["c2", "Add the pantry", "Oils, jams and coffee."]]);
    expect(after.settings.title).toBe("How it works");
    const faq = withDesign(before, "FAQSection", reg, getBlocksKey, keys).settings[getBlocksKey("FAQSection")];
    expect(faq[0]).toMatchObject({ question: "Pick your bread", answer: "Baked the night before." });
    // Without the card fields, the new design's own cards stay (as before).
    const plain = withDesign(before, "FeatureGridSection", reg, getBlocksKey);
    expect(plain.settings[getBlocksKey("FeatureGridSection")]).toEqual(meta("FeatureGridSection").defaults[getBlocksKey("FeatureGridSection")]);
  });
  it("leaves placeholders behind so the new design shows its own", () => {
    const after = withDesign(section("ImageBannerSection"), "SplitOpeningSection", reg, getBlocksKey);
    expect(after.settings.title).toBe(meta("SplitOpeningSection").defaults.title);
  });
  it("switching within one type keeps everything and back again returns the plain design", () => {
    const extra = designsToTry(section("RowSection"), reg);
    expect(extra).toEqual([]); // Build your own has no switcher
    const plain = section("BlogPostsSection", { title: "Kind words" });
    const three = withDesign(plain, "BlogPostsSection~two", reg, getBlocksKey);
    expect(three.id).toBe("s1");
    expect(three.settings.title).toBe("Kind words");
    expect(currentDesignId(three)).toBe("BlogPostsSection~two");
    const back = withDesign(three, "BlogPostsSection", reg, getBlocksKey);
    expect(currentDesignId(back)).toBe("BlogPostsSection");
    expect(back.settings.title).toBe("Kind words");
  });
  it("drops the sample mark once the owner changes the design", () => {
    const after = withDesign({ ...section("ImageBannerSection"), sample: true } as any, "SplitOpeningSection", reg, getBlocksKey);
    expect("sample" in after).toBe(false);
  });
});

// The bar of the primetime plan (24 December 2026): whatever layout an owner tries, their photo and words are there.
describe("Every layout of an opening", () => {
  const keys = (type: string) => getBlockFields(type).map(f => f.key), fields = getSectionFields as any;
  const go = (s: any, id: string) => withDesign(s, id, reg, getBlocksKey, keys, fields);
  const photo = "https://example.com/mugs.jpg";
  const mine = section("PhotoOpeningSection", { layout: "bottom", linkStyle: "buttons", eyebrow: "New", title: "Mugs from our kiln", body: "Thrown and fired here.", ctaText: "See the mugs", ctaUrl: "/collections/mugs",
    secondaryCtaText: "Visit us", secondaryCtaUrl: "/page/visit", imageUrl: photo, imageUrl__focalX: 20, imageAlt: "Three mugs", captionLeft: "", captionRight: "", bgColor: "#eeddcc" });
  const ids = [...new Set([...designsToTry(mine, reg), ...designsToTry(section("HeroSection"), reg)].map(d => d.id)), "HeroSection~left", "ImageBannerSection~full", "ImageBannerSection~strip"];
  const say = (s: any) => JSON.stringify(s.settings);

  it.each(ids)("%s keeps the photo, headline and button, and shows no sample words", id => {
    const after = go(mine, id), text = say(after);
    expect(text).toContain("Mugs from our kiln"); expect(text).toContain("See the mugs"); expect(text).toContain("/collections/mugs");
    expect(text).toContain(photo);
    expect(text).toContain("#eeddcc");
    expect(text).toContain('__focalX":20');
    if (after.type === mine.type) return;
    for (const v of Object.values(meta(after.type).defaults)) if (typeof v === "string" && / /.test(v) && !/[({#]/.test(v)) expect(text, v).not.toContain(JSON.stringify(v));
  });
  it.each(ids)("%s and back is exactly what it was", id => {
    const there = go(mine, id);
    expect(go(there, "PhotoOpeningSection~bottom").settings).toMatchObject(mine.settings);
  });
  it("carries on through several layouts, and words changed on the way win", () => {
    let s = go(go(mine, "VideoHeroSection~photo"), "SlideshowSection~photo");
    expect(keptWords(s)).toBe("second button");
    s = { ...s, settings: { ...s.settings, slides: s.settings.slides.map((x: any, i: number) => i ? x : { ...x, title: "New mugs" }) } };
    const back = go(s, "PhotoOpeningSection~bottom");
    expect(back.settings).toMatchObject({ title: "New mugs", imageUrl: photo, imageUrl__focalX: 20, secondaryCtaText: "Visit us", eyebrow: "New" });
  });
  it("words the owner emptied stay empty", () => {
    const s = go(mine, "SplitOpeningSection~right");
    expect(go({ ...s, settings: { ...s.settings, body: "" } }, "PhotoOpeningSection~bottom").settings.body).toBe("");
  });
  it("offers a few layouts that differ, never the same part in another colour", () => {
    for (const m of reg) {
      const list = designsToTry(section(m.type), reg);
      expect(list.length, m.type).toBeLessThanOrEqual(12);
      expect(list.some(d => d.settings.colorSchemeId), m.type).toBe(false);
    }
  });
});

describe("Cards of a part keep everything", () => {
  const go = (s: any, id: string) => withDesign(s, id, reg, getBlocksKey, t => getBlockFields(t).map(f => f.key), getSectionFields as any);
  it("a quote keeps who said it", () => {
    const items = [{ id: "q1", quote: "Lovely mugs.", author: "Ana", role: "Regular" }];
    const praise = go(section("TestimonialsSection", { items }), "PraiseQuotesSection~grid");
    expect(praise.settings.items[0]).toMatchObject({ quote: "Lovely mugs.", source: "Ana", publication: "Regular" });
    expect(go(praise, "TestimonialsSection").settings.items).toMatchObject(items);
  });
  it("an answer goes into a fold-out row and back, formatting and all", () => {
    const items = [{ id: "r1", heading: "Clay", content: "<p>Local <b>stoneware</b>.</p>" }];
    const faq = go(section("CollapsibleSection", { items }), "FAQSection");
    expect(faq.settings.items[0]).toMatchObject({ question: "Clay", answer: "Local stoneware." });
    expect(go(faq, "CollapsibleSection").settings.items).toMatchObject(items);
  });
  it("a colour tile among photos waits while the photos are a plain grid", () => {
    const items = [{ id: "a", imageUrl: "/a.webp" }, { id: "b", title: "Shop", tileColor: "#aa3300", linkUrl: "/x" }, { id: "c", imageUrl: "/c.webp" }];
    const grid = go(section("ImageCollageSection", { title: "", items }), "GallerySection~two");
    expect(grid.settings.items.map((x: any) => x.id)).toEqual(["a", "c"]);
    expect(grid.settings.title).toBe("");
    expect(go(grid, "ImageCollageSection").settings.items).toMatchObject(items);
  });
});

it("a layout of the same part comes back as the owner had it", () => {
  const go = (s: any, id: string) => withDesign(s, id, reg, getBlocksKey, t => getBlockFields(t).map(f => f.key), getSectionFields as any);
  const tiles = section("ImageCollageSection", { layout: "tiles", gap: 6, items: [{ id: "a", imageUrl: "/a.webp" }] });
  expect(currentDesignId(tiles)).toBe("ImageCollageSection~tiles");
  const strip = go(tiles, "ImageCollageSection~strip");
  expect(strip.settings).toMatchObject({ layout: "strip", gap: 0 });
  expect(go(strip, "ImageCollageSection~tiles").settings).toEqual(tiles.settings);
});

it("two photos side by side are not called one wide photo, and both can be picked", () => {
  const pair = section("ImageCollageSection", { layout: "joined", gap: 0 }), lead = section("ImageCollageSection", { layout: "joined", photosLayout: "lead" });
  expect(currentDesignId(pair)).toBe("ImageCollageSection~joined");
  expect(currentDesignId(lead)).toBe("ImageCollageSection~lead");
  expect(designsToTry(pair, reg).map(d => d.id)).toContain("ImageCollageSection~lead");
});
