// Which checks a pull request runs (.github/scripts/affected.mjs, docs/ci-speed.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { affected, BROWSER, CHECKS, graphOf } from "./.github/scripts/affected.mjs";
import { globPattern } from "./.github/scripts/importGraph.mjs";

const on = (...files) => Object.entries(affected(files.map((f) => (f.includes("\t") ? f : `M\t${f}`)))).filter(([, run]) => run).map(([name]) => name).sort();
const workflow = readFileSync(".github/workflows/ci.yml", "utf8");

test("no list, a changed workflow or a changed rule runs everything", () => {
  const all = Object.keys(CHECKS).sort();
  assert.deepEqual(Object.keys(affected([])).filter((k) => affected([])[k]).sort(), all);
  assert.deepEqual(on(".github/workflows/ci.yml"), all);
  assert.deepEqual(on("docs/decisions.md", ".github/scripts/affected.mjs"), all);
});

test("words only in docs run no browser check", () => {
  assert.deepEqual(on("docs/decisions.md", "openspec/changes/x/tasks.md"), []);
});

test("an admin page runs the admin checks, not the website's", () => {
  const checks = on("apps/shop/src/app/admin/OrdersDesk.tsx", "apps/shop/src/app/admin/updates/2026-12-22-01-x.ts");
  assert.ok(checks.includes("admin") && checks.includes("shop"));
  for (const name of ["studio", "storefront", "starters", "stockroom", "shop_rules"]) assert.ok(!checks.includes(name), name);
});

test("a storefront page runs every check that opens the storefront", () => {
  const checks = on("apps/shop/src/app/features/site/BookDetail.tsx");
  for (const name of ["studio", "storefront", "starters", "shop"]) assert.ok(checks.includes(name), name);
});

test("shop packages, settings and public files run every browser check", () => {
  for (const file of ["apps/shop/package.json", "apps/shop/pnpm-lock.yaml", "apps/shop/vite.config.ts", "apps/shop/public/robots.txt"]) {
    for (const name of Object.keys(BROWSER)) assert.ok(on(file).includes(name), `${file} ${name}`);
  }
});

test("a check's own script or stored numbers run it", () => {
  assert.ok(on("apps/shop/scripts/studio-e2e.mjs").includes("studio"));
  assert.ok(!on("apps/shop/scripts/studio-e2e.mjs").includes("starters"));
  assert.ok(on("apps/shop/scripts/a11y-baseline.json").includes("storefront"));
  assert.ok(on("apps/shop/scripts/page-budget-baseline.json").includes("admin"));
});

test("whatever changes a sample shop checks the website cards' pictures", () => {
  for (const file of ["apps/shop/src/app/features/site/BookDetail.tsx", "apps/shop/src/app/admin/studio/themeLibrary.ts", "apps/shop/scripts/starter-thumbs.mjs", "apps/shop/public/starters/thumbs/aurel-editorial-ivory.webp", "control-room/starterSites.js"]) assert.ok(on(file).includes("pictures"), file);
  assert.ok(!on("apps/shop/src/app/admin/OrdersDesk.tsx").includes("pictures"));
});

test("a deleted storefront file still runs the storefront checks", () => {
  assert.ok(on("D\tapps/shop/src/app/features/site/GonePage.tsx").includes("storefront"));
});

test("money and rules: server code and rules run the rules checks", () => {
  for (const file of ["apps/shop/firestore.rules", "apps/shop/functions/index.js", "services/billing/eraser.js"]) assert.ok(on(file).includes("shop_rules"), file);
  for (const file of ["apps/stockroom/firestore.rules", "profile/profile.js", "plain-words/banned.json"]) assert.ok(on(file).includes("stockroom"), file);
});

test("a folder nobody listed runs the shop's tests", () => {
  assert.ok(on("brand-new-folder/x.js").includes("shop"));
});

test("the browser pages' files are found through every kind of import", () => {
  const studio = graphOf("studio");
  for (const file of ["apps/shop/src/main.tsx", "apps/shop/src/app/admin/studio/StudioEditor.tsx", "apps/shop/src/styles/index.css"]) assert.ok(studio.has(file), file);
  assert.ok(!graphOf("storefront").has("apps/shop/src/app/admin/Dashboard.tsx"));
  assert.ok(globPattern("/a/**/*.{ts,tsx}").test("/a/b/c.tsx"));
  assert.ok(globPattern("/a/*.ts").test("/a/b.ts") && !globPattern("/a/*.ts").test("/a/b/c.ts"));
});

test("every check in the workflow is known here, and `ready to merge` waits for every job", () => {
  for (const [, name] of workflow.matchAll(/outputs\.run, ' (\w+) '/g)) assert.ok(name in CHECKS, name);
  for (const name of Object.keys(CHECKS)) assert.ok(workflow.includes(`outputs.run, ' ${name} '`), `${name} is decided but no job uses it`);
  const jobs = [...workflow.slice(workflow.indexOf("\njobs:")).matchAll(/^ {2}([a-z][\w-]*):$/gm)].map((m) => m[1]).filter((j) => j !== "ready");
  const needs = /^ {2}ready:[^]*?needs: \[([^\]]+)\]/m.exec(workflow)[1].split(", ");
  assert.deepEqual([...needs].sort(), [...jobs].sort());
});

test("no browser check drops out of the workflow, and no job reads a machine number it doesn't have", () => {
  const { scripts } = JSON.parse(readFileSync("apps/shop/package.json", "utf8"));
  const browser = Object.keys(scripts).filter((s) => s.startsWith("test:") && /scripts\/[\w-]+\.mjs/.test(scripts[s]) && readFileSync(`apps/shop/${/scripts\/[\w-]+\.mjs/.exec(scripts[s])[0]}`, "utf8").includes("listCovers("));
  assert.ok(browser.length >= 8, browser.join());
  for (const s of browser) assert.match(workflow, new RegExp(`pnpm run ${s}\\b(?!-)`), `${s} runs in no job`);
  for (const job of workflow.slice(workflow.indexOf("\njobs:")).split(/\n(?= {2}[a-z][\w-]*:\n)/)) {
    if (/\$\{\{ matrix\.|if: matrix\./.test(job)) assert.match(job, /\n {6}matrix:/, job.trim().split("\n")[0]);
  }
});

test("every page and stored file named here exists", () => {
  for (const { pages, scripts, extra = [] } of Object.values(BROWSER)) {
    for (const f of [...pages, ...scripts.map((s) => `scripts/${s}.mjs`), ...extra]) assert.ok(existsSync(`apps/shop/${f}`), f);
  }
});
