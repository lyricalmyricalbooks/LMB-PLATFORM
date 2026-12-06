import { describe, expect, it } from "vitest";
import { cleanTags, hasTag, shopTags, withTag, withoutTag } from "./productTags";
import { planTag, undoPlan } from "./bulkChanges";

const tee = { id: "t", title: "Tee", tags: ["Summer", "staff pick"] };
const mug = { id: "m", title: "Mug", tags: ["summer "] };
const hat = { id: "h", title: "Hat" };

describe("tags", () => {
  it("treats case and spaces as one tag", () => {
    expect(cleanTags([" Summer", "summer", "", "staff  pick", "x".repeat(50)])).toEqual(["Summer", "staff pick", "x".repeat(40)]);
    expect(shopTags([tee, mug, hat])).toEqual([{ tag: "staff pick", count: 1 }, { tag: "Summer", count: 2 }]);
    expect(hasTag(mug, "SUMMER")).toBe(true);
    expect(hasTag(hat, "summer")).toBe(false);
    expect(withTag(tee, "summer")).toEqual(["Summer", "staff pick"]);
    expect(withTag(hat, "Gift")).toEqual(["Gift"]);
    expect(withoutTag(tee, "SUMMER")).toEqual(["staff pick"]);
  });

  it("adds or takes off a tag for the ticked products, and Undo puts them back", () => {
    const add = planTag([tee, hat], "summer", true);
    expect(add.changes.map((c) => [c.id, c.patch.tags])).toEqual([["h", ["summer"]]]);
    expect(add.changes[0]).toMatchObject({ from: "No tags", to: "summer" });
    expect(add.skipped).toEqual([{ id: "t", title: "Tee", reason: "has it already" }]);
    const off = planTag([tee, mug, hat], "Summer", false);
    expect(off.changes.map((c) => [c.id, c.patch.tags])).toEqual([["t", ["staff pick"]], ["m", []]]);
    expect(undoPlan([tee, mug, hat], off).map((c) => c.patch.tags)).toEqual([["Summer", "staff pick"], ["summer "]]);
    expect(undoPlan([hat], add)[0].patch.tags).toEqual([]);
    expect(planTag([tee], "  ", true).changes).toEqual([]);
  });
});
