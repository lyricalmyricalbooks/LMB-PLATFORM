// The platform's own server draws a changed shop's pages again within minutes (22 December 2026). GitHub's 15-minute
// schedule (.github/workflows/shop-pages.yml) really starts every two and a half to eight hours, so a new product or a new
// price waited that long to reach the page search engines read. That schedule stays, as the safety net.
//
//   every 5 minutes, the jobs server's "shop-pages" job (startDrawing) looks for shops that changed since their pages
//   were drawn, exactly as the schedule does (pageRefresh.js stalePages), and starts ONE Cloud Build run for them.
//   That run (drawBuild) opens the package of the version those shops run (packages.js, made by each release) in
//   Playwright's own public image and runs `run-page-refresh.js --package`. Nothing is built in it, so it takes minutes.
//
// It never runs away: one run at a time, a shop at most once every REST_MINUTES, once per change (a drawing that failed
// waits for the schedule), and at most DAILY_MINUTES of runs a day, inside Google's free build minutes. All of that is
// read from Cloud Build's own list of runs, so there is no state to keep.
//
// This file is in the server's image, which has no apps/: import nothing that does.
import { CATALOGUE_FILE, siteFolder } from "../../setup/siteFolder.js";
import { drawnShops, lastChange, stalePages, timeKey } from "./pageRefresh.js";

export const PLAYWRIGHT_VERSION = "1.64.1";
export const DRAW_IMAGE = `mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble`;
export const DRAW_TAG = "shop-pages";
/** The owner is probably still typing: wait until nothing changed for this long... */
export const QUIET_MINUTES = 2;
/** ...but never longer than this since the pages were last drawn (a shop that sells all day changes all day). */
export const LONGEST_WAIT_MINUTES = 30;
export const REST_MINUTES = 10;
export const MAX_SHOPS_PER_RUN = 10;
/** Google gives 2,500 build minutes a month free; this leaves room for the platform's own builds. */
export const DAILY_MINUTES = 60;
export const RUN_LIMIT_SECONDS = 1800;

/** The platform's private bucket of packages, one per version shops run. */
export const packagesBucket = (project) => `${project}-shop-builds`;
/** Who the drawing runs are: it reads shops' public pages and writes their published files, and can read no key. */
export const DRAWING_ACCOUNT = "platform-pages";
export const drawingAccount = (project) => `${DRAWING_ACCOUNT}@${project}.iam.gserviceaccount.com`;
export const packageName = (version) => `${version}.tar.gz`;
const VERSION = /^[0-9A-Za-z][0-9A-Za-z._-]{0,99}$/;
const SHOP = /^[a-z0-9][a-z0-9-]{0,62}$/;
const shopTag = (shopId) => `shop-${shopId}`;
const MINUTE = 60_000;

/** The Cloud Build run that draws `shopIds` with `version`'s package, as `account`. */
export function drawBuild({ project, account, version, shopIds, env = {} }) {
  if (!VERSION.test(String(version ?? ""))) throw new Error("the version can't be a package's name");
  if (!shopIds?.length || !shopIds.every((id) => SHOP.test(id))) throw new Error("a drawing needs its shops' ids");
  const settings = ["SHARED_SHOPS_TEST_PROJECT", "SHARED_SHOPS_PROJECT", "SHARED_SHOPS_DATABASE_URL"]
    .map((name) => [name, String(env[name] ?? "").trim()]).filter(([, value]) => value).map(([name, value]) => `${name}=${value}`);
  return {
    source: { storageSource: { bucket: packagesBucket(project), object: packageName(version) } },
    steps: [
      { name: DRAW_IMAGE, entrypoint: "npm", args: ["install", "--no-save", "--no-audit", "--no-fund", `playwright@${PLAYWRIGHT_VERSION}`] },
      { name: DRAW_IMAGE, entrypoint: "node", args: ["services/release-runner/run-page-refresh.js", "--package", `--shops=${shopIds.join(",")}`], env: settings },
    ],
    serviceAccount: `projects/${project}/serviceAccounts/${account}`,
    timeout: `${RUN_LIMIT_SECONDS}s`,
    options: { logging: "CLOUD_LOGGING_ONLY" },
    tags: [DRAW_TAG, ...shopIds.map(shopTag)],
  };
}

const running = (run) => ["PENDING", "QUEUED", "WORKING"].includes(run?.status);
const minutesOf = (run, nowMs) => {
  const from = Date.parse(run?.startTime ?? run?.createTime);
  const to = Date.parse(run?.finishTime ?? "") || (running(run) ? nowMs : from);
  return Number.isFinite(from) && to > from ? (to - from) / MINUTE : 0;
};

