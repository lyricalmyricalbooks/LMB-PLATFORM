import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { TileArt, TILE_ART } from "./tileArt";

const css = readFileSync(new URL("./board.css", import.meta.url), "utf8");

describe("tile illustrations", () => {
  it("draws every one from the shared blocks, with no colour of its own and hidden from screen readers", () => {
    for (const name of TILE_ART) {
      const html = renderToStaticMarkup(<TileArt name={name} />);
      expect(html, name).toContain('aria-hidden="true"');
      expect(html, name).not.toMatch(/fill=|stroke="|#[0-9a-f]{3}|NaN|undefined/i);
      for (const [, list] of html.matchAll(/class="([^"]+)"/g)) {
        for (const c of list.split(" ")) if (c !== "rp-tileart") expect(css, `${name} .${c}`).toMatch(new RegExp(`\\.rp-tileart [^{]*\\.${c}\\b`));
      }
    }
  });
});
