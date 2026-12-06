// The Streamlined states' free rate and boundary files (https://www.streamlinedsalestax.org/ratesandboundry/), read into
// the small per-ZIP files the shops look rates up in (apps/shop/src/shared/usLocalTax.ts reads them). Pure: build.mjs
// downloads the files and writes the result.
//
// Rate file, one line per tax: state FIPS, jurisdiction type (45 state, 00 county, 01 city, anything else a special
// district), jurisdiction code, general rate in the state, general rate from another state, food rate in the state, food
// rate from another state, first day (YYYYMMDD), last day.
//
// Boundary file, one line per address range (A), ZIP+4 range (4) or ZIP code range (Z), with its dates, the county and
// city codes, and up to twenty special districts as (source, code, type). The columns are in SST's Technology Guide,
// chapter 5; BOUNDARY below names the ones we read.

/** Boundary columns we read (0-based). */
export const BOUNDARY = Object.freeze({
  kind: 0, begin: 1, end: 2, low: 3, high: 4, parity: 5, preDir: 6, street: 7, suffix: 8, postDir: 9,
  zip: 15, plus4: 16, zipLow: 17, extLow: 18, zipHigh: 19, extHigh: 20, county: 24, place: 25, specials: 29,
});

const clean = (cell) => String(cell ?? "").replace(/^﻿/, "").trim();
const day = (cell) => Number(clean(cell)) || 0;

/** "0" and "00" are counties, "1" and "01" cities, "45" the state; everything else a special district. */
export function jurisdictionKey(type, code) {
  const t = clean(type).padStart(2, "0");
  const c = clean(code);
  if (t === "45") return "state";
  if (t === "00") return `c:${c.padStart(3, "0")}`;
  if (t === "01") return `p:${c.padStart(5, "0")}`;
  return `s:${c}`;
}

/**
 * The rate file's lines as { key: [[first, last, rate, rateFromAway, food, foodFromAway], …] }, rates as fractions,
 * skipping lines that ended before `since` (YYYYMMDD).
 */
export function parseRates(text, since = 0) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const cells = line.split(",");
    if (cells.length < 9 || !/^\d+$/.test(clean(cells[0]))) continue;
    const last = day(cells[8]);
    if (last && last < since) continue;
    const key = jurisdictionKey(cells[1], cells[2]);
    (out[key] ||= []).push([day(cells[7]), last || 99991231, Number(cells[3]) || 0, Number(cells[4]) || 0, Number(cells[5]) || 0, Number(cells[6]) || 0]);
  }
  for (const list of Object.values(out)) list.sort((a, b) => a[0] - b[0]);
  return out;
}

/** The jurisdictions one boundary line puts an address in, as rate keys (the state is always added by the reader). */
export function boundaryKeys(cells) {
  const keys = [];
  const county = clean(cells[BOUNDARY.county]);
  const place = clean(cells[BOUNDARY.place]);
  if (county) keys.push(`c:${county.padStart(3, "0")}`);
  if (place) keys.push(`p:${place.padStart(5, "0")}`);
  for (let i = BOUNDARY.specials; i + 1 < cells.length; i += 3) {
    const code = clean(cells[i + 1]);
    if (code) keys.push(`s:${code}`);
  }
  return [...new Set(keys)].sort();
}

/** The street as the shops write it for matching: capitals, no dots, single spaces (usLocalTax.ts streetKey). */
export const streetOf = (cells) => [cells[BOUNDARY.preDir], cells[BOUNDARY.street], cells[BOUNDARY.suffix], cells[BOUNDARY.postDir]]
  .map((c) => clean(c).toUpperCase().replace(/\./g, "")).filter(Boolean).join(" ").replace(/\s+/g, " ");

/**
 * Reads boundary lines into one state's ZIP codes. Call `add(line)` for every line, then `files()`:
 * { zip5: { sets: [[key…]], z: [[first, last, set]], p: [[extLow, extHigh, first, last, set]], a: [[street, low, high,
 * parity, first, last, set]] } }. Lines that ended before `since` are left out; a ZIP code range wider than 1,000 codes
 * is skipped (none are, but a broken line must not make a million files). A ZIP code whose lines all name the same
 * jurisdictions keeps only that one set (`u`), which is most of them.
 */