/** Why a changed shop isn't drawn this time, or null when it is its turn. `changed` and `drawn` are RFC 3339 times. */
export function notYet({ changed, drawn, runs, shopId, nowMs }) {
  const changedMs = Date.parse(changed);
  const drawnMs = Date.parse(drawn ?? "");
  const mine = runs.filter((run) => run?.tags?.includes(shopTag(shopId))).map((run) => Date.parse(run.createTime)).filter(Number.isFinite);
  const last = Math.max(...mine, -Infinity);
  if (last > changedMs) return "tried";
  if (nowMs - Math.max(last, Number.isFinite(drawnMs) ? drawnMs : -Infinity) < REST_MINUTES * MINUTE) return "resting";
  if (nowMs - changedMs < QUIET_MINUTES * MINUTE && nowMs - drawnMs < LONGEST_WAIT_MINUTES * MINUTE) return "changing";
  return null;
}

/**
 * One look. `builds`: { recent() -> today's drawing runs, start(build) }; `packages.has(version)`. Returns
 * { checked, started: [shopId], waiting, summary }. A shop on a version with no package is left to the schedule.
 */
export async function startDrawing({ registry, projectIds, readMarker, readLabels, builds, packages, build, now = () => Date.now() }) {
  const rows = drawnShops(await registry.listShops(), projectIds).filter((row) => row.release?.version);
  const changed = [];
  let unread = 0;
  for (const row of rows) {
    try {
      const at = await readMarker(row);
      const labels = at ? await readLabels(row) : null;
      if (await stalePages(row, { readMarker: async () => at, readLabels: async () => labels, now })) changed.push({ row, changed: at, drawn: labels?.readTime ?? null });
    } catch {
      unread += 1; // the schedule names it in its own summary
    }
  }
  const say = (summary, started = []) => ({ checked: rows.length, started, waiting: changed.length - started.length, summary: unread ? `${summary}; ${unread} couldn't be read` : summary });
  if (!changed.length) return say(`checked ${rows.length}, none changed`);
  const nowMs = now();
  const runs = await builds.recent();
  if (runs.some(running)) return say(`${changed.length} changed; a drawing is under way`);
  const spent = runs.filter((run) => nowMs - Date.parse(run.createTime) < 24 * 60 * MINUTE).reduce((sum, run) => sum + minutesOf(run, nowMs), 0);
  if (spent >= DAILY_MINUTES) return say(`${changed.length} changed; today's drawing time is used, so the schedule draws them`);
  const ready = changed.filter((shop) => !notYet({ ...shop, shopId: shop.row.shopId, runs, nowMs }))
    .sort((a, b) => (timeKey(a.changed) < timeKey(b.changed) ? -1 : 1));
  // One package per run: the version of the shop that has waited longest and has one.
  const has = new Map();
  for (const { row } of ready) {
    const { version } = row.release;
    if (!has.has(version)) has.set(version, await packages.has(version));
    if (!has.get(version)) continue;
    const shopIds = ready.filter((shop) => shop.row.release.version === version).slice(0, MAX_SHOPS_PER_RUN).map((shop) => shop.row.shopId);
    await builds.start(build({ version, shopIds }));
    return say(`drawing ${shopIds.join(", ")}`, shopIds);
  }
  return say(`${changed.length} changed; none to draw yet`);
}

/** The jobs server's own run: everything `startDrawing` needs, with the server's token. */
export function hostedDrawing({ env, fetch, token, project, region, registry, storesOf, siteFiles, now = () => Date.now() }) {
  const test = String(env.SHARED_SHOPS_TEST_PROJECT ?? "").trim() || "lmb-test-shop";
  const live = String(env.SHARED_SHOPS_PROJECT ?? "").trim();
  const call = async (url, { method = "GET", body } = {}) => {
    const response = await fetch(url, {
      method, headers: { Authorization: `Bearer ${await token()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Google answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
    return response.json();
  };
  const runsUrl = `https://cloudbuild.googleapis.com/v1/projects/${project}/locations/${region}/builds`;
  return {
    run: () => startDrawing({
      registry, now,
      projectIds: [...new Set([test, live].filter(Boolean))],
      readMarker: async (row) => lastChange(await storesOf(row).shopDb(row.shopId).get("settings/catalogVersion")),
      readLabels: (row) => siteFiles.labels(row.projectId, siteFolder(row.shopId), CATALOGUE_FILE),
      builds: {
        recent: async () => (await call(`${runsUrl}?pageSize=100&filter=${encodeURIComponent(`tags="${DRAW_TAG}"`)}`))?.builds ?? [],
        start: (body) => call(runsUrl, { method: "POST", body }),
      },
      packages: { has: async (version) => VERSION.test(version) && Boolean(await call(`https://storage.googleapis.com/storage/v1/b/${packagesBucket(project)}/o/${encodeURIComponent(packageName(version))}?fields=name`)) },
      build: ({ version, shopIds }) => drawBuild({ project, account: drawingAccount(project), version, shopIds, env }),
    }),
  };
}
