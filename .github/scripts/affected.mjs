// Which checks a pull request can change (docs/ci-speed.md). CI's `changes` job runs it on the list of changed files and
// skips the rest; GitHub counts a skipped check as passed.
//   git diff --name-status --no-renames HEAD^1 HEAD | node .github/scripts/affected.mjs     prints check=true|false lines
//   node .github/scripts/affected.mjs --all                                                 everything on (push to main)
//
// Careful by default. A browser check is left out only when no changed file is in its pages' imports (importGraph.mjs), in
// its own script's imports, or in the shop's settings (packages, Vite, public/). Each browser check also proves that at the
// end of its run: a source file it loaded that this list misses fails it (coverage() below).
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { importGraph } from "./importGraph.mjs";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SHOP = "apps/shop/";
const alias = { "@": "apps/shop/src", "@stockroom": "apps/stockroom/src/lib", "@help": "help" };
// The storefront's /admin route loads the whole admin. No storefront check opens it.
const ADMIN = ["apps/shop/src/app/admin/AdminOpening.tsx"];

/** The shop's browser checks: their pages, their scripts, and the files those scripts read by name. */
export const BROWSER = {
  studio: { pages: ["studio-fixture.html", "index.html"], scripts: ["studio-e2e"], cut: ADMIN },
  admin: { pages: ["admin-fixture.html"], scripts: ["admin-phone-check", "page-budget-check", "move-check", "guide-check", "online-store-check", "designer-links-check", "start-check", "shipping-check", "apps-check", "pickers-check"], extra: ["scripts/page-budget-baseline.json", "src/app/admin/testdata/", "testdata/"] },
  storefront: { pages: ["a11y-fixture.html"], scripts: ["a11y-check", "speed-check", "template-buttons-check"], extra: ["scripts/a11y-baseline.json", "scripts/speed-baseline.json"], cut: ADMIN },
  starters: { pages: ["demo.html"], scripts: ["starter-check"], extra: ["scripts/starter-screens-a11y-baseline.json"], cut: ADMIN },
};

/** The designer's lists of settings and how they reach the preview (check `settings`). */
const SETTINGS = /\/(styleSchema|sectionStyleSchema|settingsMap|designModel|previewBridge|studioWorkflow|ThemeEditorExtensions|StudioEditor)\.tsx?$/;

const graphs = {};
export function graphOf(name, root = ROOT) {
  const { pages, scripts, cut } = BROWSER[name];
  return (graphs[name] ??= importGraph({ root, app: "apps/shop", alias, cut, entries: [...pages.map((p) => SHOP + p), ...scripts.map((s) => `${SHOP}scripts/${s}.mjs`)] }));
}
const graphFrom = (entry) => (graphs[entry] ??= importGraph({ root: ROOT, entries: [entry] }));

const under = (file, ...starts) => starts.some((s) => (s.endsWith("/") ? file.startsWith(s) : file === s));
const NOTES = /\.md$/;
const TEST = /\.(test|bench)\.[cm]?[jt]sx?$/;
// The shop's own settings: not source, not a script, not the server code, so every page is built with them.
const shopSettings = (f) => f.startsWith(SHOP) && !NOTES.test(f) && !/^apps\/shop\/(src|scripts|functions|docs|tasks|testdata|\.[^/]+)\//.test(f) && !/^apps\/shop\/([^/]+\.html|firebase\.json|.*\.rules|firestore\.indexes\.json)$/.test(f);

const browserHit = (name) => (f, removed) => {
  if (f.startsWith(`${SHOP}src/app/admin/updates/`)) return false; // one release note per file; the shop's unit tests read them
  if (graphOf(name).has(f)) return true;
  if (NOTES.test(f) || TEST.test(f)) return false;
  if (shopSettings(f) || (BROWSER[name].extra || []).some((x) => under(f, SHOP + x))) return true;
  // A deleted file is no longer in anyone's imports: it counts when files beside it are.
  return removed && f.startsWith(`${SHOP}src/`) && [...graphOf(name)].some((g) => dirname(g) === dirname(f));
};

// Folders the shop's and stockroom's own tests never read. Anything else outside apps/ runs them.
const PLATFORM_ONLY = ["docs/", "openspec/", "tasks/", "control-room/", "accounts/", "status/", "terms/", "trust/", "walkthrough/", "server/", "site/", "release-check/", "experts/", "join/", "waitlist/", "security/", "releases/", "google/", "features/"];

