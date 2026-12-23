import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { dateFormat } from "../../shared/dateFormats";

// What made the admin slow for a shop with years of records (docs/agent-notes/admin/2026-12-23-admin-speed.md).
// `pnpm run test:admin-speed` measures the pages themselves.
const root = join(__dirname, "../../../../..");
const cssIn = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true, recursive: true })
  .filter((f) => f.isFile() && f.name.endsWith(".css")).map((f) => join(f.parentPath, f.name));
const FILES = [...cssIn("apps/shop/src/app/admin"), ...cssIn("shared/admin-look"), ...cssIn("control-room")];

const LAST_ROW = /tr:(?:last-child|nth-last-child|last-of-type|only-child)[^,{}]*[ >]+(?:td|th|\*)/;
const HAS_ANYTHING = /:has\(\s*(?:>\s*)?(?:\*|:not\()/;
const slow = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "").split("}")
  .map((rule) => rule.slice(rule.lastIndexOf("{", rule.lastIndexOf("{") - 1) + 1).split("{")[0].trim())
  .filter((selector) => LAST_ROW.test(selector) || HAS_ANYTHING.test(selector));

describe("admin speed", () => {
  test("no style rule makes the browser recheck a whole page or table when one thing is added", () => {
    expect(slow(".a tbody tr:last-child td { border: 0 }")).toHaveLength(1);
    expect(slow("@media (max-width: 9px) { .a tr:last-child > * { border: 0 } }")).toHaveLength(1);
    expect(slow(".a:has(> :not([hidden])) { gap: 0 } .b tr:last-child { --rp-row-line: 0 }")).toHaveLength(1);
    expect(FILES.length).toBeGreaterThan(20);
    for (const file of FILES) {
      expect(slow(readFileSync(file, "utf8")), `${file}: for a last row set --rp-row-line on the row; for :has() name what must be there`).toEqual([]);
    }
  });

  test("a date format is made once and gives the same words as a fresh one", () => {
    const options = { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto" } as const;
    const day = new Date("2026-12-23T03:00:00Z");
    expect(dateFormat("en-CA", options)).toBe(dateFormat("en-CA", { ...options }));
    expect(dateFormat("en-CA", options)).not.toBe(dateFormat("en-CA", { ...options, timeZone: "UTC" }));
    expect(dateFormat("en-CA", options).format(day)).toBe(day.toLocaleDateString("en-CA", options));
  });
});
