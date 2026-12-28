// The platform's live web site, built from the pages' own folders (the same folders the walkthrough serves, without its
// pretend sign-ins and stand-ins). One Hosting site in the platform project serves it at https://lmb-platform-prod.web.app:
//
//   /            the public website, drawn by site/pages/ in English and French (/pricing, /websites, /services, /fr/…);
//                its styles, script and pictures are in waitlist/, and the front page is also at /waitlist/
//   /join/       the front door: sign in, what you sell, the shop's name
//   /see-your-shop/  the shop someone already has, shown in a Colophon website before they sign up
//   /signup/ /account/ /help/ /terms/ /trust/ /status/ /control/
//   /app/        setup mode, the shop admin before a shop exists (apps/shop, `pnpm run build:setup`), when it is built
//   /design/     the designer before a store exists (apps/shop vite.design.config.ts, built by the same command):
//                /design/studio is Studio, every other /design/ address the shop's pages it previews
//   /demo/       the live demo shops: every starter as a sample shop (apps/shop vite.demo.config.ts, the same command),
//                /demo/?starter=<id>&style=<style>&sells=<clothing|home|books|studio>
//   /api/**      the platform's server (Cloud Run platform-api), only with --api
//
// Only what a page actually loads is copied: each page's index.html (or other .html) and every file it reaches through
// src/href and import, plus its look/ folder. A page that reaches outside the published folders stops the build, so a
// server file can never be published by accident.
//
//   node site/build.js [--api] [--require-app] [--out site/out]
//
// The result is a folder ready for `firebase deploy --only hosting,firestore:rules --project lmb-platform-prod`:
// out/public (the pages), out/firebase.json and out/firestore.rules (the platform's rules, waitlist/firestore.rules).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, normalize, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { canonicalPath, isListed, robotsTxt, SHARE_IMAGE, sitemapXml, withSeo } from "./seo.js";
import { publicPages } from "./pages/index.js";
import { HELPER_OPEN } from "./pages/switches.js";
import { renderTrust } from "../trust/page.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Where setup mode's build lands (apps/shop/vite.setup.config.ts). */
export const SETUP_ADMIN_FOLDER = "apps/shop/dist-setup";
/** Where the designer before a store exists lands (apps/shop/vite.design.config.ts). */
export const DESIGNER_FOLDER = "apps/shop/dist-design";
/** Where the live demo shops land (apps/shop/vite.demo.config.ts). */
export const DEMO_FOLDER = "apps/shop/dist-demo";
/** The US sales tax rate files (services/tax-rates/build.mjs), published at /tax-rates/ for the shops' servers. */
export const TAX_RATES_FOLDER = "services/tax-rates/out";
/** Every starter website's picture, published at /control/pictures/ for the control room's shop pictures. */
export const PICTURES_FOLDER = "apps/shop/public/starters/thumbs";
/** Phone pictures of the starter websites, published at /join/phones/ for the Home beside the sign-up questions. */
export const PHONES_FOLDER = "apps/shop/public/starters/phones";
export const REGION = "northamerica-northeast1";
export const API_SERVICE = "platform-api";

/** Each published address and the folder its files come from. "/" is the front page. */
export const SITE_MOUNTS = Object.freeze({
  "/": "waitlist",
  "/waitlist/": "waitlist",
  "/join/": "join",
  "/see-your-shop/": "see-your-shop",
  "/signup/": "signup",
  "/account/": "accounts",
  "/accounts/": "accounts",
  "/help/": "help",
  "/terms/": "terms",
  "/trust/": "trust",
  "/status/": "status",
  "/control/": "control-room",
});

/** Pages that aren't a folder's index.html: address -> file under a mount. */
export const EXTRA_PAGES = Object.freeze({ "/account/billing": "/account/billing.html", "/pricing": "/waitlist/pricing.html", "/pricing/": "/waitlist/pricing.html", "/services": "/waitlist/services.html", "/services/": "/waitlist/services.html", "/websites": "/waitlist/websites.html", "/websites/": "/waitlist/websites.html",
  ...(HELPER_OPEN ? { "/helper": "/waitlist/helper.html", "/helper/": "/waitlist/helper.html" } : {}) });

