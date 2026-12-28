// The shop maker's `deploy` client (setup/later-steps.js, steps 7–9) and the release runner's deploys.
//
// What is live is read over REST, from the stamp each deploy leaves (endpoints from the discovery documents):
//   rules      Firebase Rules v1   projects.releases.get  GET v1/projects/{p}/releases/cloud.firestore
//                                  projects.rulesets.get  GET v1/{rulesetName}  -> source.files[].content
//              stamp: a first-line comment in firestore.rules, `// lmb-release: {"version":"…","apps":[…]}`, written
//              by the release build (services/release-runner).
//   functions  Cloud Functions v2  projects.locations.functions.list  GET v2/projects/{p}/locations/-/functions
//              stamp: the SHOP_RELEASE_VERSION variable in each function's environment (serviceConfig.environmentVariables);
//              the region is the function name's location.
//   pages      Firebase Hosting v1beta1  sites.releases.list  GET v1beta1/sites/{site}/releases?pageSize=1
//              stamp: the release message `lmb-release <version>`.
//              projects.sites.get / projects.sites.create (siteId) make the stockroom's own site.
//   a copy     Firebase Hosting v1beta1  sites.versions.clone  POST v1beta1/sites/{site}/versions:clone
//              { sourceVersion, finalize: true } -> an operation (projects.operations.get), then sites.releases.create
//              POST v1beta1/sites/{site}/releases?versionName=… with the same release message: the test project's
//              second site (the general test shop, setup/testShopPlace.js) gets exactly the files its own site has.
//
// Deploying itself goes through the Firebase command line (`firebase deploy`), run in the release's build folder by
// an injected `run(command, args, { cwd, env })`. Cloud Functions need their source built and uploaded, and Hosting
// needs every file hashed and uploaded; the command line does both the way the shop's own deploy workflow does. The
// Hosting upload over REST (populateFiles, then the upload address) could not be confirmed from Google's docs from
// here, so it is not hand-written. The command line signs in with the runner's application default credentials.
import { createHash } from "node:crypto";
import { cp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { buildLock } from "./build-lock.js";
import { googleHttp, isNotFound } from "./http.js";

const RULES = "https://firebaserules.googleapis.com/v1";
const FUNCTIONS = "https://cloudfunctions.googleapis.com/v2";
const HOSTING = "https://firebasehosting.googleapis.com/v1beta1";

export const RULES_STAMP = /^\/\/ lmb-release: (\{.*\})\s*$/m;
export const RELEASE_MESSAGE = /^lmb-release (\S+)$/;

/** The stamp line the release build puts at the top of a shop's firestore.rules. */
export const rulesStamp = ({ version, apps }) => `// lmb-release: ${JSON.stringify({ version, apps })}`;

/** `text` with its stamp line (if any) replaced by the stamp for this release, so one shared build can be stamped per shop. */
export function stampedRules(text, stamp) {
  return `${stamp}\n${String(text).replace(/^\/\/ lmb-release: .*\r?\n/, "")}`;
}

/** The Hosting site of one app: the project's own default site for the shop, `<project>-stockroom` for the stockroom. */
export const siteOf = (projectId, app) => (app === "shop" ? projectId : `${projectId}-${app}`);

/**
 * Whether a shop's /shop-profile.js has both apps on (the shop + stockroom plan). Those shops get the combined admin,
 * which shows the stockroom from the shop's own address (apps/shop/src/app/admin/combined.ts), so their shop pages
 * carry a copy of the stockroom's built pages under /stockroom/. Anything unreadable counts as no.
 */
export function bothAppsIn(script) {
  const json = /window\.__SHOP_PROFILE__\s*=\s*([\s\S]*?);?\s*$/.exec(String(script ?? ""))?.[1];
  try {
    const apps = JSON.parse(json ?? "null")?.apps;
    return apps?.shop === true && apps?.stockroom === true;
  } catch {
    return false;
  }
}

/** The profile's functions region (functionsRegion), or "" when the script has none or can't be read. */
export function functionsRegionIn(script) {
  const json = /window\.__SHOP_PROFILE__\s*=\s*([\s\S]*?);?\s*$/.exec(String(script ?? ""))?.[1];
  try {
    const region = JSON.parse(json ?? "null")?.functionsRegion;
    return typeof region === "string" && /^[a-z]+-[a-z]+[0-9]{1,2}$/.test(region) ? region : "";
  } catch {
    return "";
  }
}

/** Replace `to` with a copy of the folder `from`. */
async function copyFolder(from, to) {
  await rm(to, { recursive: true, force: true });
  await cp(from, to, { recursive: true });
}

const FUNCTIONS_IGNORED_DIRS = new Set(["node_modules", ".git"]);
const FUNCTIONS_IGNORED_FILES = /^(?:\.env(?:\..*)?|.*\.log|.*\.test\.[jt]s|.*\.fakes\.mjs|README\.md)$/;

/**
 * Deterministic SHA-256 fingerprint of everything that affects deployed Cloud Functions:
 * firebase.json `functions` config, target region, shared envFile, and non-ignored files under functions/.
 */
export async function functionsFingerprint({ appDir, region, envFile }) {
  const hash = createHash("sha256");
  const firebaseConfig = JSON.parse(await readFile(join(appDir, "firebase.json"), "utf8"));
  hash.update("config\0");
  hash.update(JSON.stringify(firebaseConfig.functions ?? null));
  hash.update("\0region\0");
  hash.update(String(region ?? ""));
  hash.update("\0env\0");
  hash.update(String(envFile ?? ""));
  hash.update("\0");

  const functionsDir = join(appDir, "functions");
  const files = [];
  const walk = async (dir) => {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!FUNCTIONS_IGNORED_DIRS.has(entry.name)) await walk(full);
      } else if (entry.isFile() && !FUNCTIONS_IGNORED_FILES.test(entry.name)) {
        files.push({ full, rel: relative(functionsDir, full).split(sep).join("/") });
      }
    }
  };
  await walk(functionsDir);
  files.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  for (const file of files) {
    hash.update(file.rel);
    hash.update("\0");
    hash.update(await readFile(file.full));
    hash.update("\0");
  }
  return hash.digest("hex");
}

