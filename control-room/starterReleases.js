// Each starter website's release notes, for Websites › Starter websites (control room Starter websites and Search plan,
// 8 December 2026). The notes live in the shop (apps/shop src/app/admin/studio/starterVersions.ts), but the platform's
// server image doesn't ship apps/, so a copy sits next to this file in starterReleases.json. starterSites.test.js fails
// when the copy is behind the shop's list; copy it again with:
//
//   node control-room/starterReleases.js
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const COPY = new URL("./starterReleases.json", import.meta.url);
const SOURCE = new URL("../apps/shop/src/app/admin/studio/starterVersions.ts", import.meta.url);

/** The releases of every starter in starterVersions.ts, as { [starterId]: [{ version, date, note }] }, newest first. */
export function parseReleases(text) {
  const out = {};
  const starts = [...text.matchAll(/^ {2}"([a-z0-9-]+)": \{$/gm)];
  for (const [i, start] of starts.entries()) {
    const block = text.slice(start.index, starts[i + 1]?.index ?? text.length);
    const releases = block.slice(0, block.indexOf("looks:"));
    out[start[1]] = [...releases.matchAll(/\{ version: (\d+), date: "(\d{4}-\d{2}-\d{2})", note: ("(?:[^"\\]|\\.)*") \}/g)]
      .map((m) => ({ version: Number(m[1]), date: m[2], note: JSON.parse(m[3]) }))
      .sort((a, b) => b.version - a.version);
  }
  return out;
}

let cached = null;
/** The copied notes (read once). A starter without notes gets an empty list. */
export function starterReleases() {
  if (!cached) {
    try {
      cached = JSON.parse(readFileSync(COPY, "utf8"));
    } catch {
      cached = {};
    }
  }
  return cached;
}

/** The notes as the shop has them now: what the copy should hold. */
export const shopReleases = () => parseReleases(readFileSync(SOURCE, "utf8"));

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(COPY, `${JSON.stringify(shopReleases(), null, 2)}\n`);
  console.log("Copied the starters' release notes to control-room/starterReleases.json.");
}
