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
});
