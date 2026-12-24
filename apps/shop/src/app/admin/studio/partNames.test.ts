import { describe, expect, it } from "vitest";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { softScheme, SOFT_SCHEME_ID, schemeStyle } from "../../features/site/colorSchemes";
import { layoutName, partName, partPhoto } from "./partNames";
import { currentDesignId, designsToTry } from "./sectionDesigns";

const split = (settings: any) => ({ id: "s", type: "SplitOpeningSection", settings });
const defaults = SECTION_REGISTRY.find(m => m.type === "SplitOpeningSection")!.defaults;

describe("plain names for the parts of a page", () => {
  it("no part or layout is called a section, a hero or a banner's file name", () => {
    for (const m of SECTION_REGISTRY) {
      expect(partName(m.type, m.label), m.type).not.toMatch(/section|hero|rich text|CTA/i);
      expect(layoutName({ id: m.type, type: m.type, label: m.label }), m.type).not.toMatch(/section|hero|rich text|CTA/i);
    }
  });
  it("finds the part's own photo, and none when it has none", () => {
    expect(partPhoto({ imageUrl: "https://example.com/a.jpg" })).toBe("https://example.com/a.jpg");
    expect(partPhoto({ title: "Words" })).toBeFalsy();
  });
});

describe("the layouts shown for a picked part", () => {
  it("its own layouts come first, one picture each, and the one it has is among them", () => {
    const part = split({ ...defaults, layout: "image-top" });
    const list = designsToTry(part as any, SECTION_REGISTRY as any);
    expect(list.map(layoutName)).toEqual(["Words on the photo", "Photo on the right", "Photo on top", "Words on a card", "Words on a plain photo", "Two photos", "Big words, no photo", "Only your drawing", "Photo on the left", "Slideshow", "Video"]);
    expect(list.filter(d => d.id === currentDesignId(part as any))).toHaveLength(1);
    expect(new Set(list.map(d => d.id)).size).toBe(list.length);
  });
});

describe("Soft colours", () => {
  it("are made from the page's own colours, not fixed ones", () => {
    const light = softScheme({ backgroundColor: "#ffffff", textColor: "#111111" } as any), dark = softScheme({ backgroundColor: "#101010", textColor: "#f5f5f5" } as any);
    expect(light!.id).toBe(SOFT_SCHEME_ID);
    expect(JSON.stringify(schemeStyle(light as any))).not.toBe(JSON.stringify(schemeStyle(dark as any)));
  });
});