const STATIC = /\.(html|js|mjs|css|svg|png|ico|webp|jpg|jpeg|gif|woff2?|json|txt|webmanifest)$/i;

/**
 * Pages whose words are drawn by a script from fixed text: the build draws them into the page too, so search engines
 * and answer engines that don't run scripts (most AI search crawlers) read the words. The script still runs and draws
 * the same markup. Published page -> the empty box's id and what goes in it.
 */
export const DRAWN_AHEAD = Object.freeze({ "/trust/index.html": { id: "trust", render: renderTrust } });

/** The page with its script-drawn box filled in ahead (DRAWN_AHEAD), or unchanged. Throws when the box is missing. */
export function drawAhead(published, html) {
  const page = DRAWN_AHEAD[published];
  if (!page) return html;
  const box = new RegExp(`(<div id="${page.id}"[^>]*>)\\s*(</div>)`);
  if (!box.test(html)) throw new Error(`${published} has no empty <div id="${page.id}"> to draw into`);
  return html.replace(box, (_, open, close) => `${open}${page.render()}${close}`);
}

/** The safety headers every platform page gets (the same ones the waitlist has had since it went live). */
export const HEADERS = Object.freeze([
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=()" },
]);

/**
 * The designer's pages (/design/) show the shop's pages inside a frame on the same site, so they may be framed by the
 * platform's own pages and nobody else's. Every other header is the same as everywhere.
 */
export const DESIGNER_HEADERS = Object.freeze(HEADERS.map((h) => (
  h.key === "X-Frame-Options" ? { ...h, value: "SAMEORIGIN" }
    : h.key === "Content-Security-Policy" ? { ...h, value: h.value.replace("frame-ancestors 'none'", "frame-ancestors 'self'") } : h)));

/**
 * A Hosting regex (RE2: no look-ahead) matching every address outside /<folder>/ and /<folder> itself, for each of the
 * folders: the root, a first segment that is a proper start of a name, one that leaves every name at some letter, or a
 * longer first segment (/designs). Built by walking the names letter by letter, so names sharing a start (design, demo)
 * stay apart.
 */
export function outsideFolders(folders) {
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
  const walk = (prefix) => {
    const isName = folders.includes(prefix);
    const next = [...new Set(folders.filter((f) => f.length > prefix.length && f.startsWith(prefix)).map((f) => f[prefix.length]))];
    const stop = [...next, ...(isName ? ["/"] : [])];
    return [
      ...(isName ? [] : [esc(prefix)]),
      `${esc(prefix)}[^${stop.map(esc).join("")}].*`,
      ...next.flatMap((c) => walk(prefix + c)),
    ];
  };
  return `^/(${walk("").join("|")})$`;
}
export const outsideFolder = (folder) => outsideFolders([folder]);

/**
 * A Hosting regex for the addresses that open a page without naming its file: the root, a folder (/join/), the pages in
 * EXTRA_PAGES (/pricing), and anything inside a `folders` app whose addresses all open one page (/demo/products/a-mug).
 * Not a file with an ending, nor the server's addresses, which end in no slash and say themselves how long to keep an answer.
 */
export function pageAddresses(folders = []) {
  const named = Object.keys(EXTRA_PAGES).filter((path) => !path.endsWith("/")).map((path) => path.slice(1));
  return `^/([^.]*/|${named.join("|")}${folders.map((f) => `|${f}(/[^.]*)?`).join("")})?$`;
}

/** Relative references a file makes: html src/href, js import/export from, import(), css url(). */
export function referencesIn(text, kind) {
  const found = new Set();
  const add = (ref) => {
    const clean = ref.split(/[?#]/)[0];
    if (!clean || /^[a-z][a-z0-9+.-]*:/i.test(clean) || clean.startsWith("//") || clean.startsWith("#")) return;
    found.add(clean);
  };
  if (kind === ".html") {
    for (const m of text.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/g)) add(m[1]);
    for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) for (const r of referencesIn(m[1], ".js")) add(r);
  } else if (kind === ".js" || kind === ".mjs") {
    for (const m of text.matchAll(/(?:^|[;\s}])(?:import|export)\s[^"'`;]*?\bfrom\s*["']([^"']+)["']/g)) add(m[1]);
    for (const m of text.matchAll(/(?:^|[;\s])import\s*["']([^"']+)["']/g)) add(m[1]);
    for (const m of text.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) add(m[1]);
  } else if (kind === ".css") {
    for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) add(m[1]);
  }
  return [...found];
}

