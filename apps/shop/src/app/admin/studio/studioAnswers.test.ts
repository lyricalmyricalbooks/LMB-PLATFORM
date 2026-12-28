import { describe, expect, it } from "vitest";
import { findGroups } from "./StudioSearch.tsx";
import { ANSWER_IDS, partWords } from "./studioAnswers";
import { designGroups, sectionDesigns } from "./sectionDesigns";
import { buildStudioIndex } from "./studioSearch";
import { PLACE_ENTRIES } from "./studioPlaces";
import { STYLE_GROUPS } from "./styleSchema";
import { EXTRA_STYLE_CATEGORIES } from "./settingsMap";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { outsideDesigner, searchPlaces } from "../searchEverywhere";
import { COPY_SCHEMA } from "../../features/site/storeCopy";

const index = buildStudioIndex({
  styleGroups: [...STYLE_GROUPS, ...Object.entries(EXTRA_STYLE_CATEGORIES).map(([id, c]) => ({ id, title: c.title, hint: c.blurb, fields: [] }))],
  copySchema: COPY_SCHEMA, templates: [{ id: "heroPage", label: "Home" }], pages: [], sectionsByTemplate: {}, sectionLabel: t => t,
});
const ADMIN = searchPlaces([["catalog", "Products"], ["discounts", "Discounts"], ["languages", "Languages"], ["settings/general", "General"], ["settings/payments", "Payments"], ["settings/taxes", "Taxes"], ["design", "Online store"]].map(([id, label]) => ({ id, label, path: `Shop › ${label}` })),
  { combined: true, services: false, off: [], hidden: new Set(), w: s => s });
const elsewhere = (q: string) => outsideDesigner(ADMIN, q);
const find = (q: string) => findGroups(index, q, { context: [], recent: [], parts: SECTION_REGISTRY, elsewhere }).groups;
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
  it.each([
    ["sort products", "Order of products"], ["change product order", "Order of products"], ["hamburger", "Phone menu"], ["round buttons", "Corner radius"], ["too much space", "Space between sections (0 = none)"],
    ["make text bold", "Body weight"], ["you may also like", "Related products heading"], ["sale banner", "Announcement bar"], ["remove menu item", "Menu"], ["hide prices", "Show price only on hover"],
  ])("“%s” is answered by %s", (q, title) => { expect(first(q)).toBe(`Most likely: ${title}`); });
  it.each([
    ["phone number", "Your phone number"], ["change my phone number", "Your phone number"], ["privacy policy", "Your store policies"], ["vacation", "Open or close your shop"], ["domain", "Your web address"],
    ["barcode", "Products"], ["translate", "Languages"], ["coupon", "Discounts"],
  ])("“%s” isn't in the designer: it says where it is", (q, title) => { expect(first(q)).toBe(`In the rest of your shop: ${title}`); });
  it("doesn't add guesses at another word beside a sure answer", () => {
    expect(find("vacation")).toHaveLength(1); // not "Showing results for location"
    expect(find("vacation")[0].entries[0].where).toBe("Settings › General");
  });
  it("keeps the designer's own answer first when it has one", () => {
    for (const q of ["logo", "footer", "price", "reviews", "currency", "fonts"]) expect(find(q)[0].title, q).not.toBe("In the rest of your shop");
    expect(find("logo").some(g => g.title === "In the rest of your shop" && g.entries.some(e => /logo, colours/.test(e.title)))).toBe(false);
    expect(findGroups(index, "phone number", { context: [], recent: [] }).groups.some(g => g.title === "In the rest of your shop")).toBe(false);
  });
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
