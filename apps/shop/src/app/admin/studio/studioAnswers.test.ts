import { describe, expect, it } from "vitest";
import { findGroups } from "./StudioSearch.tsx";
import { ANSWER_IDS, partWords } from "./studioAnswers";
import { designGroups, sectionDesigns } from "./sectionDesigns";
import { buildStudioIndex } from "./studioSearch";
import { PLACE_ENTRIES } from "./studioPlaces";
import { STYLE_GROUPS } from "./styleSchema";
import { EXTRA_STYLE_CATEGORIES } from "./settingsMap";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { COPY_SCHEMA } from "../../features/site/storeCopy";

const index = buildStudioIndex({
  styleGroups: [...STYLE_GROUPS, ...Object.entries(EXTRA_STYLE_CATEGORIES).map(([id, c]) => ({ id, title: c.title, hint: c.blurb, fields: [] }))],
  copySchema: COPY_SCHEMA, templates: [{ id: "heroPage", label: "Home" }], pages: [], sectionsByTemplate: {}, sectionLabel: t => t,
});
const find = (q: string) => findGroups(index, q, { context: [], recent: [], parts: SECTION_REGISTRY }).groups;
const first = (q: string) => { const g = find(q)[0]; return `${g?.title}: ${g?.entries[0]?.title}`; };

// Eighty things owners type were tried in the designer (28 December 2026). These went to the wrong place.
describe("Find, asked in an owner's own words", () => {
  it.each([
    ["video", "Video"], ["add a video", "Video"], ["youtube", "Video"], ["map", "Map"], ["google map", "Map"], ["faq", "Questions"], ["testimonials", "Kind words"],
    ["slideshow", "Slideshow"], ["contact form", "Contact form"], ["countdown timer", "Countdown"], ["blog posts", "Blog posts"],
  ])("“%s” offers to add %s to the page", (q, part) => {
    const adds = find(q).find(g => g.title === "Add to this page")?.entries.map(e => e.title) || [];
    expect(adds, q).toContain(part);
  });
  it.each([
    ["text too small", "Base text size"], ["bigger text", "Base text size"], ["how do I change the text size", "Base text size"], ["line spacing", "Line height"],
    ["square photos", "Image shape (proportions)"], ["photos cut off", "Image shape (proportions)"], ["number of products in a row", "Columns (desktop)"], ["products per row", "Columns (desktop)"],
    ["add a page", "Add a new page (About, Journal…)"], ["delete a page", "All pages"], ["about page", "All pages"], ["hide on phone", "Hide a part on phones or computers"], ["undo", "Undo"], ["delete a section", "Delete, move or duplicate a section"],
    ["whatsapp", "Social links"], ["round corners", "One corner everywhere (cards, boxes and photos on every page; wins over the corner set)"], ["sign up box", "Newsletter sign-up"],
  ])("“%s” finds %s first", (q, title) => { expect(first(q)).toBe(`Most likely: ${title}`); });
  it("puts words shoppers see before words only read aloud", () => {
    expect(find("cookie words")[0].entries[0].title).not.toBe("Accessible label");
    expect(find("wishlist title").flatMap(g => g.entries)[0].title).toBe("Wishlist title");
  });
  it("offers a part only when that is what was asked", () => {
    for (const q of ["change logo", "hide prices", "about page"]) expect(find(q).some(g => g.title === "Add to this page"), q).toBe(false);
    expect(find("faq")[0].entries[0].title).toBe("Questions");
  });
  it("leaves a setting asked for by its name alone", () => {
    for (const q of ["logo", "footer text size", "button colour", "card title size", "photo", "font"]) expect(find(q)[0].title, q).not.toBe("Most likely");
    expect(find("publish").some(g => g.title === "Add to this page")).toBe(false);
  });
  it("names only settings and places that exist", () => {
    const all = new Set([...index, ...PLACE_ENTRIES].map(e => e.id));
    expect(ANSWER_IDS.filter(id => !all.has(id))).toEqual([]);
  });
  it("Add a part understands the same words", () => {
    const designs = sectionDesigns(SECTION_REGISTRY as any);
    const types = (q: string) => designGroups(designs, q, null, d => partWords(d.type)).flatMap(g => g.items.map(i => i.type));
    expect(types("youtube")).toContain("VideoSection");
    expect(types("accordion")).toContain("CollapsibleSection");
  });
});
