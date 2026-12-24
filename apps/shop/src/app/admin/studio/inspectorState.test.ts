import { describe, expect, it } from "vitest";
import { positionBlock, siblingsOf, blockMoveRoom, moveBlockBy, tabAfterSelection, withDeviceHidden } from "./inspectorState";

const b = (id: string, children?: any[]) => ({ id, type: "text", ...(children ? { children } : {}) }) as any;

describe("tabAfterSelection", () => {
  it("keeps the tab for another section of the same kind", () => {
    expect(tabAfterSelection("background", "Hero", "Hero")).toBe("background");
    expect(tabAfterSelection("visibility", "Hero", "Hero")).toBe("visibility");
  });
  it("goes back to Content when the kind changes or the tab is unknown", () => {
    expect(tabAfterSelection("background", "Hero", "Gallery")).toBe("content");
    expect(tabAfterSelection("nope", "Hero", "Hero")).toBe("content");
    expect(tabAfterSelection("background", undefined, "Hero")).toBe("content");
  });
});

describe("moving a block among its siblings", () => {
  const list = [b("a"), b("b", [b("c"), b("d")]), b("e")];
  it("jumps to a nested position without moving another group or changing linked content", () => {
    const linked = { ...b("shared"), sharedBlockId: "source", hidden: true };
    const tree = [list[0], b("group", [linked, b("two"), b("three")]), list[1]];
    const moved = positionBlock(tree, "shared", 2);
    expect(siblingsOf(moved, "shared")?.map(item => item.id)).toEqual(["two", "three", "shared"]);
    expect(moved[1].children![2]).toBe(linked);
    expect(tree[1].children![0]).toBe(linked);
    expect(moved[2]).toBe(tree[2]);
    expect(positionBlock(moved, "shared", 0)).toEqual(tree);
    for (const to of [-1, 0.5, 2, 3, NaN]) expect(positionBlock(moved, "shared", to)).toBe(moved);
    expect(positionBlock(tree, "missing", 1)).toBe(tree);
  });
  it("reports where there is room", () => {
    expect(blockMoveRoom(list, "a")).toEqual({ up: false, down: true });
    expect(blockMoveRoom(list, "e")).toEqual({ up: true, down: false });
    expect(blockMoveRoom(list, "c")).toEqual({ up: false, down: true });
    expect(blockMoveRoom(list, "missing")).toEqual({ up: false, down: false });
  });
  it("moves one place at the block's own level", () => {
    expect(moveBlockBy(list, "a", 1).map(x => x.id)).toEqual(["b", "a", "e"]);
    expect(moveBlockBy(list, "e", -1).map(x => x.id)).toEqual(["a", "e", "b"]);
    const nested = moveBlockBy(list, "c", 1);
    expect(nested[1].children!.map(x => x.id)).toEqual(["d", "c"]);
    expect(nested.map(x => x.id)).toEqual(["a", "b", "e"]);
  });
  it("leaves the list alone at the ends", () => {
    expect(moveBlockBy(list, "a", -1)).toBe(list);
    expect(moveBlockBy(list, "e", 1)).toBe(list);
    expect(moveBlockBy(list, "missing", 1)).toBe(list);
  });
});

describe("withDeviceHidden", () => {
  it("writes responsive[device].hidden and keeps the other overrides", () => {
    const next = withDeviceHidden({ mobile: { align: "center" }, tablet: { hidden: true } }, "mobile", true);
    expect(next).toEqual({ mobile: { align: "center", hidden: true }, tablet: { hidden: true } });
  });
  it("removes the flag when switched off, whichever size is previewed", () => {
    expect(withDeviceHidden({ tablet: { hidden: true } }, "tablet", false).tablet.hidden).toBeUndefined();
    expect(withDeviceHidden(undefined, "mobile", true)).toEqual({ mobile: { hidden: true } });
  });
});
