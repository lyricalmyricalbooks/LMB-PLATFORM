// Every source file under src/ must be reachable from a page the build serves (the *.html entry scripts), following
// static imports, `import()` and `import.meta.glob`. A file only tests reach is unused code and fails here, so leftovers
// can't pile up again (admin clean-up, 11 November 2026). Delete the file, or wire it in; a file kept on purpose goes in
// KEPT with its reason.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const src = path.join(root, "src");
const EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs"];

/** Kept although no page reaches them. */
const KEPT: Record<string, string> = {
  "src/app/admin/bulkKind.ts": "tested rule for bulk kind changes, not wired yet",
  "src/app/admin/lineSheet.ts": "tested line sheet builder, not wired yet",
  "src/app/admin/orderTabs.ts": "tested order tab rules, not wired yet",
  "src/shared/documentKit.ts": "tested shared document rules, not wired yet",
  "src/app/admin/stockroom/moneyDue.ts": "tested money-due list for the cash flow forecast and balance sheet, read by those pages once built",
  "src/app/admin/studio/themeReadability.ts": "test helper: the theme readability sweep",
  "src/app/admin/studio/themeCheck.ts": "test helper: every look and starter only sets keys Studio can change (Import a theme file left on 26 November 2026)",
  "src/app/admin/studio/starterScreens.ts": "the starter screen list, walked by scripts/starter-check.mjs (starter playbook part 1)",
  "src/app/features/site/storefrontColorScan.ts": "test helper: the storefront colour scan",
  "src/app/admin/studio/studioPerf.bench.ts": "benchmark, run by hand",
  "src/shared/membershipRules.ts": "memberships rules the server uses now; the Members and Membership pages read it in M1c",
  "src/app/admin/bulkEditor.ts": "tested bulk catalog editor rules, ready for admin Products table wiring",
  "src/app/admin/globalShortcuts.ts": "tested global admin keyboard shortcut matcher, ready for admin shell wiring",
  "src/app/admin/liveAlerts.ts": "tested operational alert prioritization rules, ready for admin header wiring",
  "src/app/admin/studio/appBlocks.ts": "tested Studio app block slot & payload validator",
  "src/app/admin/studio/collaboration.ts": "tested Studio 3-way draft merge & comment helpers",
  "src/app/features/site/agentDiscovery.ts": "tested agent-commerce.json & enhanced llms.txt builders used by build/publish scripts",
  "src/app/features/site/experiments.ts": "tested deterministic A/B experiment bucketing & z-test significance helpers",
  "src/shared/b2bPriceLists.ts": "shared B2B wholesale price list & MOQ rules compiled to functions/shared/",
  "src/shared/bookingsPlan6.ts": "shared Bookings Plan 6 recurring, waitlist & video rules compiled to functions/shared/",
  "src/shared/emailFlows.ts": "shared lifecycle email automation rules read by functions/lifecycleFlows.js",
  "src/shared/onix3.ts": "shared bookshop-gated ONIX 3.0 feed builder compiled to functions/shared/",
  "src/shared/localSeo.ts": "shared LocalBusiness NAP audit & Google Local Inventory Feed XML builder compiled to functions/shared/",
  "src/app/lib/cwvInsights.ts": "tested Core Web Vitals p75 evaluator & AVIF/WebP srcset helpers",
  "src/app/features/site/crawlBudget.ts": "tested URL canonicalizer, faceted robots rules, 404 ranker & orphan detector",
  "src/app/lib/aiReferrals.ts": "tested AI search referrer classifier & revenue attribution aggregator",
  "src/app/features/site/geoAnswerBlocks.ts": "tested Answer-First GEO summary & 90-day freshness helpers",
  "src/app/admin/seoCoach.ts": "tested plain-English SEO health audit, SERP preview, OG SVG card & zero-result search helpers",
  "src/app/admin/stockroom/tillOffline.ts": "tested offline IndexedDB/localStorage fair queue and stock reconciliation helpers",
  "src/app/admin/stockroom/tillCustomer.ts": "tested counter customer lookup and gift card/store credit/loyalty stacking helpers",
  "src/app/admin/stockroom/tillTender.ts": "tested split-tender payment validation, tips, and QR/email/SMS receipt helpers",
  "src/app/admin/stockroom/tillDrawer.ts": "tested end-of-day cash drawer reconciliation and Z-report helpers",
  "src/app/admin/onboardingTracks.ts": "tested path-aware 5-step onboarding tracks, sample store toggle, and practice order helpers",
  "src/app/admin/launchGate.ts": "tested country starter defaults, 5-point Go-Live Gate, and practice mode banner helpers",
};

const isTest = (f: string) => /\.test\.|\.bench\.|\/fixtures?\/|\/testdata\//.test(f) || f.endsWith(".d.ts");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") out.push(...walk(p)); }
    else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

function resolve(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(src, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else if (spec.startsWith("/src/")) base = path.join(root, spec);
  else return null;
  for (const c of [base, ...EXTS.map(e => base + e), ...EXTS.map(e => path.join(base, "index" + e))]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

function globFiles(from: string, pattern: string, files: string[]): string[] {
  const abs = path.resolve(path.dirname(from), pattern);
  const re = new RegExp("^" + abs.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "(?:.*/)?").replace(/\*/g, "[^/]*") + "$");
  return files.filter(f => re.test(f));
}

const IMPORT = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]|import\.meta\.glob[^(]*\(\s*['"]([^'"]+)['"]/g;

function unusedFiles(): string[] {
  const files = walk(src);
  const edges = new Map<string, string[]>();
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    const next: string[] = [];
    for (const m of text.matchAll(IMPORT)) {
      if (m[4]) { next.push(...globFiles(f, m[4], files)); continue; }
      const r = resolve(f, m[1] || m[2] || m[3]);
      if (r) next.push(r);
    }
    edges.set(f, next);
  }
  const entries = readdirSync(root).filter(n => n.endsWith(".html"))
    .flatMap(n => [...readFileSync(path.join(root, n), "utf8").matchAll(/src="(\/src\/[^"]+)"/g)].map(m => path.join(root, m[1])));
  const seen = new Set<string>();
  const stack = [...entries];
  while (stack.length) {
    const f = stack.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    stack.push(...(edges.get(f) || []));
  }
  return files.map(f => path.relative(root, f).split(path.sep).join("/"))
    .filter(f => !seen.has(path.join(root, f)) && !isTest(f) && !KEPT[f]);
}

describe("unused files", () => {
  it("every source file is reached from a page the build serves", () => {
    expect(unusedFiles()).toEqual([]);
  });
  it("every kept file still exists", () => {
    for (const f of Object.keys(KEPT)) expect(existsSync(path.join(root, f)), f).toBe(true);
  });
});
