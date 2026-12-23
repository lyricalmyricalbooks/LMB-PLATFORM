import { describe, expect, it } from "vitest";
import { bestSellers, takingsByChannel, takingsTrend, type TrendSale } from "./salesTrend";
import { photoFinder } from "./productPhotos";
import { productPhoto } from "./productPhoto";

const sale = (date: string, amount: number, extra: Partial<TrendSale> = {}): TrendSale => ({ date, amount, channel: "Website", cur: "CAD", lines: [{ id: "mug", title: "Mug", qty: 1 }], ...extra });
const TODAY = "2026-12-23";

describe("takings along the period", () => {
  it("draws days for a month, weeks for a season, months and years for longer, and never loses a sale", () => {
    for (const [from, step, count] of [["2026-11-24", "day", 30], ["2026-09-25", "week", 13], ["2026-01-05", "month", 12], ["2022-05-01", "year", 5]] as const) {
      const trend = takingsTrend([sale(from, 10), sale("2026-12-23", 5)], TODAY, from)!;
      expect([trend.step, trend.bars.length]).toEqual([step, count]);
      expect(trend.bars.reduce((n, b) => n + b.amount, 0)).toBe(15);
      expect(trend.bars[0].amount).toBe(10);
      expect(trend.bars.at(-1)!.amount).toBe(5);
    }
  });
  it("keeps to the currency that took the most, and is nothing without takings", () => {
    const mixed = [sale(TODAY, 10), sale(TODAY, 40, { cur: "USD", channel: "Fair" })];
    expect(takingsTrend(mixed, TODAY)).toMatchObject({ currency: "USD" });
    expect(takingsByChannel(mixed, "USD")).toEqual([{ channel: "Fair", amount: 40 }]);
    expect(takingsTrend([], TODAY)).toBeNull();
    expect(takingsTrend([sale(TODAY, 0)], TODAY)).toBeNull();
  });
  it("adds a product's website and stockroom sales together by its title", () => {
    expect(bestSellers([sale(TODAY, 1), sale(TODAY, 1, { lines: [{ id: "item-9", title: "mug ", qty: 3 }, { id: "tea", title: "Tea", qty: 2 }] })]).map((b) => [b.title, b.qty])).toEqual([["Mug", 4], ["Tea", 2]]);
  });
});

describe("product photos", () => {
  it("finds the first still photo by id, address or title", () => {
    const books = [{ id: "b1", slug: "mug", title: "Stoneware Mug", photos: [{ url: "v.mp4", type: "video" }, { url: "mug.webp" }] }, { id: "b2", title: "Old", coverImage: "old.jpg" }, { id: "b3", title: "None" }];
    const find = photoFinder(books);
    expect([find({ id: "b1" }), find({ id: "mug" }), find({ title: " stoneware  mug" }), find({ id: "b2" }), find({ id: "b3", title: "None" })]).toEqual(["mug.webp", "mug.webp", "mug.webp", "old.jpg", ""]);
    expect(productPhoto({ photos: ["plain.jpg"] })).toBe("plain.jpg");
  });
});
