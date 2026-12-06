// Builds the US sales tax rate files the shops read (README.md): downloads the Streamlined states' newest rate and
// boundary files and the Census county and city names, and writes
//
//   <out>/us/<ST>/rates.json   the state's rates by jurisdiction, with names and the files' dates
//   <out>/us/<ST>/z/<zip>.json one file per ZIP code (sst.js boundaryReader)
//   <out>/us/index.json        which states have files, and when they were built
//
//   node services/tax-rates/build.mjs [--out services/tax-rates/out] [--from <folder of already downloaded files>]
//
// Needs `unzip` (every GitHub runner has it). Nothing here holds a key: every file is public.
import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { boundaryReader, newestFiles, parseRates } from "./sst.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = "https://www.streamlinedsalestax.org";
const CENSUS = "https://www2.census.gov/geo/docs/reference/codes2020";
const args = process.argv.slice(2);
const arg = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const OUT = arg("--out", join(HERE, "out"));
const FROM = arg("--from", null);
const RAW = FROM || join(HERE, ".raw");

/** Two-letter state codes by FIPS number. */
const STATE_OF = { "05": "AR", 13: "GA", 18: "IN", 19: "IA", 20: "KS", 21: "KY", 26: "MI", 27: "MN", 31: "NE", 32: "NV", 34: "NJ", 37: "NC", 38: "ND", 39: "OH", 40: "OK", 44: "RI", 46: "SD", 47: "TN", 49: "UT", 50: "VT", 53: "WA", 54: "WV", 55: "WI", 56: "WY" };

async function download(url, file) {
  if (existsSync(file)) return file;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  mkdirSync(dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
  return file;
}

async function listing(folder) {
  const res = await fetch(`${SITE}/ratesandboundry/${folder}/`);
  if (!res.ok) throw new Error(`${folder} listing: ${res.status}`);
  return [...(await res.text()).matchAll(/href="([^"]+)"/gi)].map((m) => m[1]);
}

/** The file's lines, unzipping a .zip on the way. */
function lines(file) {
  if (!file.endsWith(".zip")) return createInterface({ input: Readable.from(readFileSync(file)), crlfDelay: Infinity });
  const child = spawn("unzip", ["-p", file]);
  return createInterface({ input: child.stdout, crlfDelay: Infinity });
}

/** County and city names by key, for "Why this tax?" (Fulton County, Atlanta). */
function names(stateFips) {
  const out = {};
  const read = (name) => (existsSync(join(RAW, name)) ? readFileSync(join(RAW, name), "utf8").split(/\r?\n/).slice(1).map((l) => l.split("|")) : []);
  for (const c of read("county.txt")) if (c[1] === stateFips) out[`c:${c[2]}`] = c[4];
  for (const p of read("place.txt")) if (p[1] === stateFips) out[`p:${p[2]}`] = p[4].replace(/ (city|town|village|CDP|borough|municipality)$/i, "");
  return out;
}

async function main() {
  const now = new Date();
  const since = Number(now.toISOString().slice(0, 10).replace(/-/g, ""));
  if (!FROM) {
    const rates = newestFiles(await listing("Rates"), "R");
    const bounds = newestFiles(await listing("Boundary"), "B");
    for (const [state, link] of [...Object.entries(rates), ...Object.entries(bounds)]) await download(`${SITE}${link}`, join(RAW, state, link.split("/").pop()));
    await download(`${CENSUS}/national_county2020.txt`, join(RAW, "county.txt"));
    await download(`${CENSUS}/national_place2020.txt`, join(RAW, "place.txt"));
  }
  rmSync(join(OUT, "us"), { recursive: true, force: true });
  const index = { built: now.toISOString(), source: "Streamlined Sales Tax rate and boundary files", states: {} };
  for (const [fips, state] of Object.entries(STATE_OF)) {
    const folder = join(RAW, state);
    if (!existsSync(folder)) { console.warn(`${state}: no files`); continue; }
    const files = readdirSync(folder);
    // A kept download folder can hold last quarter's files too: take the newest of each.
    const rateFile = newestFiles(files, "R")[state];
    const boundFile = newestFiles(files, "B")[state];
    if (!rateFile || !boundFile) { console.warn(`${state}: missing a file`); continue; }
    let rateText = "";
    for await (const line of lines(join(folder, rateFile))) rateText += `${line}\n`;
    const rates = parseRates(rateText, since);
    const reader = boundaryReader(since);
    for await (const line of lines(join(folder, boundFile))) reader.add(line);
    const zips = reader.files();
    const dir = join(OUT, "us", state);
    mkdirSync(join(dir, "z"), { recursive: true });
    writeFileSync(join(dir, "rates.json"), JSON.stringify({ state, asOf: now.toISOString().slice(0, 10), files: [rateFile, boundFile], rates, names: names(String(fips).padStart(2, "0")) }));
    for (const [zip, data] of Object.entries(zips)) writeFileSync(join(dir, "z", `${zip}.json`), JSON.stringify(data));
    index.states[state] = { zips: Object.keys(zips).length, files: [rateFile, boundFile] };
    console.log(`${state}: ${Object.keys(zips).length} ZIP codes from ${rateFile} and ${boundFile}`);
  }
  writeFileSync(join(OUT, "us", "index.json"), JSON.stringify(index, null, 1));
}

await main();
