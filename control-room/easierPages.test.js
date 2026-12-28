// What makes the control room's pages easier to use (28 December 2026): what waits comes first, what nobody uses folds
// away, a long line gets a phone's whole width, and every place's pages are in the phone's menu.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GROUPS } from "./palette.js";
import { usedFirst } from "./ui/offerUi.js";
import { rows } from "./ui/rows.js";
import { autopilotSaid } from "./ui/runUi.js";
import { boxesOf, changedBoxes, typeAgain } from "./ui/saveBar.js";

const el = (tag, props = {}, ...kids) => ({ tag, ...props, kids: kids.flat().filter(Boolean), addEventListener() {}, append(...more) { this.kids.push(...more); } });
const textOf = (node) => (typeof node === "string" ? node : [node?.textContent, ...(node?.kids ?? []).map(textOf)].filter(Boolean).join(" "));
globalThis.document ??= { createElementNS: () => ({ setAttribute() {}, append() {} }) };

test("tools shops use come first, and the ones nobody uses are one folded line", () => {
  const drawn = usedFirst({ el }, [{ words: "Tags", n: 0, of: 9 }, { words: "Collections", n: 1, of: 9 }, { words: "Points", n: 0, of: 9 }, { words: "Filters", n: 5, of: 9 }]);
  const [bars, fold] = drawn.kids;
  assert.deepEqual(bars.kids.map((li) => textOf(li)), ["Filters 5 of 9", "Collections 1 of 9"]);
  assert.equal(textOf(fold), "2 that no shop uses yet Tags, Points.");
  assert.equal(usedFirst({ el }, [{ words: "Tags", n: 1, of: 2 }]).kids.length, 1, "nothing to fold, no fold");
  assert.equal(usedFirst({ el }, [{ words: "Reddit", n: 0, of: 9, note: "1 shop counts sales from its ads" }]).kids.length, 1, "a line with something to say stays in sight");
  assert.match(textOf(usedFirst({ el }, [{ words: "Tags", n: 0, of: 2 }])), /No shop uses these yet Tags\./);
});

test("a row with a long line is marked, so a phone gives it the whole width", () => {
  const { kids } = rows({ el }, [{ title: "Short", sub: "A few words" }, { title: "Long", sub: "A line that says a good deal more than fits beside a button on a phone", data: { job: "x" } }]);
  assert.equal(kids[0].dataset.long, undefined);
  assert.deepEqual(kids[1].dataset, { job: "x", long: "" });
});

test("the menu on a phone opens every place's pages, and nothing in it is taken for a page", async () => {
  const app = await readFile(new URL("./app.js", import.meta.url), "utf8");
  const made = app.slice(app.indexOf('className: "cr-nav-pages"'), app.indexOf("function openPlace"));
  assert.match(made, /dataset: \{ opens: /);
  assert.doesNotMatch(made, /dataset: \{ page: /, "a link with data-page is read as a page, and hides the top bar");
  const page = await readFile(new URL("./index.html", import.meta.url), "utf8");
  for (const group of GROUPS) assert.ok(page.includes(`data-nav="${group.id}"`), group.id);
});

test("Save on Prices only shows once something is different, and what was typed survives a new read", () => {
  const form = (values) => { const boxes = Object.entries(values).map(([name, value]) => (typeof value === "boolean" ? { name, type: "checkbox", checked: value } : { name, type: "number", value })); return { elements: Object.assign([...boxes, { name: "", value: "Save" }], Object.fromEntries(boxes.map((b) => [b.name, b]))) }; };
  const was = boxesOf(form({ fee: "5.00", open: true }).elements);
  assert.deepEqual(was, { fee: "5.00", open: true });
  assert.deepEqual(changedBoxes(was, { fee: "5", open: true }), {}, "5 over 5.00 is the same price");
  assert.deepEqual(changedBoxes(was, { fee: "", open: true }), { fee: "" }, "an emptied box is a change");
  const typed = changedBoxes(was, { fee: "7", open: false });
  const again = form({ fee: "5.00", open: true });
  typeAgain(again, { ...typed, gone: "1" });
  assert.deepEqual(boxesOf(again.elements), { fee: "7", open: false });
});

test("the history says what Autopilot did, and who pressed it when somebody did", () => {
  assert.equal(autopilotSaid(null, "Fix shops that need a repair"), "Autopilot: fix shops that need a repair");
  assert.equal(autopilotSaid("You", "Send stuck emails again"), "You pressed: send stuck emails again");
});
