import { test } from "node:test";
import assert from "node:assert/strict";
import { judge } from "./compare.mjs";

const view = (file, extra = {}) => ({ file, colours: ["rgb(1, 1, 1)"], fonts: ["Old"], corners: ["8px"], tokens: {}, ...extra });
const tokens = (colour) => ({ "--rp-ink": { kind: "colour", value: colour } });
const shots = (screens) => ({ screens: screens.map(([name, v]) => ({ key: name, name, views: { day: v } })) });

test("a skipped pop-up is caught: it didn't change and still shows the old colour", () => {
  const before = shots([["orders", view("a", { tokens: tokens("rgb(1, 1, 1)") })], ["orders › Refund", view("b", { tokens: tokens("rgb(1, 1, 1)") })]]);
  const after = shots([["orders", view("c", { colours: ["rgb(2, 2, 2)"], tokens: tokens("rgb(2, 2, 2)") })], ["orders › Refund", view("b", { tokens: tokens("rgb(2, 2, 2)") })]]);
  const r = judge(before, after, { same: (a, b) => a === b });
  assert.deepEqual(r.unchanged, ["orders › Refund"]);
  assert.deepEqual(r.old, [{ name: "orders › Refund", left: ["colour rgb(1, 1, 1)"] }]);
});

test("a written reason settles a screen, scope leaves the others out, and a screen that vanished is named", () => {
  const before = shots([["orders", view("a")], ["orders › Refund", view("b")], ["catalog", view("c")]]);
  const after = shots([["orders", view("a")]]);
  const r = judge(before, after, { scope: ["orders"], reviewed: { orders: "kept on purpose" }, same: (a, b) => a === b });
  assert.deepEqual([r.unchanged, r.old, r.missing], [[], [], ["orders › Refund"]]);
});

test("a pop-up that was never photographed stays open until someone says why", () => {
  const map = { screens: [] }, never = [{ id: "popup:A.tsx#A/Dialog", kind: "popup" }, { id: "view:A.tsx#B", kind: "view" }];
  const r = judge(map, map, { same: () => true, never });
  assert.deepEqual(r.unseen, ["popup:A.tsx#A/Dialog"]);
  assert.deepEqual(judge(map, map, { same: () => true, never, reviewed: { "popup:A.tsx#A/Dialog": "looked" } }).unseen, []);
});

test("a scope takes in the pages behind it, and a picture that failed or went missing stays open", () => {
  const shot = (name, views) => ({ key: name, name, views: Object.fromEntries(views.map((v) => [v, { file: `${name}-${v}`, colours: [], fonts: [], corners: [], tokens: {} }])) });
  const before = { screens: [shot("orders/o1 › Refund", ["day", "phone"]), shot("ordersheet", ["day"])], lost: [{ name: "orders › Help" }, { name: "reviews › Pin" }] };
  const after = { screens: [shot("orders/o1 › Refund", ["day"])] };
  const r = judge(before, after, { scope: ["orders"], same: () => false });
  assert.deepEqual(r.rows.map((x) => x.name), ["orders/o1 › Refund"]);
  assert.deepEqual(r.dropped, ["orders/o1 › Refund: phone", "orders › Help: no picture was taken before"]);
});
