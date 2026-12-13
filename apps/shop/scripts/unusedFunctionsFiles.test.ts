// Follow the deployed server and manual tools without executing their cloud clients.
import { readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";
import { expect, test } from "vitest";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = dir + "/" + entry.name;
  if (entry.isDirectory()) return ["node_modules", "fixtures", "coverage", "out", "dist"].includes(entry.name) ? [] : files(file);
  return /\.m?js$/.test(file) && !/\.(test|spec|fakes?)\./.test(file) ? [file] : [];
});
// Generated shared copies are checked against their TypeScript sources by the build.
const kept: Record<string, string> = {
  "functions/emailProof.js": "Delivery proof awaiting integration",
  "functions/httpHelpers.js": "HTTP utilities retained for handler migration",
  "functions/indexNow.js": "Pending page refresh integration",
  "functions/lifecycleFlows.js": "Optional email automation",
  "functions/productSubscriptions.js": "Recurring product purchases awaiting integration",
  "functions/shopperDsr.js": "Shopper privacy requests awaiting integration",
  "functions/singlePageRefresh.js": "Legacy page refresh implementation",
  "functions/storeCredit.js": "Pending server-authorized redemption",
  "functions/waitlistPromote.js": "Booking waitlist promotion pending integration",
};

test("shop functions have a caller outside tests or an explicit reason to stay", () => {
  const sources = new Set(files("functions"));
  const reached = new Set<string>();
  function visit(file: string) {
    if (!sources.has(file) || reached.has(file)) return;
    reached.add(file);
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/(?:\b(?:import|require)\s*\(\s*|\bfrom\s+|\bimport\s+)["'](\.[^"']+)["']/g)) {
      const ref = posix.join(posix.dirname(file), match[1]);
      const target = [ref, ref + ".js", ref + "/index.js"].find(candidate => sources.has(candidate));
      if (target) visit(target);
    }
  }
  visit("functions/index.js");
  visit("functions/migrations/run.js"); // clients/deploy.js runs this in the shop directory.
  for (const file of sources) if (file.startsWith("functions/scripts/")) visit(file);
  for (const dir of ["setup", "services", "server", "release-check", "clients"]) {
    for (const file of files("../../" + dir)) {
      for (const match of readFileSync(file, "utf8").matchAll(/createRequire\(import\.meta\.url\)\(["']([^"']+)["']/g)) {
        visit(posix.relative(".", posix.join(posix.dirname(file), match[1])));
      }
    }
  }
  expect([...sources].filter(file => !reached.has(file) && !file.startsWith("functions/shared/")).sort()).toEqual(Object.keys(kept).sort());
});
