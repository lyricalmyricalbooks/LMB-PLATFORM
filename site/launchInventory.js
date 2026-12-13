// Static evidence for a launch review. Reachability is not proof of a successful live journey.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";
import { pathToFileURL } from "node:url";
import { neededFiles, referencesIn } from "./build.js";
import { businessPages } from "./business.js";
import { NOT_CONNECTED } from "../server/notConnected.js";

const read = file => readFileSync(file, "utf8");
const modulePattern = /\.m?js$/;
const filesIn = folder => readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
  const path = folder + "/" + entry.name;
  if (entry.isDirectory()) return ["node_modules", "out", "look", "fixtures"].includes(entry.name) ? [] : filesIn(path);
  return modulePattern.test(path) && !/(?:^fake|Fakes?\.)/i.test(entry.name) && !/\.(test|spec)\./.test(path) ? [path] : [];
});

export function inventory() {
  const published = neededFiles();
  const modules = ["accounts", "clients", "control-room", "features", "google", "help", "join", "profile", "release-check", "server", "services", "setup", "signup", "status", "terms", "trust", "waitlist"].flatMap(filesIn);
  const reached = new Set();
  const sources = new Map(modules.map(file => [file, read(file)]));
  const visit = file => {
    if (reached.has(file) || !sources.has(file)) return;
    reached.add(file);
    for (const ref of referencesIn(sources.get(file), ".js")) {
      if (ref.startsWith(".")) visit(posix.join(posix.dirname(file), ref));
    }
  };
  for (const entry of [...published, "server/main.js", "server/deploy.js", "setup/make-test-shop.js", "release-check/run.js", "services/release-runner/run-shared.js"]) visit(entry);
  for (const [file, source] of sources) if (/process\.argv\[1\]|^#!\/usr\/bin\/env node/m.test(source)) visit(file);

  const pages = Object.fromEntries([...published.filter(p => p.endsWith(".html")).map(p => [p, read(p)]),
    ["/fr/pricing/index.html", read("site/pricing.fr-CA.html")],
    ...Object.entries(businessPages({ demo: true }))]);
  return {
    pages: Object.entries(pages).map(([path, html]) => ({
      path, language: html.match(/<html[^>]*\blang="([^"]+)"/)?.[1] ?? null,
      staticButtons: [...html.matchAll(/<button\b/gi)].length,
      reviewLinks: [...html.matchAll(/<a\b[^>]*href=["'](?:#|javascript:void\(0\))["'][^>]*>/gi)].length,
      placeholders: [...html.matchAll(/\b(?:coming soon|opening soon|not connected yet|TODO)\b/gi)].length,
    })),
    modules: modules.sort().map(path => ({ path, reachable: reached.has(path),
      adjacentTest: existsSync(path.replace(modulePattern, ".test.js")) })),
    conditionalServices: Object.entries(NOT_CONNECTED).map(([id, piece]) => ({ id, dependency: piece.waitsOn })),
    journeys: ["bookshops", "retail", "services"].flatMap(business =>
      ["CA", "US"].flatMap(country => ["en", "fr-CA"].map(language => ({
        business, country, language, productionVerification: "pending",
      })))),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(inventory(), null, 2));
}
