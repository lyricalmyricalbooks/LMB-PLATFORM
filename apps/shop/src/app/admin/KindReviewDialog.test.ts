import { describe, expect, it } from "vitest";
import { kindsToCheck } from "./KindReviewDialog";

const kind = { id: "hg-3-11", path: "Home & Garden > Decor > Candles" };

describe("kindsToCheck", () => {
  it("lists products with no kind or a kind still following the suggestion", () => {
    const books = [
      { id: "a", kind: "other", title: "Candle" },
      { id: "b", kind: "other", title: "Lamp", standardKind: { ...kind, auto: true } },
    ];
    expect(kindsToCheck(books).map((b) => b.id)).toEqual(["a", "b"]);
  });

  it("leaves out confirmed kinds, books, e-books, gift cards and examples", () => {
    const books = [
      { id: "confirmed", kind: "other", standardKind: kind },
      { id: "book", kind: "book" },
      { id: "no-kind" },
      { id: "ebook", kind: "ebook" },
      { id: "gift", kind: "other", productType: "giftCard" },
      { id: "example", kind: "other", isExample: true },
    ];
    expect(kindsToCheck(books)).toEqual([]);
  });

  it("treats a broken saved kind as missing", () => {
    expect(kindsToCheck([{ id: "x", kind: "other", standardKind: { id: "" } }]).map((b) => b.id)).toEqual(["x"]);
  });
});
