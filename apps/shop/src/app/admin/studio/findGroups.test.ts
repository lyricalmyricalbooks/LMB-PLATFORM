import { describe, expect, it } from "vitest";
import { findGroups } from "./StudioSearch.tsx";
import { plainName, PLACE_ENTRIES, shortTrail, STUDIO_PLACES } from "./studioPlaces";
import type { SearchEntry } from "./studioSearch";

const entry = (id: string, title: string, trail: string, key = id): SearchEntry => ({ id, kind: "style", title, where: trail, trail, keywords: "", target: { type: "style", groupId: "g", key } });
const index = [
  entry("logoSize", "Logo size", "Style › Every setting › Header"),
  entry("regions.logoPaddingTop", "Logo padding top", "Style › Fine-tune one element › Header"),
  ...Array.from({ length: 12 }, (_, i) => entry(`price${i}`, `Price ${i}`, "Style › Product page")),
];
const find = (q: string, all = false) => findGroups(index, q, { context: [], recent: [], all });

describe("Find", () => {
  it("puts places first, then settings, then single small pieces", () => {
    expect(find("logo").groups.map(g => [g.title, g.entries[0].title])).toEqual([
      ["Places", "Logo or shop name"], ["Settings and words", "Logo size"], ["One small piece only", "Logo padding top"],
    ]);
  });
  it("shows a short list first and the rest when asked", () => {
    const short = find("price"); const count = (r: typeof short) => r.groups.filter(g => g.title !== "Places").flatMap(g => g.entries).length;
    expect([count(short), short.more]).toEqual([8, 4]);
    expect([count(find("price", true)), find("price", true).more]).toEqual([12, 0]);
  });
  it("lists no commands before a word is typed, and nothing but commands after >", () => {
    expect(find("").groups).toEqual([]);
    expect(find("> logo").groups.flatMap(g => g.entries).some(e => e.target.type === "place")).toBe(false);
  });
  it("says names and places plainly", () => {
    expect(plainName("Price size · desktop (0 = automatic)")).toBe("Price size, on computers");
    expect(plainName("Text (dark mode)")).toBe("Text (dark mode)");
    expect(shortTrail("Style › Every setting › Header › Header")).toBe("Header");
  });
  it("opens each place one way only", () => {
    const gos = STUDIO_PLACES.flatMap(g => g.places.map(p => p.go));
    expect(new Set(gos).size).toBe(gos.length);
    expect(PLACE_ENTRIES).toHaveLength(gos.length);
  });
});
