// Coming up (aheadPage.js): what falls on which day, bills of one day as one line, and the weeks and months it's read in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chapters, dayOfItem, gather, KINDS } from "./aheadPage.js";

const today = "2026-12-23"; // a Wednesday

test("bills of one day are one line that names two shops, and one bill keeps its own words", () => {
  const bill = (on, name) => ({ id: name, kind: "bill", on, name, shopId: name, title: `${name}’s bill`, words: "" });
  const [many, one] = gather([bill("2027-01-04", "Ash"), bill("2027-01-04", "Birch"), bill("2027-01-04", "Cedar"), bill("2027-01-05", "Dell")], today);
  assert.equal(many.title, "3 shops’ bills");
  assert.match(many.words, /^Ash, Birch and 1 more\./);
  assert.equal(many.shopId, null);
  assert.equal(one.title, "Dell’s bill");
});

test("a late date of your own counts as today, and says so", () => {
  assert.equal(dayOfItem({ on: "2026-12-20" }, today), today);
  assert.equal(gather([{ kind: "own", on: "2026-12-20" }], today)[0].late, true);
});

test("the list reads today, this week, next week, the rest of the month, then month by month", () => {
  const items = ["2026-12-23", "2026-12-27", "2026-12-28", "2027-01-03", "2027-01-04", "2027-02-01"].map((day) => ({ day }));
  assert.deepEqual(chapters(items, today).map((c) => [c.words, c.items.length]), [["Today", 1], ["Later this week", 1], ["Next week", 2], ["Later in January", 1], ["February", 1]]);
});

test("every kind the server sends has its picture and colour", async () => {
  const source = await (await import("node:fs/promises")).readFile(new URL("../ahead.js", import.meta.url), "utf8");
  const sent = [...source.matchAll(/add\("([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(sent.length > 5);
  for (const kind of sent) assert.ok(KINDS[kind], kind);
});
