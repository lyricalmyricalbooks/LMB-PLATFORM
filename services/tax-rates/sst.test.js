import { test } from "node:test";
import assert from "node:assert/strict";
import { boundaryKeys, boundaryReader, jurisdictionKey, newestFiles, parseRates, streetOf } from "./sst.js";

// A boundary line: 29 fixed columns, then (source, code, type) triples for special districts.
function line({ kind = "Z", begin = "20200101", end = "29991231", low = "", high = "", parity = "", pre = "", street = "", suffix = "", post = "", zip = "", plus4 = "", zipLow = "", extLow = "", zipHigh = "", extHigh = "", county = "", place = "", specials = [] } = {}) {
  const cells = Array(29).fill("");
  Object.assign(cells, { 0: kind, 1: begin, 2: end, 3: low, 4: high, 5: parity, 6: pre, 7: street, 8: suffix, 9: post, 15: zip, 16: plus4, 17: zipLow, 18: extLow, 19: zipHigh, 20: extHigh, 24: county, 25: place });
  for (const code of specials) cells.push("01", code, "63");
  return cells.join(",");
}

test("jurisdiction keys follow the rate file's types", () => {
  assert.equal(jurisdictionKey("45", "13"), "state");
  assert.equal(jurisdictionKey("0", "121"), "c:121");
  assert.equal(jurisdictionKey("00", "5"), "c:005");
  assert.equal(jurisdictionKey("1", "4000"), "p:04000");
  assert.equal(jurisdictionKey("63", "L1725"), "s:L1725");
});

test("rate lines become dated fractions, old ones dropped", () => {
  const rates = parseRates([
    "13,45,13,0.04,0.04,0,0,20080101,29991231",
    "13,00,121,0.03,0.03,0,0,20200101,20201231",
    "13,00,121,0.03,0.03,0.01,0.01,20210101,29991231",
    "13,01,04000,0.019,0.019,0,0,20240101,29991231",
    "header,line",
  ].join("\n"), 20261201);
  assert.deepEqual(rates.state, [[20080101, 29991231, 0.04, 0.04, 0, 0]]);
  assert.deepEqual(rates["c:121"], [[20210101, 29991231, 0.03, 0.03, 0.01, 0.01]]);
  assert.equal(rates["p:04000"][0][2], 0.019);
});

test("a boundary line names its county, city and districts", () => {
  const cells = line({ county: "121", place: "4000", specials: ["L1725", "", "MARTA"] }).split(",");
  assert.deepEqual(boundaryKeys(cells), ["c:121", "p:04000", "s:L1725", "s:MARTA"]);
  assert.equal(streetOf(line({ pre: "n.", street: "Main", suffix: "St." }).split(",")), "N MAIN ST");
});

test("a ZIP code in one place keeps one set", () => {
  const r = boundaryReader(20261201);
  r.add(line({ zipLow: "30303", zipHigh: "30303", county: "121", place: "4000" }));
  assert.deepEqual(r.files()["30303"], { u: ["c:121", "p:04000"] });
});

test("a split ZIP code keeps its streets, ZIP+4 ranges and future dates", () => {
  const r = boundaryReader(20261201);
  r.add(line({ zipLow: "98056", zipHigh: "98056", county: "033" }));
  r.add(line({ kind: "4", zipLow: "98056", extLow: "1000", zipHigh: "98056", extHigh: "1999", place: "57745" }));
  r.add(line({ kind: "4", zipLow: "98056", extLow: "2000", zipHigh: "98056", extHigh: "2999", place: "57745" }));
  r.add(line({ kind: "A", zip: "98056", low: "101", high: "199", parity: "O", pre: "NE", street: "4TH", suffix: "ST", place: "57745" }));
  r.add(line({ kind: "A", zip: "98056", low: "201", high: "299", parity: "O", pre: "NE", street: "4TH", suffix: "ST", place: "57745" }));
  r.add(line({ kind: "A", zip: "98056", low: "100", high: "198", parity: "E", pre: "NE", street: "4TH", suffix: "ST", place: "57745", begin: "20270101" }));
  r.add(line({ kind: "A", zip: "98056", low: "1", high: "9", street: "OLD", suffix: "RD", end: "20200101" }));
  const z = r.files()["98056"];
  assert.deepEqual(z.sets, [["c:033"], ["p:57745"]]);
  assert.deepEqual(z.z, [[0]]);
  assert.deepEqual(z.p, [[1000, 2999, 1]], "touching ZIP+4 ranges join");
  assert.deepEqual(z.a["NE 4TH ST"], [[100, 198, "E", 1, 20270101], [101, 299, "O", 1]], "odd ranges a step of two apart join");
  assert.equal(z.a["OLD RD"], undefined, "lines that already ended are left out");
});

test("the newest file of each state wins", () => {
  const best = newestFiles(["/r/GAR2026Q4AUG1.csv", "/r/GAR2027Q1NOV23.csv", "/r/WAR2027Q1DEC1.zip", "/r/readme.pdf"], "R");
  assert.deepEqual(best, { GA: "/r/GAR2027Q1NOV23.csv", WA: "/r/WAR2027Q1DEC1.zip" });
});
