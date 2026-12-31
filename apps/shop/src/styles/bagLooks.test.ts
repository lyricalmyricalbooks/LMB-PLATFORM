import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/bag-looks.css", "utf8");
const drawer = readFileSync("src/app/components/CartDrawer.tsx", "utf8");

describe("bag looks keep the shopper's controls", () => {
  // The review of a changed bag is also a .space-y-2 in the total block, so a look must name the ledger itself.
  it("hides only the subtotal and shipping lines, never the review of a changed bag", () => {
    expect(drawer).toContain("fm-bag-ledger");
    expect(css).not.toContain(".space-y-2");
  });

  it("never hides the delivery estimate, discount code or order note", () => {
    expect(css).not.toMatch(/> :not\(ul\)\s*\{[^}]*display:\s*none/);
  });

  // Several lines of small print can't each be put in the same grid cell: the holder is placed, once.
  it("places a line's small print as one block, so the lines never overlap", () => {
    expect(drawer).toContain("fm-bag-metas");
    expect(css).not.toMatch(/(?:> p|metas > p)\s*\{[^}]*grid-row/);
  });

  // Numbers and pictures can each be switched off: a number must never take a grid cell of its own.
  it("keeps the line number on the picture, and the grid whole without one", () => {
    expect(css).toContain(":has(> .fm-bag-thumb) > .fm-bag-num { position: absolute");
    expect(css).toContain(":not(:has(> .fm-bag-thumb)) { grid-template-columns");
  });

  it("wraps the line controls and keeps the bag page's heading in the flow", () => {
    expect(css).toContain(":has(> .fm-bag-qty) { flex-wrap: wrap");
    expect(css).toContain("&.fm-bag-page .fm-bag-head { position: static; }");
  });
});
