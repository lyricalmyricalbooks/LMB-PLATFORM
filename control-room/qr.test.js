// The codes on flyers (qr.js): compared with grids made by another QR library (qrcode-generator, level M), so a code that
// a phone couldn't read fails here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { qrGrid, qrSvg } from "./qr.js";

const print = (grid) => createHash("sha256").update(grid.map((row) => row.map((on) => (on ? "1" : "0")).join("")).join("\n")).digest("hex").slice(0, 16);
/** The text, the mask that library picked, how many squares wide, and a print of its grid. */
const KNOWN = [
  ["go", 2, 21, "ae6c8f63e5cf4173"],
  ["https://a.example", 1, 25, "a319274e3c8fb08d"],
  ["https://platform.example/go/potters", 7, 29, "e62d565db32fcaae"],
  ["https://platform.example/go/bakers-at-the-saturday-market", 7, 33, "1eff4a389dea8be6"],
  ["https://platform.example/go/potters?a=longlonglonglonglonglonglonglonglonglonglonglong", 4, 41, "84f2b5dc2d9135b8"],
  ["https://platform.example/go/x?a=longlonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglong", 4, 49, "852270ad6b8d1915"],
  ["https://platform.example/go/x?a=longlonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglonglong", 6, 57, "45b267999a39189e"],
];

test("codes match another library's, from the shortest link to the longest", () => {
  for (const [text, mask, size, known] of KNOWN) {
    const grid = qrGrid(text, { mask });
    assert.equal(grid.length, size, text);
    assert.equal(print(grid), known, text);
  }
});

test("a code picks a mask by itself, keeps its three corners, and refuses what doesn't fit", () => {
  const grid = qrGrid("https://platform.example/go/potters");
  for (const [y, x] of [[0, 0], [0, grid.length - 7], [grid.length - 7, 0]]) assert.ok([0, 1, 2, 3, 4, 5, 6].every((i) => grid[y][x + i] && grid[y + 6][x + i] && grid[y + i][x]));
  assert.match(qrSvg("https://platform.example/go/potters"), /^<svg /);
  assert.throws(() => qrGrid("x".repeat(400)));
});
