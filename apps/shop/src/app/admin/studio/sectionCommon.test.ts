import { describe, expect, it, vi } from "vitest";
vi.mock("firebase/firestore", () => new Proxy({}, { get: (_t, name) => name === "then" ? undefined : vi.fn() }));
vi.mock("firebase/storage", () => ({ ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn(), getStorage: vi.fn() }));
vi.mock("../../../lib/firebase", () => ({ firestore: {}, db: {}, auth: { currentUser: null }, storage: {}, googleProvider: {} }));
import { getSectionFields, SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { appliesNow, splitCommon } from "./inspectorState";

const f = (key: string) => ({ key });

describe("the few settings shown first (one-panel layout)", () => {
  it("every section with settings shows at least one straight away, and none is lost", () => {
    for (const { type } of SECTION_REGISTRY) {
      const fields = getSectionFields(type);
      const { common, rest } = splitCommon(fields);
      if (fields.length) expect(common.length, type).toBeGreaterThan(0);
      expect([...common, ...rest].map(x => x.key).sort(), type).toEqual(fields.map(x => x.key).sort());
    }
  });
  it("a short section shows everything; a long one keeps the rest for More choices, in order", () => {
    expect(splitCommon([f("a"), f("title")]).rest).toEqual([]);
    const long = ["a", "title", "b", "imageUrl", "c", "d"].map(f);
    expect(splitCommon(long).common.map(x => x.key)).toEqual(["title", "imageUrl"]);
    expect(splitCommon(long).rest.map(x => x.key)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("settings that wait on another one", () => {
  const fields = ["productSource", "manualSlugs", "productCategory"].map(f);
  it("shows the hand-picked list or the category only when that source is chosen", () => {
    expect(appliesNow(f("manualSlugs"), fields, { productSource: "manual" })).toBe(true);
    expect(appliesNow(f("manualSlugs"), fields, { productSource: "newest" })).toBe(false);
    expect(appliesNow(f("productCategory"), fields, { productSource: "category" })).toBe(true);
    expect(appliesNow(f("productCategory"), fields, {})).toBe(false);
  });
  it("always shows them on a section that has no source to choose", () => {
    expect(appliesNow(f("manualSlugs"), [f("manualSlugs")], {})).toBe(true);
    expect(appliesNow(f("title"), fields, {})).toBe(true);
  });
});