export function boundaryReader(since = 0) {
  const zips = new Map();
  const zipOf = (zip) => {
    let z = zips.get(zip);
    if (!z) zips.set(zip, (z = { sets: [], index: new Map(), z: [], p: [], a: [] }));
    return z;
  };
  const setIn = (z, keys) => {
    const id = keys.join("|");
    if (!z.index.has(id)) { z.index.set(id, z.sets.length); z.sets.push(keys); }
    return z.index.get(id);
  };
  return {
    add(line) {
      const cells = String(line).split(",");
      const kind = clean(cells[0]).toUpperCase();
      if (!["A", "4", "Z"].includes(kind)) return;
      const first = day(cells[BOUNDARY.begin]);
      const last = day(cells[BOUNDARY.end]) || 99991231;
      if (last < since) return;
      const keys = boundaryKeys(cells);
      if (kind === "A") {
        const zip = clean(cells[BOUNDARY.zip]).slice(0, 5);
        if (!/^\d{5}$/.test(zip)) return;
        const z = zipOf(zip);
        z.a.push([streetOf(cells), Number(clean(cells[BOUNDARY.low])) || 0, Number(clean(cells[BOUNDARY.high])) || 0, clean(cells[BOUNDARY.parity]).toUpperCase() || "B", first, last, setIn(z, keys)]);
        return;
      }
      const low = clean(cells[BOUNDARY.zipLow]).slice(0, 5);
      const high = clean(cells[BOUNDARY.zipHigh]).slice(0, 5) || low;
      if (!/^\d{5}$/.test(low) || !/^\d{5}$/.test(high) || Number(high) < Number(low) || Number(high) - Number(low) > 1000) return;
      for (let n = Number(low); n <= Number(high); n += 1) {
        const z = zipOf(String(n).padStart(5, "0"));
        const set = setIn(z, keys);
        if (kind === "Z") z.z.push([first, last, set]);
        else z.p.push([Number(clean(cells[BOUNDARY.extLow])) || 0, Number(clean(cells[BOUNDARY.extHigh])) || 9999, first, last, set]);
      }
    },
    files() {
      // Dates are kept only where they matter: a line already in force is 0, one with no end leaves its end at 0.
      const first = (n) => (n <= since ? 0 : n);
      const last = (n) => (n >= 29990000 ? 0 : n);
      const out = {};
      for (const [zip, z] of zips) {
        const settled = z.z.every((r) => r[0] <= since) && z.p.every((r) => r[2] <= since) && z.a.every((r) => r[4] <= since);
        if (z.sets.length === 1 && settled) { out[zip] = { u: z.sets[0] }; continue; }
        const p = mergeRanges(z.p.map((r) => [r[0], r[1], r[4], first(r[2]), last(r[3])]));
        const a = {};
        for (const r of z.a) (a[r[0]] ||= []).push([r[1], r[2], r[3], r[6], first(r[4]), last(r[5])]);
        for (const street of Object.keys(a)) a[street] = mergeRanges(a[street], 3).map(trimDates);
        out[zip] = { sets: z.sets, z: z.z.map((r) => trimDates([r[2], first(r[0]), last(r[1])])), p: p.map(trimDates), a };
      }
      return out;
    },
  };
}

/** Drops the two date cells at the end of a row while they are 0 ([lo, hi, set, 0, 0] -> [lo, hi, set]). */
const trimDates = (row) => {
  const out = [...row];
  const keep = row.length - 2;
  while (out.length > keep && out[out.length - 1] === 0) out.pop();
  return out;
};

/**
 * Joins ranges that touch and agree on everything but their ends: [low, high, …same]. `keep` is how many cells after
 * the two ends must agree besides the dates (the set; for addresses the parity and the set).
 */
function mergeRanges(rows, keep = 1) {
  const same = (x, y) => x.slice(2).every((cell, i) => cell === y[i + 2]);
  const sorted = [...rows].sort((x, y) => String(x.slice(2)).localeCompare(String(y.slice(2))) || x[0] - y[0]);
  const out = [];
  for (const row of sorted) {
    const prev = out[out.length - 1];
    const step = keep === 3 && row[2] !== "B" ? 2 : 1;
    if (prev && same(prev, row) && row[0] <= prev[1] + step) prev[1] = Math.max(prev[1], row[1]);
    else out.push([...row]);
  }
  return out;
}

/** The newest file for each state in a directory listing's links ("/ratesandboundry/Rates/GAR2027Q1Nov23.csv"). */
export function newestFiles(links, letter) {
  const best = {};
  const order = (name) => {
    const m = /^[A-Z]{2}[RB](\d{4})Q(\d)/i.exec(name);
    return m ? Number(m[1]) * 10 + Number(m[2]) : 0;
  };
  for (const link of links) {
    const name = link.split("/").pop();
    const m = new RegExp(`^([A-Z]{2})${letter}\\d{4}Q\\d`, "i").exec(name);
    if (!m || !/\.(csv|zip)$/i.test(name)) continue;
    const state = m[1].toUpperCase();
    if (!best[state] || order(name) > order(best[state].split("/").pop())) best[state] = link;
  }
  return best;
}
