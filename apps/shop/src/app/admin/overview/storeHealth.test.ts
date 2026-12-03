import { describe, expect, it } from "vitest";
import { adminWordsFor } from "../sells";
import { buildStoreHealth } from "./storeHealth";

describe("buildStoreHealth", () => {
  it("returns empty list when live products have photos, stock, and readiness is ok", () => {
    const items = buildStoreHealth({
      books: [{ id: "1", title: "Book", status: "published", stockCount: 5, photoUrl: "https://img.example/1.jpg", weightGrams: 200 }],
      readiness: [{ id: "payments", label: "Payments ready", detail: "", action: "Open", tab: "payments", status: "ok" }],
    });
    expect(items).toEqual([]);
  });

  it("flags missing photos, out-of-stock, drafts, and readiness warnings with shop-type words", () => {
    const w = adminWordsFor("clothing");
    const items = buildStoreHealth({
      books: [
        { id: "1", title: "Tee", status: "published", trackInventory: true, stockLevel: 0 },
        { id: "2", title: "Cap", status: "draft", stockCount: 3, photoUrl: "https://img.example/2.jpg" },
      ],
      readiness: [{ id: "shipping", label: "Add shipping rates", detail: "Pick where you ship.", action: "Set up", tab: "shipping", status: "warn" }],
      w,
    });
    expect(items.map((i) => i.id)).toEqual(["missing-photos", "out-of-stock", "drafts", "ready-shipping"]);
    expect(items[0].label).toContain("product");
    expect(items[0].label).not.toContain("book");
  });

  it("skips product checks for services-only shops", () => {
    const items = buildStoreHealth({
      books: [{ id: "1", title: "Unused", status: "draft", stock: 0 }],
      readiness: [],
      services: true,
    });
    expect(items).toEqual([]);
  });
});
