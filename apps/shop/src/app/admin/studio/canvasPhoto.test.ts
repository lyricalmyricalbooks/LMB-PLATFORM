import { describe, expect, it } from "vitest";
import { getBlockFields, getBlocksKey, getSectionFields } from "../ThemeEditorExtensions";
import { applyPhotoAlt, applyPhotoFocus, applyPhotoPatch, photosOf, photoTarget } from "./canvasPhoto";

const schema = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
const cardsKey = getBlocksKey("MulticolumnSection");
const design = () => ({
  heroPage: { sections: [
    { id: "hero", type: "ImageWithTextSection", settings: { title: "Hello", imageUrl: "https://example.com/a.jpg", imageAlt: "A shop" } },
    { id: "cols", type: "MulticolumnSection", settings: { [cardsKey]: [{ id: "c1", title: "Bread", imageUrl: "https://example.com/b.jpg" }] } },
  ] },
});
const sectionOf = (d: any, id: string) => d.heroPage.sections.find((s: any) => s.id === id);

describe("photos on the page", () => {
  it("lists a section's and a card's photos with where their description lives", () => {
    const d = design();
    const hero = photosOf(sectionOf(d, "hero").settings, getSectionFields("ImageWithTextSection"), "hero", null);
    expect(hero[0]).toMatchObject({ key: "imageUrl", url: "https://example.com/a.jpg", altKey: "imageAlt", alt: "A shop", focalX: 50, focalY: 50 });
    const card = photosOf(sectionOf(d, "cols").settings[cardsKey][0], getBlockFields("MulticolumnSection"), "cols", "c1");
    expect(card[0]).toMatchObject({ blockId: "c1", key: "imageUrl", altKey: "imageAlt" });
    expect(photosOf({ imageUrl: "" }, getSectionFields("ImageWithTextSection"), "x", null)).toEqual([]);
  });

  it("sets the focus point on the right record, kept between 0 and 100", () => {
    const d = applyPhotoFocus(design(), { sectionId: "cols", blockId: "c1", key: "imageUrl", x: 130, y: 20.4 }, schema);
    expect(sectionOf(d, "cols").settings[cardsKey][0]).toMatchObject({ imageUrl__focalX: 100, imageUrl__focalY: 20 });
    expect(sectionOf(d, "hero").settings.imageUrl__focalX).toBeUndefined();
  });

  it("writes the description and a new photo, and nothing else", () => {
    let d = applyPhotoAlt(design(), { sectionId: "hero", key: "imageUrl" }, "  Our window  ", schema);
    expect(sectionOf(d, "hero").settings.imageAlt).toBe("Our window");
    d = applyPhotoPatch(d, { sectionId: "hero", key: "imageUrl" }, { imageUrl: "https://example.com/new.jpg", imageUrl__media: { id: "m1" }, title: "Hacked" }, schema);
    expect(sectionOf(d, "hero").settings).toMatchObject({ imageUrl: "https://example.com/new.jpg", imageUrl__media: { id: "m1" }, title: "Hello" });
  });

  it("refuses anything that isn't a real photo field", () => {
    const d = design();
    expect(photoTarget(d, { sectionId: "hero", key: "title" }, schema)).toBeNull();
    expect(photoTarget(d, { sectionId: "nope", key: "imageUrl" }, schema)).toBeNull();
    expect(photoTarget(d, { sectionId: "cols", blockId: "zz", key: "imageUrl" }, schema)).toBeNull();
    expect(applyPhotoFocus(d, { sectionId: "hero", key: "title", x: 10, y: 10 }, schema)).toBe(d);
  });

  it("at phone size, moves the photo phones have of their own and leaves the other alone", () => {
    const own = applyPhotoPatch(design(), { sectionId: "hero", key: "imageUrl" }, { imageUrl__phone: "https://example.com/p.jpg" }, schema);
    const moved = sectionOf(applyPhotoFocus(own, { sectionId: "hero", key: "imageUrl", x: 10, y: 20 }, schema, true), "hero").settings;
    expect(moved).toMatchObject({ imageUrl__phone__focalX: 10, imageUrl__phone__focalY: 20 });
    expect(moved.imageUrl__focalX).toBeUndefined();
    expect(photosOf(moved, getSectionFields("ImageWithTextSection"), "hero", null, true)[0]).toMatchObject({ focalX: 10, focalY: 20 });
    // Without one of their own, phones share the photo and its place.
    expect(sectionOf(applyPhotoFocus(design(), { sectionId: "hero", key: "imageUrl", x: 10, y: 20 }, schema, true), "hero").settings.imageUrl__focalX).toBe(10);
  });
});
