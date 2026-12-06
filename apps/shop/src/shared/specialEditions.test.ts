import { describe, it, expect } from "vitest";
import { editionSummary, nextEditionNumber } from "./specialEditions";

describe("specialEditions", () => {
  it("gates special edition badges to bookshops", () => {
    const book = { signed: true, numbered: true, editionSize: 100, printMethod: "Risograph" };
    expect(editionSummary(book, null, "clothing")).toBeNull();
    const res = editionSummary(book, null, "books");
    expect(res).toEqual({
      badges: ["Signed", "Numbered Edition of 100", "Risograph"],
      label: "Signed · Numbered Edition of 100 · Risograph",
      remaining: 100,
      soldOut: false,
    });
  });

  it("computes sequential edition numbers cleanly until sold out", () => {
    expect(nextEditionNumber(50, 0)).toBe(1);
    expect(nextEditionNumber(50, 49)).toBe(50);
    expect(nextEditionNumber(50, 50)).toBeNull();
  });
});