const listFiles = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? listFiles(path) : [path];
});

/**
 * Every repo file the published pages need, as repo-relative paths. Starts from each mounted folder's .html pages and
 * its look/ folder, and the pages drawn by site/pages/ (`drawn`, their words), and follows references. Throws when a page
 * reaches a file outside the mounted folders.
 */
export function neededFiles({ root = ROOT, mounts = SITE_MOUNTS, drawn = Object.values(publicPages()) } = {}) {
  const folders = [...new Set(Object.values(mounts))];
  const inside = (file) => folders.some((f) => file === f || file.startsWith(`${f}/`));
  const queue = [];
  for (const folder of folders) {
    for (const name of readdirSync(join(root, folder))) if (name.endsWith(".html")) queue.push(`${folder}/${name}`);
    if (existsSync(join(root, folder, "look"))) for (const path of listFiles(join(root, folder, "look"))) queue.push(relative(root, path).split(sep).join("/"));
  }
  const mountOf = (ref) => Object.keys(mounts).filter((m) => m !== "/" && ref.startsWith(m)).sort((a, b) => b.length - a.length)[0];
  for (const html of drawn) for (const ref of referencesIn(html, ".html")) {
    const mount = mountOf(ref);
    if (mount && STATIC.test(ref)) queue.push(`${mounts[mount]}/${ref.slice(mount.length)}`);
  }
  const seen = new Set();
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    if (!inside(file)) throw new Error(`A published page loads ${file}, which is outside the published folders`);
    if (/\.test\.m?js$/.test(file)) throw new Error(`A published page loads a test file, ${file}`);
    if (!existsSync(join(root, file))) throw new Error(`A published page loads ${file}, which doesn't exist`);
    seen.add(file);
    const kind = extname(file).toLowerCase();
    if (![".html", ".js", ".mjs", ".css"].includes(kind)) continue;
    for (const ref of referencesIn(readFileSync(join(root, file), "utf8"), kind)) {
      // An address from the site's root ("/accounts/billing.js") is a file in that address's folder.
      const mount = ref.startsWith("/") ? mountOf(ref) : null;
      if (ref.startsWith("/") && !mount) continue;
      const target = (mount ? `${mounts[mount]}/${ref.slice(mount.length)}` : normalize(join(dirname(file), ref))).split(sep).join("/");
      if (target.startsWith("..")) throw new Error(`${file} loads ${ref}, which is outside the repository`);
      if (!STATIC.test(target)) continue;
      queue.push(target);
    }
  }
  return [...seen].sort();
}

/** The live values the pages get in place of their "not hosted yet" blanks. Returns the file's new text. */
export function liveConfig(file, text, { api, app }) {
  if (file === "signup/config.js" && app) return text.replace(/export const SETUP_ADMIN_URL = ".*";/, 'export const SETUP_ADMIN_URL = "/app/";');
  if (file === "waitlist/config.js" && api) {
    return text
      .replace(/export const PLANS_URL = .*;/, 'export const PLANS_URL = "/api/plans";')
      .replace(/export const SIGNUP_URL = .*;/, 'export const SIGNUP_URL = "/join/";');
  }
  return text;
}

/** The addresses the platform's server answers: the same list as waitlist/firebase.json (build.test.js keeps them in step). The two
 *  sign-in ones are where an owner's own Claude or ChatGPT looks up how to connect (services/helper/ownAi.js). */
export const SERVER_PATHS = Object.freeze(["/api/**", "/.well-known/oauth-protected-resource/**", "/.well-known/oauth-authorization-server/**", "/tips/off", "/checkup/off", "/from/**", "/n/**", "/go/**"]);