/**
 * `deployClient({ fetch, token, run, buildDir, ownerEmailOf, profileScriptOf })`. `buildDir(version)` is the folder
 * the release was built in once (apps/shop and apps/stockroom inside it). The build is shared by every shop, so what
 * is one shop's own goes in just before that shop's deploy:
 * - `ownerEmailOf(projectId)`: each app's own `scripts/deployConfig.mjs --project <id>` writes that shop's
 *   `firebase.deploy.json` and its rules with the owner filled in (plans 1.14b, 1.20);
 * - `profileScriptOf(projectId)`: the shop's /shop-profile.js (setup step 6), written into the stockroom's `public/`
 *   (its deployConfig reads the stockroom's database and bucket from it) and into each app's built pages.
 */
export function deployClient({ fetch, token, run, buildDir, ownerEmailOf, profileScriptOf, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), writeText = writeFile, readText = (path) => readFile(path, "utf8"), copyDir = copyFolder, removeDir = (path) => rm(path, { recursive: true, force: true }), withBuildLock = buildLock() }) {
  const call = googleHttp({ fetch, token });
  // Every deploy writes this shop's own files into the shared build first, so one shop at a time per build folder
  // (clients/build-lock.js); the reads of what is live need no lock.
  const locked = (version, work) => withBuildLock(buildDir(version), work);
  const profileFor = async (projectId) => {
    if (typeof profileScriptOf !== "function") throw new Error("the deploy client needs profileScriptOf for the shop's own profile");
    const script = await profileScriptOf(projectId);
    if (!script) throw new Error(`${projectId} has no saved shop profile yet (setup step 6)`);
    return script;
  };
  const firebase = async (version, app, args, prepare) => {
    const cwd = join(buildDir(version), "apps", app);
    const projectId = args[args.indexOf("--project") + 1];
    if (typeof ownerEmailOf !== "function") throw new Error("the deploy client needs ownerEmailOf to fill in the shop's rules");
    const profile = await profileFor(projectId);
    if (app === "stockroom") await writeText(join(cwd, "public", "shop-profile.js"), profile);
    // The shop's deployConfig points the front door at the functions' region; the build's own profile is the template's.
    const region = functionsRegionIn(profile);
    await run("node", ["scripts/deployConfig.mjs", "--project", projectId], { cwd, env: { SHOP_OWNER_EMAIL: await ownerEmailOf(projectId), ...(region ? { SHOP_FUNCTIONS_REGION: region } : {}) } });
    if (prepare) await prepare(cwd);
    await run("firebase", [...args, "--config", "firebase.deploy.json", "--non-interactive", "--force"], { cwd });
  };

  async function deployedRules(projectId) {
    let release = null;
    for (const releaseName of ["cloud.firestore", "cloud.firestore/stockroom"]) {
      try {
        release = await call("GET", `${RULES}/projects/${projectId}/releases/${releaseName}`);
        break;
      } catch (error) {
        if (!isNotFound(error)) throw error;
      }
    }
    if (!release) return null;
    const ruleset = await call("GET", `${RULES}/${release.rulesetName}`);
    for (const file of ruleset.source?.files ?? []) {
      const stamp = RULES_STAMP.exec(file.content ?? "");
      if (stamp) return JSON.parse(stamp[1]);
    }
    // Rules deployed by hand or by an older shop maker: live, but no release a step can match.
    return { version: "unknown", apps: [] };
  }

  async function deployedFunctions(projectId) {
    const found = [];
    let pageToken;
    do {
      const page = await call("GET", `${FUNCTIONS}/projects/${projectId}/locations/-/functions`, { query: { pageToken } });
      found.push(...(page.functions ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    if (!found.length) return null;
    const versions = new Set(found.map((f) => f.serviceConfig?.environmentVariables?.SHOP_RELEASE_VERSION ?? "unknown"));
    const regions = new Set(found.map((f) => f.name.split("/")[3]));
    const hashes = new Set(found.map((f) => f.serviceConfig?.environmentVariables?.SHOP_FUNCTIONS_HASH ?? ""));
    const hash = hashes.size === 1 ? [...hashes][0] : "";
    // Mixed releases or regions are reported as they are, so a step stops for a person.
    return { version: [...versions].join("+"), region: [...regions].join("+"), ...(hash ? { hash } : {}) };
  }

  async function deployedPages(projectId, app) {
    return publicRelease(await latestRelease(siteOf(projectId, app)));
  }

  /** What `deployed` says about a site's release: its version and address. */
  const publicRelease = (found) => (found ? { version: found.version, url: found.url } : null);

  /** The newest release of a Hosting site: `{ version, url, release }`, or null when it has none (or doesn't exist). */
  async function latestRelease(site) {
    let page;
    try {
      page = await call("GET", `${HOSTING}/sites/${site}/releases`, { query: { pageSize: 1 } });
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
    const latest = page.releases?.[0];
    if (!latest) return null;
    return { version: RELEASE_MESSAGE.exec(latest.message ?? "")?.[1] ?? "unknown", url: `https://${site}.web.app`, release: latest };
  }

  /** Makes the project's Hosting site `site` when it doesn't exist yet. */
  async function ensureSite(projectId, site) {
    try {
      await call("GET", `${HOSTING}/projects/${projectId}/sites/${site}`);
    } catch (error) {
      if (!isNotFound(error)) throw error;
      await call("POST", `${HOSTING}/projects/${projectId}/sites`, { query: { siteId: site }, body: {} });
    }
  }

  const client = {
    async deployed(projectId, part) {
      if (part === "rules") return deployedRules(projectId);
      if (part === "functions") return deployedFunctions(projectId);
      const app = /^pages:(shop|stockroom)$/.exec(part)?.[1];
      if (app) return deployedPages(projectId, app);
      const site = /^site:([a-z0-9-]+)$/.exec(part)?.[1];
      if (site) return publicRelease(await latestRelease(site));
      throw new Error(`unknown deploy part ${part}`);
    },
    // The shop's rules and indexes, and the stockroom's when the plan has it: its named database, its bucket and the
    // Realtime Database, as its firebase.deploy.json names them (apps/stockroom/scripts/deployConfig.mjs, plan 1.20).
    // Each app's Firestore rules get the stamp line (this release, this shop's apps) just before they go out, in the
    // per-shop copy deployConfig.mjs wrote to .deploy/.
    async rules(projectId, { version, apps }) {
      const stamp = rulesStamp({ version, apps });
      for (const app of apps) {
        const stampFile = async (cwd) => {
          const path = join(cwd, ".deploy", "firestore.rules");
          await writeText(path, stampedRules(await readText(path), stamp));
        };
        await firebase(version, app, ["deploy", "--only", app === "shop" ? "firestore,storage" : "firestore,database,storage", "--project", projectId], stampFile);
      }
    },
    // The shop's pending data changes (apps/shop/functions/migrations, plan 4.2), run from the release's build before its
    // server code goes out. Each is recorded in the shop, so this does nothing when there is nothing new.
    async migrate(projectId, { version }) {
      await run("node", ["functions/migrations/run.js", "--project", projectId, "--release", version], { cwd: join(buildDir(version), "apps", "shop") });
    },
    // The env file is written next to the functions' code for this one deploy, with the release stamped in.
    async functions(projectId, { version, region, envFile, functionsHash }) {
      const dir = join(buildDir(version), "apps", "shop", "functions");
      const hashLine = functionsHash ? `SHOP_FUNCTIONS_HASH="${functionsHash}"\n` : "";
      await writeText(join(dir, `.env.${projectId}`), `${envFile.trimEnd()}\nSHOP_RELEASE_VERSION="${version}"\n${hashLine}`);
      await firebase(version, "shop", ["deploy", "--only", "functions", "--project", projectId]);
      const live = await deployedFunctions(projectId);
      if (live?.region !== region) throw new Error(`the server code went to ${live?.region ?? "nowhere"}, not ${region}; the shop copy must read SHOP_FUNCTIONS_REGION`);
      // Google bills every stored secret version (cloud cost plan, 5 December 2026). Prune destroys only the versions of
      // the shop's own Firebase secrets that no deployed function still uses; it never stops a release.
      try {
        await run("firebase", ["functions:secrets:prune", "--project", projectId, "--non-interactive", "--force"], { cwd: join(buildDir(version), "apps", "shop") });
      } catch {
        // Best effort: the next release tries again.
      }
    },
    // The shop's own /shop-profile.js is the one file that differs between shops' pages.
    // A shop with both apps also serves the stockroom's pages at /stockroom/ (the combined admin frames them there, so
    // one sign-in covers both). The build is shared by every shop, so the copy is put in or taken out for each one.
    async pages(projectId, { version, app }) {
      const site = siteOf(projectId, app);
      const profile = await profileFor(projectId);
      await writeText(join(buildDir(version), "apps", app, "dist", "shop-profile.js"), profile);
      if (app === "shop") {
        const inside = join(buildDir(version), "apps", "shop", "dist", "stockroom");
        if (bothAppsIn(profile)) {
          await copyDir(join(buildDir(version), "apps", "stockroom", "dist"), inside);
          await writeText(join(inside, "shop-profile.js"), profile);
        } else {
          await removeDir(inside);
        }
      }
      if (app !== "shop") await ensureSite(projectId, site);
      // A deploy takes the last build's files away, while each shop's own pages still name them until they are drawn again
      // one shop at a time (and Google's copies live 5 minutes more). So the last build's files go out again beside the new.
      if (app === "shop") {
        try {
          await run("node", ["scripts/carry-previous-assets.mjs"], { cwd: join(buildDir(version), "apps", "shop"), env: { SITE_URL: `https://${site}.web.app` } });
        } catch {
          // Best effort: the release matters more than the older copies.
        }
      }
      await firebase(version, app, ["deploy", "--only", "hosting", "--project", projectId, "--message", `lmb-release ${version}`]);
      return { url: `https://${site}.web.app` };
    },
    // The project's own shop site, copied as it is to another site of the same project (made if missing): the same
    // files, rewrites and release message, so `deployed(…, "site:<site>")` reads the same version. Nothing is built.
    async copySite(projectId, { site, version }) {
      if (!/^[a-z0-9][a-z0-9-]{4,61}[a-z0-9]$/.test(site ?? "") || site === projectId) throw new Error(`"${site}" isn't another Hosting site of ${projectId}`);
      const source = await latestRelease(siteOf(projectId, "shop"));
      const sourceVersion = source?.release?.version?.name;
      if (!sourceVersion) throw new Error(`${projectId}'s own site has no release to copy`);
      if (version && source.version !== version) throw new Error(`${projectId}'s own site is on ${source.version}, not ${version}`);
      await ensureSite(projectId, site);
      let operation = await call("POST", `${HOSTING}/sites/${site}/versions:clone`, { body: { sourceVersion, finalize: true } });
      for (let tries = 0; !operation.done; tries += 1) {
        if (tries >= 200) throw new Error(`copying the site to ${site} didn't finish in 5 minutes`);
        await sleep(1500);
        operation = await call("GET", `${HOSTING}/${operation.name}`);
      }
      if (operation.error) throw new Error(`copying the site to ${site} failed: ${operation.error.message ?? "no reason given"}`);
      const versionName = operation.response?.name;
      if (!versionName) throw new Error(`copying the site to ${site} gave no version`);
      await call("POST", `${HOSTING}/sites/${site}/releases`, { query: { versionName }, body: { message: source.release.message } });
      return { url: `https://${site}.web.app` };
    },
  };
  for (const name of ["rules", "migrate", "functions", "pages"]) {
    const work = client[name];
    client[name] = (projectId, options) => locked(options.version, () => work(projectId, options));
  }
  return client;
}
