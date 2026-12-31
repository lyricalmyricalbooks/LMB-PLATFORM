import { test } from "node:test";
import assert from "node:assert/strict";
import { hexToHsv, hsvToHex, matching, optionsOf, plusDays, quickDays, readDay, readTime, timesFor, whereTo } from "./pickers.js";
import { stale } from "./sync.mjs";

test("both copies match (node shared/pickers/sync.mjs)", () => assert.deepEqual(stale(), []));

const option = (label, index, more = {}) => ({ tagName: "OPTION", label, value: more.value ?? label, index, dataset: {}, hidden: false, disabled: false, selected: false, ...more });
test("a list's rows: headings, hints, what is picked, and no empty Choose… line", () => {
  const rows = optionsOf({ children: [
    option("Choose…", 0, { value: "", disabled: true }), option("Everyone", 1, { selected: true, dataset: { hint: "42 people" } }),
    { tagName: "OPTGROUP", label: "Groups", disabled: false, children: [option("Regulars", 2), option("Away", 3, { disabled: true })] },
    { tagName: "OPTGROUP", label: "Empty", disabled: false, children: [] },
  ] });
  assert.deepEqual(rows.map((r) => r.head ?? r.label), ["Everyone", "Groups", "Regulars", "Away"]);
  assert.deepEqual([rows[0].on, rows[0].hint, rows[0].at, rows[3].off], [true, "42 people", 1, true]);
});

test("typing finds by any word, first letters, accents and other words", () => {
  const rows = [{ head: "Places" }, ...["United Kingdom", "United States", "Côte d’Ivoire", "Something else"].map((label, at) => ({ at, label, also: label === "United States" ? "america" : "" }))];
  const found = (q) => matching(rows, q).filter((r) => !r.head).map((r) => r.label);
  assert.deepEqual(found("king"), ["United Kingdom"]);
  assert.deepEqual(found("uk"), ["United Kingdom"]);
  assert.deepEqual(found("cote"), ["Côte d’Ivoire"]);
  assert.deepEqual(found("america"), ["United States"]);
  assert.deepEqual(found("zzz"), ["Something else"], "something else is always there to pick");
  assert.equal(matching(rows, "").length, rows.length);
});

test("a typed day, in English and French", () => {
  const today = "2026-12-27";
  assert.equal(readDay("Jan 5", { today }), "2027-01-05");
  assert.equal(readDay("5 janvier", { today }), "2027-01-05");
  assert.equal(readDay("August 3rd", { today, back: true }), "2026-08-03");
  // A box for either side of today (an expense's date): the closest one, so December is last month in January.
  assert.equal(readDay("Dec 20", { today: "2027-01-10", near: true }), "2026-12-20");
  assert.equal(readDay("Jan 5", { today: "2027-01-10", near: true }), "2027-01-05");
  assert.equal(readDay("Jan 5", { today: "2026-12-31", near: true }), "2027-01-05");
  assert.equal(readDay("Feb 29", { today: "2027-03-01", near: true }), "2028-02-29");
  for (const [said, day] of [["Jan 5 28", "2028-01-05"], ["5 janvier 28", "2028-01-05"], ["Jan 5, '28", "2028-01-05"], ["28 jan", "2027-01-28"]]) assert.equal(readDay(said, { today }), day, said);
  assert.equal(readDay("2027-02-28", { today }), "2027-02-28");
  assert.equal(readDay("Feb 29 2028", { today }), "2028-02-29");
  for (const not of ["Feb 30", "soon", "14", ""]) assert.equal(readDay(not, { today }), null, not);
  assert.equal(plusDays("2026-03-07", 2), "2026-03-09", "over the clock change");
});

test("quick days and times keep to what the box takes", () => {
  const today = "2026-12-27";
  assert.deepEqual(quickDays({ today, max: today }).map(([w]) => w), ["Today", "Yesterday", "A week ago", "A month ago"]);
  assert.deepEqual(quickDays({ today, min: "2026-12-28" }).map(([w]) => w), ["Tomorrow", "In a week", "In a month"]);
  assert.equal(timesFor().length, 96);
  assert.deepEqual(timesFor({ step: 300, min: "09:00", max: "09:20" }), ["09:00", "09:05", "09:10", "09:15", "09:20"], "opening hours go by five minutes");
  assert.deepEqual(timesFor({ step: 3600, min: "09:00", max: "11:00", value: "09:07" }), ["09:00", "09:07", "10:00", "11:00"]);
});

test("a typed time", () => {
  for (const [typed, half, time] of [["9:05", true, "09:05"], ["9am", true, "09:00"], ["12 am", true, "00:00"], ["2:30 pm", true, "14:30"], ["2:30", true, "14:30"], ["2:30", false, "02:30"], ["02:30", true, "02:30"], ["14h30", false, "14:30"], ["905", true, "09:05"], ["17", false, "17:00"]]) assert.equal(readTime(typed, half), time, typed);
  for (const not of ["25:00", "9:75", "13pm", "noon", ""]) assert.equal(readTime(not), null, not);
});

test("colours come back the same", () => {
  for (const hex of ["#000000", "#ffffff", "#e8402a", "#1f1e1b", "#a9e8c6", "#808080", "#0000ff"]) assert.equal(hsvToHex(hexToHsv(hex)), hex);
  assert.equal(hexToHsv("red"), null);
});

test("a panel never leaves the window, and a calendar is never cut", () => {
  for (const [w, h] of [[1440, 900], [1024, 640]]) for (let x = 0; x < w - 60; x += 97) for (let y = 0; y < h - 40; y += 61) for (const [size, whole] of [[{ width: 220, height: 900 }, false], [{ width: 336, height: 470 }, true]]) {
    const to = whereTo({ left: x, right: x + 60, top: y, bottom: y + 40 }, size, { width: w, height: h }, whole);
    assert.ok(to.left >= 12 && to.left + size.width <= w - 12 && to.top >= 0 && to.top + to.height <= h, `${w}×${h} at ${x},${y}`);
    if (whole) assert.equal(to.height, size.height);
  }
});