/** firebase.json for the built site. The /api addresses go to the server only when it is live (`api`). */
export function firebaseJson({ api, app, designer = false, demo = false }) {
  const run = (source) => ({ source, run: { serviceId: API_SERVICE, region: REGION } });
  const rewrites = [
    ...(api ? SERVER_PATHS.map(run) : []),
    ...Object.entries(EXTRA_PAGES).map(([source, destination]) => ({ source, destination })),
    ...(app ? [{ source: "/app/**", destination: "/app/setup.html" }] : []),
    ...(designer ? [{ source: "/design/studio", destination: "/design/design.html" }, { source: "/design/**", destination: "/design/design-shop.html" }] : []),
    // Every address inside a sample shop (its product and collection pages) is the one demo page.
    ...(demo ? [{ source: "/demo/**", destination: "/demo/demo.html" }] : []),
  ];
  const framed = [...(designer ? ["design"] : []), ...(demo ? ["demo"] : [])];
  return {
    firestore: { rules: "firestore.rules" },
    hosting: {
      public: "public",
      ignore: ["**/.*", "**/node_modules/**"],
      rewrites,
      headers: [
        // Everything but the designer and the sample shops can never be framed. Those two may be framed by the platform's
        // own pages and nobody else's (DESIGNER_HEADERS): Studio frames its shop pages, and each starter's page
        // (/demo/starters/<id>) shows its sample shop in a computer and a phone frame.
        framed.length ? { regex: outsideFolders(framed), headers: HEADERS } : { source: "**", headers: HEADERS },
        ...(framed.length ? [{ regex: `^/(${framed.join("|")})(/.*)?$`, headers: DESIGNER_HEADERS }] : []),
        // Pages and their scripts change with every release: always check for a new copy. Setup mode's built files carry
        // their own content hash, so they can be kept.
        { source: "**/*.@(html|js|css)", headers: [{ key: "Cache-Control", value: "no-cache" }] },
        // The same for a page opened by its folder (/join/). Hosting matches the address, not the file, and keeps the rest
        // for an hour: after a release the old page then ran with the new script, and sign-up stayed blank.
        { regex: pageAddresses([...(app ? ["app"] : []), ...framed]), headers: [{ key: "Cache-Control", value: "no-cache" }] },
        // Pictures and fonts change rarely: browsers keep them a day, which saves the site's download bill.
        { source: "**/*.@(svg|png|ico|webp|jpg|jpeg|gif|woff|woff2)", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
        ...(app ? [{ source: "/app/assets/**", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }] : []),
        ...(designer ? [{ source: "/design/assets/**", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }] : []),
        ...(demo ? [{ source: "/demo/assets/**", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }] : []),
      ],
    },
  };
}

/** Builds the site into `out`. Returns { files, api, app, designer, demo } (files: published paths). */
export function buildSite({ root = ROOT, out = join(ROOT, "site", "out"), api = false, requireApp = false } = {}) {
  const appDir = join(root, SETUP_ADMIN_FOLDER);
  const app = existsSync(join(appDir, "setup.html"));
  if (requireApp && !app) throw new Error("Setup mode isn't built: run `pnpm install && pnpm run build:setup` in apps/shop first");
  const designerDir = join(root, DESIGNER_FOLDER);
  const designer = existsSync(join(designerDir, "design.html"));
  if (requireApp && !designer) throw new Error("The designer isn't built: run `pnpm install && pnpm run build:setup` in apps/shop first");
  const demoDir = join(root, DEMO_FOLDER);
  const demo = existsSync(join(demoDir, "demo.html"));
  if (requireApp && !demo) throw new Error("The demo shops aren't built: run `pnpm install && pnpm run build:setup` in apps/shop first");
  rmSync(out, { recursive: true, force: true });
  const publicDir = join(out, "public");
  mkdirSync(publicDir, { recursive: true });
  const files = [];
  const listed = [];
  const drawn = publicPages({ demo });
  const pages = { ...drawn, "/fr/help/index.html": readFileSync(join(root, "site/help.fr-CA.html"), "utf8") };
  for (const [path, html] of Object.entries(pages)) {
    const target = join(publicDir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, withSeo(path, html));
    if (isListed(path, html)) listed.push(canonicalPath(path));
    files.push(path);
  }
  const needed = neededFiles({ root, drawn: Object.values(drawn) });
  for (const [mount, folder] of Object.entries(SITE_MOUNTS)) {
    for (const file of needed.filter((f) => f.startsWith(`${folder}/`))) {
      const published = `${mount}${file.slice(folder.length + 1)}`;
      const target = join(publicDir, published);
      mkdirSync(dirname(target), { recursive: true });
      const kind = extname(file);
      if (kind === ".js") writeFileSync(target, liveConfig(file, readFileSync(join(root, file), "utf8"), { api, app }));
      else if (kind === ".html") {
        let html = drawAhead(published, readFileSync(join(root, file), "utf8"));
        if (isListed(published, html)) listed.push(canonicalPath(published));
        writeFileSync(target, withSeo(published, html));
      } else cpSync(join(root, file), target);
      files.push(published);
    }
  }
  if (app) {
    cpSync(appDir, join(publicDir, "app"), { recursive: true });
    for (const path of listFiles(appDir)) files.push(`/app/${relative(appDir, path).split(sep).join("/")}`);
  }
  if (designer) {
    cpSync(designerDir, join(publicDir, "design"), { recursive: true });
    for (const path of listFiles(designerDir)) files.push(`/design/${relative(designerDir, path).split(sep).join("/")}`);
  }
  if (demo) {
    cpSync(demoDir, join(publicDir, "demo"), { recursive: true });
    for (const path of listFiles(demoDir)) files.push(`/demo/${relative(demoDir, path).split(sep).join("/")}`);
  }
  // The US sales tax rate files: thousands of small files, so only the index is listed among the built files.
  const taxRatesDir = join(root, TAX_RATES_FOLDER);
  if (existsSync(join(taxRatesDir, "us", "index.json"))) {
    cpSync(taxRatesDir, join(publicDir, "tax-rates"), { recursive: true });
    files.push("/tax-rates/us/index.json");
  }
  const phonesDir = join(root, PHONES_FOLDER);
  if (existsSync(phonesDir)) {
    cpSync(phonesDir, join(publicDir, "join", "phones"), { recursive: true });
    for (const name of readdirSync(phonesDir)) files.push(`/join/phones/${name}`);
  }
  // The control room shows each shop as its website looks (control-room/shopPicture.js).
  const picturesDir = join(root, PICTURES_FOLDER);
  if (existsSync(picturesDir)) {
    cpSync(picturesDir, join(publicDir, "control", "pictures"), { recursive: true });
    for (const name of readdirSync(picturesDir)) files.push(`/control/pictures/${name}`);
  }
  // The round pictures at the top of Colophon's own emails (services/email/look.js).
  const mailPictures = join(root, "site", "mail");
  if (existsSync(mailPictures)) {
    mkdirSync(join(publicDir, "mail"), { recursive: true });
    for (const name of readdirSync(mailPictures).filter((n) => n.endsWith(".png"))) {
      cpSync(join(mailPictures, name), join(publicDir, "mail", name));
      files.push(`/mail/${name}`);
    }
  }
  // What search engines read: the share picture, which pages to skip, and the map of the ones to list (site/seo.js).
  cpSync(join(root, "site", "share.png"), join(publicDir, SHARE_IMAGE));
  writeFileSync(join(publicDir, "robots.txt"), robotsTxt());
  writeFileSync(join(publicDir, "sitemap.xml"), sitemapXml(listed));
  files.push(SHARE_IMAGE, "/robots.txt", "/sitemap.xml");
  writeFileSync(join(out, "firebase.json"), `${JSON.stringify(firebaseJson({ api, app, designer, demo }), null, 2)}\n`);
  cpSync(join(root, "waitlist", "firestore.rules"), join(out, "firestore.rules"));
  return { files: files.sort(), api, app, designer, demo };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf("--out");
  try {
    const result = buildSite({
      api: args.includes("--api"),
      requireApp: args.includes("--require-app"),
      ...(outAt >= 0 ? { out: join(process.cwd(), args[outAt + 1]) } : {}),
    });
    console.log(`Built ${result.files.length} files into site/out (server addresses ${result.api ? "on" : "off"}, setup mode ${result.app ? "included" : "not built"}).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
