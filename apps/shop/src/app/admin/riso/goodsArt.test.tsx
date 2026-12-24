import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { EmptyState } from "./components";
import { GoodsArt, GOODS_ART, goodsFor } from "./goodsArt";

const css = readFileSync(new URL("./frame.css", import.meta.url), "utf8");

describe("drawn products", () => {
  it("draws every one from the shared blocks, with no colour of its own and hidden from screen readers", () => {
    for (const name of GOODS_ART) {
      const html = renderToStaticMarkup(<GoodsArt name={name} />);
      expect(html, name).toContain('aria-hidden="true"');
      expect(html, name).not.toMatch(/fill=|stroke="|#[0-9a-f]{3}|NaN|undefined/i);
      for (const [, list] of html.matchAll(/class="([^"]+)"/g)) {
        for (const c of list.split(" ")) if (c !== "rp-goods") expect(css, `${name} .${c}`).toMatch(new RegExp(`\\.rp-goods [^{]*\\.${c}\\b`));
      }
    }
  });

  it("an empty page is drawn, never a photograph, and keeps the same three products each time", () => {
    const html = renderToStaticMarkup(<EmptyState title="No discounts yet" sketch="rows" />);
    expect(html).toContain("rp-goods");
    expect(html).not.toContain("<img");
    expect(goodsFor("No discounts yet")).toEqual(goodsFor("No discounts yet"));
    expect(new Set(goodsFor("No discounts yet")).size).toBe(3);
  });
});
