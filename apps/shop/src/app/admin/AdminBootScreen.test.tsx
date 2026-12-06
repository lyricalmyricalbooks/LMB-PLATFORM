import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminBootScreen, BOOT_COLOURS } from "./AdminBootScreen";

// The loading screen paints before the admin's stylesheet arrives, so it copies the Colophon colours; they must stay
// equal to the tokens in riso/adminThemes.css.
const css = readFileSync(join(__dirname, "riso", "adminThemes.css"), "utf8");
const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim(), body: m[2] }));
const isNight = (sel: string) => /\.rp(:not\(\.studio-editor\))?\[data-rp-appearance="dark"\]/.test(sel);
const isDay = (sel: string) => sel.includes(':not([data-rp-appearance="dark"])');
const colophon = (night: boolean) => blocks.filter((b) => b.selector.includes('data-admin-look="colophon"')
  && (night ? isNight(b.selector) : isDay(b.selector)));
function token(night: boolean, name: string): string | undefined {
  let found: string | undefined;
  for (const b of colophon(night)) {
    const m = b.body.match(new RegExp(`${name}:\\s*([^;]+);`));
    if (m) found = m[1].trim().toLowerCase();
  }
  return found;
}

describe("admin loading screen", () => {
  for (const look of ["day", "night"] as const) {
    it(`uses the Colophon ${look} colours`, () => {
      for (const [name, value] of Object.entries(BOOT_COLOURS[look])) {
        expect(token(look === "night", name), `${look} ${name}`).toBe(value);
      }
    });
  }

  it("says it's opening, and offers Try again when the admin couldn't load", () => {
    const opening = renderToStaticMarkup(<AdminBootScreen />);
    expect(opening).toContain("Opening your admin…");
    expect(opening).toContain('role="status"');
    const failed = renderToStaticMarkup(<AdminBootScreen failed />);
    expect(failed).toContain("Your admin didn&#x27;t load");
    expect(failed).toContain("Try again");
    expect(failed).toContain('role="alert"');
  });
});
