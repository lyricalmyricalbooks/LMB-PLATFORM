import { describe, expect, it } from "vitest";
import { addOnSelection, bookAddOns, PromotionProblem } from "./promotions";

describe("promotions file upload add-ons", () => {
  const book = {
    title: "Custom Portrait",
    addOns: [{ id: "art", label: "Reference photo", price: 15, kind: "file", accept: "images", maxMb: 5, required: true }],
  };

  it("parses file add-on configuration", () => {
    expect(bookAddOns(book)).toEqual([
      { id: "art", label: "Reference photo", price: 15, kind: "file", accept: "images", maxMb: 5, required: true },
    ]);
  });

  it("requires a valid uploaded file and rejects traversal paths or bad types", () => {
    expect(() => addOnSelection(book, [{ id: "art" }])).toThrow(PromotionProblem);
    expect(() =>
      addOnSelection(book, [
        { id: "art", file: { path: "order-uploads/../secret.png", name: "secret.png", contentType: "image/png", size: 1000 } },
      ])
    ).toThrow(PromotionProblem);
    expect(() =>
      addOnSelection(book, [
        { id: "art", file: { path: "order-uploads/pending/abc/test.svg", name: "test.svg", contentType: "image/svg+xml", size: 1000 } },
      ])
    ).toThrow(PromotionProblem);

    const valid = addOnSelection(book, [
      { id: "art", file: { path: "order-uploads/pending/abc/photo.jpg", name: "photo.jpg", contentType: "image/jpeg", size: 2048 } },
    ]);
    expect(valid.price).toBe(15);
    expect(valid.addOns[0].file?.name).toBe("photo.jpg");
  });
});
