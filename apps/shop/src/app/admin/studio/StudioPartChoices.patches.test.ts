import { describe, expect, it } from "vitest";
import { colourNow, colourPatch, colourTiles, spaceNow, spacePatch } from "./StudioPartChoices";
import { partTopics } from "./StudioInspector";

const apply = (settings: any, patch: any) => Object.fromEntries(Object.entries({ ...settings, ...patch }).filter(([, v]) => v !== undefined));
describe("what a right click changes on a part", () => {
  it("puts room around a part, and Normal gives back the room it came with", () => {
    const came = { heading: "New", paddingTop: 64, paddingBottom: 40 };
    const airy = apply(came, spacePatch("a", came, "airy"));
    expect(spaceNow(airy)).toBe("airy");
    const cosy = apply(airy, spacePatch("a", airy, "cosy"));
    expect(spaceNow(cosy)).toBe("cosy");
    expect(apply(cosy, spacePatch("a", cosy, "normal"))).toEqual(came);
  });
  it("picks a set of colours in place of ones chosen by hand, and says which one is on", () => {
    const own = { heading: "New", bgColor: "#111111" };
    expect(colourNow(own)).toBe("yours");
    const id = colourTiles([], {})[1].id, soft = apply(own, colourPatch(own, id));
    expect(colourNow(soft)).toBe(id);
    expect(soft.bgColor).toBeUndefined();
    expect(apply(soft, colourPatch(soft, ""))).toEqual({ heading: "New" });
  });
  it("lists a part's settings by name", () => {
    expect(partTopics("FeaturedProductsSection", []).map(t => t.title)).toContain("Letters");
  });
});
