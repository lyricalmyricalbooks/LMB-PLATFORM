import { describe, expect, it } from "vitest";
import { ownProducts, shownProduct, standInProducts } from "./standInProducts";
import { missingFrom, placeAddHere } from "./StudioAddHere";
import { yoursItems, stillTheSample } from "./yoursPrompt";
import { starterOf } from "./makeItYours";
import { fittedColumns, withProductsOnHome } from "../../features/site/merchandising";

const design = { themeBase: { id: "starter-denim" } } as any;
const mine = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `own-${i}`, slug: `own-${i}`, title: `Own ${i}`, categories: [] }));

describe("the starter's samples in the designer", () => {
  it("fills an empty shop, steps back one for each product and leaves at four", () => {
    const all = standInProducts(design, [], "clothing");
    expect(all.length).toBeGreaterThan(4);
    expect(all.every(p => p.sample)).toBe(true);
    expect(standInProducts(design, mine(1), "clothing")).toHaveLength(all.length - 1);
    expect(standInProducts(design, mine(3), "clothing")).toHaveLength(all.length - 3);
    expect(standInProducts(design, mine(4), "clothing")).toEqual([]);
  });
  it("stays away without a starter, in a services shop and beside example products", () => {
    expect(standInProducts({} as any, [], "clothing")).toEqual([]);
    expect(standInProducts(design, [], "services")).toEqual([]);
    expect(standInProducts(design, [{ ...mine(1)[0], isExample: true }], "clothing")).toEqual([]);
  });
  it("never counts a sample as the shop's own", () => {
    expect(ownProducts([...mine(2), ...standInProducts(design, mine(2), "clothing")])).toHaveLength(2);
    expect(shownProduct([], "straight-jean")).toBe("");
  });
});

describe("rows for a small shop", () => {
  it("shares the width between one, two or three products", () => {
    expect([0, 1, 2, 3, 4].map(n => fittedColumns(n, 4))).toEqual([4, 1, 2, 3, 4]);
    expect(fittedColumns(2, 4, false)).toBe(4);
    expect(fittedColumns(3, 2)).toBe(2);
  });
  const row = (settings: any) => [{ type: "ProductShowcaseGridSection", settings }];
  const words = { title: "New", link: "All" };
  it("shows the shop's own when a row of the starter's picks finds none", () => {
    const [s] = withProductsOnHome(row({ productSource: "manual", manualSlugs: "snapper, strawberry" }), mine(1), [], words);
    expect(s.settings).toMatchObject({ productSource: "newest", __standIn: true });
    expect(s.settings.__samples).toBeUndefined();
  });
  it("decides on the shop's own products, not the samples", () => {
    const samples = [{ id: "s", slug: "snapper", sample: true }], rows = row({ productSource: "manual", manualSlugs: "snapper" });
    expect(withProductsOnHome(rows, samples, [], words)).toBe(rows);
    expect(withProductsOnHome(rows, [...mine(1), ...samples], [], words)[0].settings).toMatchObject({ productSource: "newest", __samples: true });
  });
});

describe("putting your own product there", () => {
  it("stands beside the sample, on the side with room, whole on the screen", () => {
    const size = { width: 360, height: 560 }, screen = { width: 1440, height: 900 };
    expect(placeAddHere({ left: 60, top: 150, width: 300, height: 400 }, size, screen)).toEqual({ left: 376, top: 150 });
    expect(placeAddHere({ left: 1100, top: 700, width: 300, height: 400 }, size, screen)).toEqual({ left: 724, top: 324 });
    expect(placeAddHere(null, size, screen)).toEqual({ left: 540, top: 170 });
  });
  it("asks for a photo, a name, a price and how many", () => {
    const p = { key: 1, file: new File([], "a.jpg"), url: "", name: "Vase", price: "20", stock: "1" };
    expect(missingFrom(p, false)).toBeNull();
    expect(missingFrom({ ...p, file: null }, false)?.field).toBe("photo");
    expect(missingFrom({ ...p, name: " " }, false)?.field).toBe("name");
    expect(missingFrom({ ...p, price: "0" }, false)?.field).toBe("price");
    expect(missingFrom({ ...p, stock: "-1" }, false)?.field).toBe("stock");
  });
  it("is the second thing in Make it yours, and never called a sample part", () => {
    const d = { ...starterOf(design)?.theme.design, ...design };
    const items = yoursItems({ design: d, live: null, lookSeen: false, product: false });
    if (items.length) { expect(items[1]).toMatchObject({ id: "product", done: false }); expect(stillTheSample(items, d).text).not.toContain("product"); }
    expect(yoursItems({ design: d, live: null, lookSeen: false }).some(i => i.id === "product")).toBe(false);
  });
});
