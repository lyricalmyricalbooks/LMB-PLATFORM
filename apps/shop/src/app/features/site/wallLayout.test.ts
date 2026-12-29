import { describe, expect, it } from "vitest";
import { longestWord, wallCells, wallCss, wallWordsAt, type WallCell } from "./wallLayout";

/** Places cells the way a grid does (left to right, never going back) and says how many squares are left empty. */
function holes(cells: WallCell[], width: number, size: (c: WallCell) => [number, number]) {
  const taken = new Set<string>();
  let row = 0, col = 0, last = 0;
  for (const cell of cells) {
    const [across, down] = size(cell);
    for (;; col++) {
      if (col + across > width) { col = 0; row++; }
      if (Array.from({ length: across }, (_, i) => `${row}:${col + i}`).every((k) => !taken.has(k))) break;
    }
    for (let r = 0; r < down; r++) for (let c = 0; c < across; c++) taken.add(`${row + r}:${col + c}`);
    last = Math.max(last, row + down);
    col += across;
  }
  return last * width - taken.size;
}

describe("the wall", () => {
  it("never leaves a hole, whatever the number of products, columns or a large first one", () => {
    for (let count = 1; count <= 40; count++) for (const large of [true, false]) for (const columns of [2, 3, 4, 5, 6]) for (const phone of [1, 2]) {
      const cells = wallCells(count, large, columns, phone);
      expect(cells).toHaveLength(count);
      expect(holes(cells, columns, (c) => [c.across, c.down]), `${count} on a computer, ${columns} across, large ${large}`).toBe(0);
      expect(holes(cells, 2, (c) => [c.phone, 1]), `${count} on a phone, ${phone} across, large ${large}`).toBe(0);
    }
  });
  it("draws twelve products and the words as the approved picture has them", () => {
    expect(wallCells(13, true).map((c) => `${c.across}x${c.down}`)).toEqual(["2x2", ...Array(12).fill("1x1")]);
  });
  it("puts the words after the fourth product, or last when there are fewer", () => {
    expect([wallWordsAt(12, undefined), wallWordsAt(2, undefined), wallWordsAt(12, 0), wallWordsAt(12, "6"), wallWordsAt(3, 9)]).toEqual([4, 2, 0, 6, 3]);
  });
  it("sizes words by the longest one and writes only what the owner set", () => {
    expect(longestWord("Made to be worn hard")).toBe(4);
    expect(wallCss({})).toBe("");
    expect(wallCss({ wallLineWidth: 0, wallCellHeight: 400, wallWordsColor: "#ffffff" })).toMatch(/--wall-line:0px;--wall-h:400px;--wall-h-phone:225px;--wall-words:#ffffff;--wall-words-ink:#/);
  });
});
