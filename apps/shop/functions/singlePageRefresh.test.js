import { describe, it, expect } from "vitest";
const { buildSinglePageRefreshTask, patchStorefrontDataEntry } = require("./singlePageRefresh");

describe("singlePageRefresh", () => {
  it("builds route-scoped single-page refresh tasks", () => {
    expect(buildSinglePageRefreshTask({ shopId: "press-a", kind: "books", slug: "winter notes" })).toMatchObject({
      shopId: "press-a",
      route: "/books/winter%20notes",
    });
  });

  it("patches a single product in storefront-data.json without dropping other entries", () => {
    const initial = { books: [{ id: "b1", title: "Old", price: 20, stock: 5 }, { id: "b2", title: "Two", price: 15, stock: 2 }] };
    const patched = patchStorefrontDataEntry(initial, { id: "b1", title: "New Title", price: 24, stock: 0, status: "published" });
    expect(patched.books).toHaveLength(2);
    expect(patched.books[0]).toMatchObject({ id: "b1", title: "New Title", price: 24, stock: 0 });
    expect(patched.books[1].id).toBe("b2");
  });
});
