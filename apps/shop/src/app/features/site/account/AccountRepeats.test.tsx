// @vitest-environment jsdom
import { expect, test } from "vitest";
import { sampleRepeats } from "./repeatsAsk";
import { cartLineKey } from "../../../CartContext";
import { orderLineNotes } from "../orderLineNotes";
import { getCopy } from "../storeCopy";

test("Studio's sample deliveries come from the shop's own products, and a shop with no photos shows none", () => {
  expect(sampleRepeats([{ id: "x", title: "No photo" }])).toEqual([]);
  const rows = sampleRepeats([{ id: "tea", title: "Tea", retailPrice: 12, photos: [{ url: "/t.jpg" }] }], "2026-12-24");
  expect(rows.map((r) => [r.state, r.nextDay])).toEqual([["active", "2027-01-17"], ["active", "2027-01-29"], ["paused", ""]]);
  expect(rows[0].lines[0].title).toBe("Tea");
});

test("a repeat is its own line in the bag, beside the same thing bought once", () => {
  expect(cartLineKey({ id: "tea", repeat: "1m" })).not.toBe(cartLineKey({ id: "tea" }));
  expect(cartLineKey({ id: "tea", repeat: "1m" })).not.toBe(cartLineKey({ id: "tea", repeat: "2w" }));
});

test("an order line says how often it comes", () => {
  const notes = orderLineNotes({ id: "tea", repeat: { every: "2w" } }, (key, vars) => getCopy({}, key as any, vars), "account");
  expect(notes).toHaveLength(1);
  expect(notes[0].toLowerCase()).toContain("2 weeks");
});
