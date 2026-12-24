import { describe, expect, it } from "vitest";
import { DETAILS_SUBTABS, subTabForBookTab, subTabForSection } from "./bookEditorTabs";

describe("bookEditorTabs", () => {
  it("exposes all 5 product editor sub-tabs in order", () => {
    expect(DETAILS_SUBTABS.map((t) => t.id)).toEqual(["basics", "pricing", "shipping", "more", "all"]);
  });

  it("maps jump-list sections and legacy BookTabs to the matching sub-tab", () => {
    expect(subTabForSection("media")).toBe("basics");
    expect(subTabForSection("editions")).toBe("pricing");
    expect(subTabForSection("pricing")).toBe("pricing");
    expect(subTabForSection("stock-level")).toBe("pricing");
    expect(subTabForSection("customs")).toBe("shipping");
    expect(subTabForSection("seo")).toBe("more");

    expect(subTabForBookTab("pricing", "retailPrice")).toBe("pricing");
    expect(subTabForBookTab("details", "title")).toBe("basics");
    expect(subTabForBookTab("inventory")).toBe("shipping");
    expect(subTabForBookTab("seo", "slug")).toBe("more");
  });
});
