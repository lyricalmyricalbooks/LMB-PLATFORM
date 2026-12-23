// Forced style rules (`!important`) in the storefront's own styles can beat what an owner picks in Studio, so a
// starter's look stops answering a control (starter playbook, "How Studio handles many different starters").
// This list only goes down: a file may not gain forced rules. When you remove some, lower its number here.
// The Studio control audit (scripts/studio-control-audit.mjs) finds the controls a forced rule beats.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const CEILING: Record<string, number> = {
  "BookDetail.tsx": 8,
  "StoreHeader.tsx": 2,
  "StorefrontThemeStyle.tsx": 17,
  "cardTypography.ts": 22,
  "cartDrawerStyle.ts": 1,
  "checkoutSlipStyle.ts": 9,
  "colorSchemes.ts": 4,
  "designTokens.ts": 6,
  "footerStyle.ts": 59,
  "headerLayout.ts": 16,
  "headerReveal.ts": 1,
  "phoneHeader.ts": 1,
  "photoShapes.ts": 4,
  "productPageStyle.ts": 55,
  "smallPrint.ts": 5,
  "softPagesStyle.ts": 16,
  "storefrontRegions.ts": 3,
  "supportStyle.ts": 3,
  "templateStyles.ts": 141,
  "themeTokens.ts": 12,
  // The owner's own pick for these words (size, bold, italic, colour). It has to beat the forced rules above, or the bar over the words does nothing.
  "wordStyles.ts": 1,
};

const here = join(process.cwd(), "src/app/features/site");
const count = (file: string) => (readFileSync(join(here, file), "utf8").match(/!important/g) || []).length;

describe("forced style rules only go down", () => {
  const files = readdirSync(here).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
  it.each(files)("%s has no more forced rules than before", (file) => {
    const n = count(file);
    expect(n, `${file} has ${n} forced rules (!important), more than its ${CEILING[file] ?? 0}. Use a stronger selector or a Studio setting instead, or lower the ceiling when you remove some.`).toBeLessThanOrEqual(CEILING[file] ?? 0);
  });
  it("every ceiling is the real count, so removed rules can't come back", () => {
    for (const [file, ceiling] of Object.entries(CEILING)) expect(count(file), `${file}: lower its ceiling to ${count(file)}`).toBe(ceiling);
  });
});
