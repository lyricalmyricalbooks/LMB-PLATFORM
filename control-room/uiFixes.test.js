// The control room's own pages, drawn with a made-up page: things that once went wrong on them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderCampaign } from "./ui/marketingUi.js";
import { fairTook } from "./ui/moneyUi.js";

const el = (tag, props = {}, ...kids) => ({ tag, ...props, kids: kids.flat().filter((kid) => kid !== null && kid !== undefined && kid !== false), addEventListener() {}, setAttribute() {}, append(...more) { this.kids.push(...more); } });
const words = (node) => (typeof node === "string" ? node : `${node.textContent ?? ""} ${(node.kids ?? []).map(words).join(" ")}`);
const money = (cents, code) => `${code === "USD" ? "US$" : code === "CAD" ? "CA$" : code}${(cents / 100).toFixed(2)}`;

test("a campaign whose website is no longer offered still opens, showing another website", () => {
  const before = globalThis.document;
  const node = () => ({ style: {}, dataset: {}, setAttribute() {}, append() {}, addEventListener() {} });
  globalThis.document = { createElementNS: node, createElement: node };
  try {
    const campaign = { id: "potters", title: "Potters", starter: "starter-gone", style: "", opens: "page", place: "flyer", audience: "makers", headline: "Hello", line: "A line", link: "https://colophon.example/go/potters", pressed: 1, asked: 0, shops: 0, opened: 0, waiting: [], spent: [], spentCents: 0, limitCents: 0, perDayCents: 0, trialDays: 0, state: "running", running: true, until: null };
    const drawn = renderCampaign({ el, view: { starters: [{ id: "starter-larder", name: "Larder", styles: [{ id: "larder" }] }], growth: { currency: "CAD" }, trialDays: 14 }, campaign, money, now: Date.now(), on: {} });
    assert.match(drawn.map((part) => (part ? words(part) : "")).join(" "), /isn’t offered to shops now, so the page shows another/);
  } finally {
    if (before === undefined) delete globalThis.document; else globalThis.document = before;
  }
});

test("sales at fairs keep each currency apart, and leave out Canadian dollars when there were none", () => {
  assert.equal(fairTook({ amount: 40, others: { USD: 12.5 } }, money), "CA$40.00 and US$12.50");
  assert.equal(fairTook({ amount: 0, others: { USD: 12.5 } }, money), "US$12.50");
  assert.equal(fairTook({ amount: 40 }, money), "CA$40.00");
  assert.equal(fairTook({ amount: 0 }, money), "CA$0.00");
});
