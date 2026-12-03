import { describe, expect, it } from "vitest";
import { withStandardKind } from "./ProductKindField";

describe("saving a product's kind and details", () => {
  it("always saves a kind, and tidies the details the owner set", () => {
    const saved = withStandardKind({ title: "Moth Tee", typeId: "tops", kindDetails: { color: ["navy", "navy", "~ Bone "], "Bad": ["x"] } });
    expect(saved.standardKind?.id).toBeTruthy();
    expect(saved.kindDetails).toEqual({ color: ["navy", "~Bone"] });
    expect(withStandardKind({ title: "x", kindDetails: {} }).kindDetails).toEqual({});
    expect("kindDetails" in withStandardKind({ title: "x" })).toBe(false);
  });
});
