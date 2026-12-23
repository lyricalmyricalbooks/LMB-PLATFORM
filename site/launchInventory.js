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
  if (entry.isDirectory()) return ["node_modules", "out", "look", "fixtures", "coverage", "dist"].includes(entry.name) ? [] : filesIn(path);
  return modulePattern.test(path) && !/(?:^fake|\.fakes?\.|Fakes?\.)/i.test(entry.name) && !/\.(test|spec)\./.test(path) ? [path] : [];
});

export function inventory() {
  const exceptions = JSON.parse(read("site/platformExceptions.json"));
  const functions = JSON.parse(read("apps/shop/scripts/functionExceptions.json"));
  const servicePolicy = JSON.parse(read("site/serviceReadiness.json"));
  const published = neededFiles();
  const modules = ["accounts", "clients", "control-room", "features", "google", "help", "join", "profile", "release-check", "server", "services", "setup", "signup", "status", "terms", "trust", "waitlist", "experts", "demo", "walkthrough", "plain-words", "shared", "security", "see-your-shop", "site"].flatMap(filesIn);
  const reached = new Set();
  const sources = new Map(modules.map(file => [file, read(file)]));
  const visit = file => {
    if (reached.has(file) || !sources.has(file)) return;
    reached.add(file);
    const source = sources.get(file);
    const refs = referencesIn(source, ".js");
    for (const match of source.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)) refs.push(match[1]);
    for (const ref of refs) {
      if (!ref.startsWith(".")) continue;
      const relative = posix.join(posix.dirname(file), ref);
      const resolved = [relative, relative + ".js", relative + "/index.js"].find(candidate => sources.has(candidate));
      if (resolved) visit(resolved);
    }
  };
  for (const entry of [...published, "server/main.js"]) visit(entry);
  const commands = [...Object.values(JSON.parse(read("package.json")).scripts),
    ...readdirSync(".github/workflows").filter(name => /\.ya?ml$/.test(name)).map(name => read(".github/workflows/" + name))];
  for (const command of commands) {
    for (const match of command.matchAll(/\bnode\s+(?:--[\w=-]+\s+)*(?:\.\/)?([\w./-]+\.m?js)\b/g)) visit(match[1]);
  }
  for (const [file, source] of sources) {
    if ((source.includes("process.argv[1]") && source.includes("import.meta.url")) ||
        /require\.main\s*===\s*module|^#!\/usr\/bin\/env node/m.test(source)) visit(file);
  }

  const pages = Object.fromEntries([...published.filter(p => p.endsWith(".html")).map(p => [p, read(p)]),
    ["/fr/index.html", read("site/home.fr-CA.html")],
    ["/fr/help/index.html", read("site/help.fr-CA.html")],
    ["/fr/pricing/index.html", read("site/pricing.fr-CA.html")],
    ...Object.entries(businessPages({ demo: true }))]);
  return {
    exceptions: [
      ...Object.entries(exceptions).map(([path, review]) => ({ path, ...review })),
      ...Object.entries(functions).map(([path, review]) => ({ path: "apps/shop/" + path, ...review })),
    ],
    pages: Object.entries(pages).map(([path, html]) => ({
      path, language: html.match(/<html[^>]*\blang="([^"]+)"/)?.[1] ?? null,
      staticButtons: [...html.matchAll(/<button\b/gi)].length,
      reviewLinks: [...html.matchAll(/<a\b[^>]*href=["'](?:#|javascript:void\(0\))["'][^>]*>/gi)].length,
      placeholders: [...html.replace(/<[^>]*>/g, " ").matchAll(/\b(?:coming soon|opening soon|not connected yet|TODO)\b/gi)].length,
    })),
    modules: modules.sort().map(path => ({ path, reachable: reached.has(path),
      adjacentTest: existsSync(path.replace(modulePattern, ".test.js")) })),
    conditionalServices: Object.entries(NOT_CONNECTED).map(([id, piece]) => ({ id, dependency: piece.waitsOn, ...servicePolicy[id], productionVerification: "pending" })),
    journeys: ["bookshops", "retail", "services"].flatMap(business =>
      ["CA", "US"].flatMap(country => ["en", "fr-CA"].map(language => ({
        business, country, language, productionVerification: "pending",
      })))),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(inventory(), null, 2));
}
