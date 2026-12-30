// The Bills page and Might leave, drawn without a page: what the figures say.
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderLeaving } from "./ui/leavingUi.js";
import { renderBills } from "./ui/moneyUi.js";

const said = [];
const node = (props = {}) => {
  if (props.textContent) said.push(props.textContent);
  return { ...props, style: { setProperty() {} }, dataset: {}, classList: { add() {}, toggle() {} }, append() {}, replaceChildren() {}, setAttribute() {}, addEventListener() {} };
};
const el = (_tag, props) => node(props);
globalThis.document ??= { createElementNS: () => node(), createElement: () => node(), createTextNode: () => node() };
const money = (cents, code) => `${code} ${(cents / 100).toFixed(2)}`;
const day = (value) => value;
const drawn = (draw) => { said.length = 0; draw(); return [...said]; };

test("Paid so far leaves out what was sent back", () => {
  const bill = (more) => ({ name: "Fern", shopId: "fern", currency: "CAD", state: "paid", date: "2026-11-30", totalCents: 500, refundedCents: 0, ...more });
  const words = drawn(() => renderBills({ el, money, day, onOpen() {}, data: { bills: [bill(), bill({ refundedCents: 200 })] } }));
  assert.ok(words.includes("CAD 8.00"), words.join(" | "));
  assert.ok(!words.includes("CAD 10.00"));
  assert.ok(words.some((w) => w.includes("CAD 2.00 sent back")));
});

test("Might leave shows each currency on its own", () => {
  const shop = (shopId, currency) => ({ shopId, name: shopId, monthlyCents: 600, currency, risk: { reasons: [] }, pay: null, ending: null, closesAt: null });
  const words = drawn(() => renderLeaving({ el, money, day, list: [shop("wasp", "USD"), shop("fern", "CAD")], currency: "CAD", actionsOf: () => [], onOpen() {} }));
  assert.ok(words.includes("CAD 6.00 and USD 6.00"), words.join(" | "));
});
