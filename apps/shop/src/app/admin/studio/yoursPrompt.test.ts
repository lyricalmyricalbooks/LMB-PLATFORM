import { describe, expect, it } from "vitest";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { libraryLook, STARTER_SITES } from "../lookGallery";
import { applyInlineText, INLINE_STYLE_KEYS } from "./inlineText";
import { applyStarter } from "./starterDesign";
import { stillTheSample, yoursItems, type YoursItem } from "./yoursPrompt";

const fresh = (id: string) => applyStarter({}, libraryLook(id) as any, getSectionMeta as any, undefined, undefined, { sample: true } as any) as any;
const open = (items: YoursItem[]) => items.filter(i => !i.done).map(i => i.id);
const edit = (design: any, id: string, fn: (s: any) => any) => ({ ...design, heroPage: { ...design.heroPage, sections: design.heroPage.sections.map((s: any) => s.id === id ? fn(s) : s) } });

describe("Make it yours", () => {
  it.each([...STARTER_SITES])("%s asks for the shop's name first and the look last, each with somewhere to go", id => {
    const items = yoursItems({ design: fresh(id), live: null, lookSeen: false });
    expect(items[0].id).toBe("name");
    expect(items[items.length - 1].id).toBe("look");
    // The five of 29 December 2026 open on the products themselves, so there may be no opening photo and no story on its home page to replace.
    expect(items.length).toBeGreaterThanOrEqual(["starter-mural", "starter-spectrum", "starter-roster", "starter-tableau", "starter-duo"].includes(id) ? 3 : 4);
    expect(open(items)).toEqual(items.map(i => i.id));
    for (const i of items) if (i.id !== "look") expect(i.spot, i.id).toBeTruthy();
  });

  it("ticks each one off as the owner changes it", () => {
    let design = fresh("starter-gallery");
    const spot = (id: string) => yoursItems({ design, live: null, lookSeen: false }).find(i => i.id === id)!.spot as any;
    design = applyInlineText(design, { kind: "style", key: "wordmarkName", value: "Fern & Kiln" }, { sectionFields: () => [], blockFields: () => [], blocksKey: () => "items", copyKeys: [], styleKeys: INLINE_STYLE_KEYS,
      applyStyle: (d, key, value) => key === "copy.siteName" ? { ...d, copy: { ...d.copy, siteName: value } } : { ...d, [key]: value } });
    expect(design.copy.siteName).toBe("Fern & Kiln");
    design = edit(design, spot("headline").sectionId, s => ({ ...s, settings: { ...s.settings, title: "Pots for every day" } }));
    expect(open(yoursItems({ design, live: null, lookSeen: false }))).toEqual(["photo", "story", "look"]);
    const photo = spot("photo");
    design = edit(design, photo.sectionId, s => ({ ...s, settings: { ...s.settings, [photo.field]: "https://files.example/mine.jpg" } }));
    design = edit(design, spot("story").sectionId, ({ sample: _s, ...s }) => s);
    expect(open(yoursItems({ design, live: null, lookSeen: true }))).toEqual([]);
  });

  it("asks for the headline on a tile when the opening is made of tiles", () => {
    const design = fresh("starter-ritual"), headline = (d: any) => yoursItems({ design: d, live: null, lookSeen: false }).find(i => i.id === "headline")!;
    const spot = headline(design).spot as any;
    const typed = edit(design, spot.sectionId, s => ({ ...s, settings: { ...s.settings, items: s.settings.items.map((t: any) => t.imageUrl ? t : { ...t, title: "Soap by post" }) } }));
    expect([spot.field, headline(design).done, headline(typed).done]).toEqual(["title", false, true]);
  });

  it("takes a kept opening as the owner's, and everything they have published", () => {
    const design = fresh("starter-gallery"), id = (yoursItems({ design, live: null, lookSeen: false })[1].spot as any).sectionId;
    expect(open(yoursItems({ design: edit(design, id, s => ({ ...s, sample: false })), live: null, lookSeen: false }))).toEqual(["name", "story", "look"]);
    expect(open(yoursItems({ design, live: design, lookSeen: false }))).toEqual([]);
  });

  it.each(["/samples/art/home/opening.webp", "/starters/second-drum/drawn/dog.webp"])("still asks for the shop's own photo while %s stands", url => {
    const design = fresh("starter-gallery"), photo = yoursItems({ design, live: null, lookSeen: false }).find(i => i.id === "photo")!.spot as any;
    const next = edit(design, photo.sectionId, s => ({ ...s, settings: { ...s.settings, [photo.field]: url } }));
    expect(open(yoursItems({ design: next, live: null, lookSeen: false }))).toContain("photo");
  });

  it("has no list for a website that wasn't started from a starter", () => {
    expect(yoursItems({ design: { heroPage: { sections: [] } }, live: null, lookSeen: false })).toEqual([]);
  });

  it("names what is still the sample", () => {
    const design = fresh("starter-gallery"), items = yoursItems({ design, live: null, lookSeen: false });
    expect(stillTheSample(items, design).text).toMatch(/^shop name, headline, opening photo, story and \d+ more parts?$/);
    expect(stillTheSample([], { heroPage: { sections: [] } }).text).toBe("");
  });
});
