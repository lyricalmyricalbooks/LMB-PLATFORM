// Old prices in another currency: changed at the owner's rate, and only the old shop's own (move/moveProducts.ts).
import { describe, expect, it } from "vitest";
import { changedPrice, planMoveProducts } from "./moveProducts";
import { otherCurrency, rateOf } from "./runParts";

const csv = ["Handle,Title,Option1 Name,Option1 Value,Variant Price,Variant Compare At Price,Status", "mug,Mug,Size,Small,20,25,active", "mug,,Size,Large,30,,active", "pin,Pin,Title,Default Title,3.10,,active"].join("\n");
const plan = (rate?: number) => planMoveProducts({ csvs: [csv], files: [], books: [], keepOptions: true, rate });
const found = { csvs: [csv], currency: "USD" } as any;

describe("prices in another currency", () => {
  it("rounds to a tidy price and never to nothing", () => {
    expect([changedPrice(20, 1.37), changedPrice(3.1, 1.37), changedPrice(0.1, 0.5), changedPrice(0, 1.37), changedPrice(12.99, 1)]).toEqual([27, 4.25, 0.25, 0, 12.99]);
  });
  it("changes the product, its sale price and every choice", () => {
    const before = plan().items, after = plan(1.5).items;
    expect(after.map((i) => i.price)).toEqual(before.map((i) => changedPrice(i.price, 1.5)));
    const text = JSON.stringify(after);
    expect(text).toMatch(/45/); // the large mug, 30
    expect(text).not.toMatch(/"price":30\b/);
  });
  it("only when the shop sells in something else, and the owner wants it", () => {
    expect(otherCurrency(found, [])).toBe("USD");
    expect(otherCurrency({ ...found, currency: "CAD" }, [])).toBe("");
    expect(rateOf({ found, files: [], priceRate: 1.4 })).toBe(1.4);
    expect(rateOf({ found, files: [], priceRate: 1.4, prices: "keep" })).toBe(1);
    expect(rateOf({ found: { ...found, currency: "" }, files: [], priceRate: 1.4 })).toBe(1);
  });
});