export const CHECKS = {
  studio: browserHit("studio"),
  admin: browserHit("admin"),
  storefront: browserHit("storefront"),
  starters: browserHit("starters"),
  // Every website's pages before and after: whatever the sample shops draw, or how the two are compared.
  websites: (f, removed) => browserHit("starters")(f, removed) || graphFrom(`${SHOP}scripts/pages-before-after.mjs`).has(f),
  // Every designer setting still changes the page: what the shop draws, the settings themselves, and the check. The
  // designer's own panels can't stop a setting from reaching the page, so a change to those skips it.
  settings: (f, removed) => (browserHit("studio")(f, removed) && (!f.startsWith(`${SHOP}src/app/admin/`) || SETTINGS.test(f)) && f !== `${SHOP}scripts/studio-e2e.mjs`)
    || f.startsWith(`${SHOP}scripts/studio-control-baseline/`) || ["studio-control-audit", "studio-speed-check"].some((s) => graphFrom(`${SHOP}scripts/${s}.mjs`).has(f)),
  // The website cards' pictures: whatever changes a sample shop, or how its pictures are taken.
  pictures: (f, removed) => browserHit("starters")(f, removed) || f === `${SHOP}scripts/starter-thumbs.mjs` || f === "control-room/starterSites.js",
  shop: (f) => f.startsWith(SHOP) || f === "control-room/starterSites.js" || (!f.startsWith("apps/") && !under(f, ...PLATFORM_ONLY) && !/^[^/]+$/.test(f)) || f.startsWith("apps/stockroom/src/lib/"),
  shop_rules: (f) => under(f, `${SHOP}firestore.rules`, `${SHOP}storage.rules`, `${SHOP}functions/`) || graphFrom(`${SHOP}scripts/firestore-rules-emulator.mjs`).has(f) || graphFrom(`${SHOP}scripts/restore-rehearsal.mjs`).has(f)
    || f === `${SHOP}scripts/restore-json-backup.mjs` || graphFrom("services/billing/erase-rehearsal.mjs").has(f),
  stockroom: (f) => under(f, "apps/stockroom/", "profile/", "plain-words/", `${SHOP}src/shared/`) || f.startsWith(`${SHOP}src/app/admin/bookkeepingCsv`),
  waitlist: (f) => f.startsWith("waitlist/"),
  release_check: (f) => !NOTES.test(f) && !TEST.test(f) && (f.startsWith("release-check/") || graphFrom("release-check/local-proof.js").has(f)),
  // The walkthrough serves every platform page and the shop's setup mode, so only the rest of apps/ and notes are left out.
  walkthrough: (f) => !NOTES.test(f) && !TEST.test(f) && !under(f, "docs/", "openspec/", "tasks/", "release-check/", "apps/stockroom/") && (!f.startsWith(SHOP) || shopSettings(f) || setupGraph().has(f)),
  demo: (f) => !NOTES.test(f) && !TEST.test(f) && (under(f, "demo/", "apps/stockroom/", "profile/", `${SHOP}firebase.json`, `${SHOP}firestore.rules`, `${SHOP}storage.rules`, `${SHOP}firestore.indexes.json`) || shopSettings(f) || graphFrom("demo/run.js").has(f)),
  // The same unit tests on Windows run after every merge; before it only when a change could behave differently there:
  // packages, settings and scripts that work with files. (One pull request in 140 failed on Windows alone.)
  windows: (f) => !NOTES.test(f) && (/(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|\.gitattributes|\.npmrc|vite[\w.]*\.config\.ts)$/.test(f) || /^apps\/(shop|stockroom)\/scripts\//.test(f) || under(f, "demo/", "site/")),
  workflows: () => false,
};
const setupGraph = () => (graphs.setup ??= importGraph({ root: ROOT, app: "apps/shop", alias, entries: ["setup.html", "design.html", "design-shop.html", "demo.html"].map((p) => SHOP + p), cut: ADMIN }));

/** `changes`: lines of `git diff --name-status --no-renames`. Changed workflows or this script, or no list at all, run everything. */
export function affected(changes) {
  const files = changes.map((l) => l.split("\t")).filter((l) => l.length > 1).map(([how, f]) => ({ f, removed: how.startsWith("D") }));
  const all = !files.length || files.some(({ f }) => f.startsWith(".github/"));
  return Object.fromEntries(Object.entries(CHECKS).map(([name, hit]) => [name, all || files.some(({ f, removed }) => hit(f, removed))]));
}

/** Source files a browser check loaded that its list misses, from its Vite server or as a list of paths. A check calls it
 *  last and fails on any. */
export function coverage(name, server) {
  const known = graphOf(name);
  const loaded = Array.isArray(server) ? server.map((id) => id.split("?")[0]) : [...server.environments.client.moduleGraph.idToModuleMap.values()].filter((m) => m.transformResult && m.file).map((m) => m.file);
  return [...new Set(loaded)].filter((f) => f.startsWith(`${ROOT}/`) && !f.includes("/node_modules/")).map((f) => f.slice(ROOT.length + 1)).filter((f) => !known.has(f));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lines = process.argv.includes("--all") ? [] : readFileSync(0, "utf8").split("\n").filter(Boolean);
  for (const [name, on] of Object.entries(affected(lines))) console.log(`${name}=${on}`);
}
