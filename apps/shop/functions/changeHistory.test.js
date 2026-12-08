// The shop's change history (legal protection plan part 4): policies, sales tax and prices, kept by the server.
import { describe, it, expect } from "vitest";
import changeHistory from "./changeHistory";
const { POLICY_KEPT, historyEntry, priceChanges, settingsChanges } = changeHistory;

describe("what the shop's policies, tax and prices said, and when they changed", () => {
  it("keeps each changed policy's words before and after, and nothing for policies left alone", () => {
    const before = { policies: { returns: "30 days.", privacy: "We keep little." } };
    const after = { policies: { returns: "14 days.", privacy: "We keep little.", shipping: "Ships in 3 days." } };
    expect(settingsChanges(before, after)).toEqual([
      { kind: "policy", key: "returns", before: "30 days.", after: "14 days." },
      { kind: "policy", key: "shipping", before: "", after: "Ships in 3 days." },
    ]);
    expect(settingsChanges(after, after)).toEqual([]);
  });

  it("keeps sales tax switched off or its rates changed, and caps a very long policy", () => {
    const rates = [{ region: "ON", rate: 13 }];
    expect(settingsChanges({ taxes: { rates } }, { taxes: { rates, collect: false } })).toEqual([
      { kind: "tax", key: "taxes", before: { collect: true, rates }, after: { collect: false, rates } },
    ]);
    expect(settingsChanges({ taxes: { rates } }, { taxes: { rates: [{ region: "ON", rate: 15 }] } })).toHaveLength(1);
    expect(settingsChanges({}, { policies: { terms: "x".repeat(POLICY_KEPT + 50) } })[0].after).toHaveLength(POLICY_KEPT);
  });

  it("notes a product's price, sale price and each size's price, and not other edits", () => {
    const before = { title: "Salt Hours", price: 20, variants: [{ id: "a", name: "Signed", price: 30 }, { id: "b", price: 20 }] };
    const after = { title: "Salt Hours (2nd ed.)", price: "25", salePrice: 18, variants: [{ id: "a", name: "Signed", price: 35 }, { id: "b", price: 20 }, { id: "c", price: 99 }] };
    expect(priceChanges(before, after)).toEqual([
      { kind: "price", key: "price", before: 20, after: 25 },
      { kind: "price", key: "salePrice", before: null, after: 18 },
      { kind: "price", key: "variant:a", label: "Signed", before: 30, after: 35 },
    ]);
    expect(priceChanges(before, { ...before, title: "New title" })).toEqual([]);
    expect(priceChanges(null, after)).toEqual([]);
  });

  it("stamps each entry with when, and the product it's about", () => {
    expect(historyEntry({ kind: "price", key: "price", before: 1, after: 2 }, { at: "2026-12-08T10:00:00Z", about: { id: "b1", title: "Salt Hours" } }))
      .toEqual({ kind: "price", key: "price", before: 1, after: 2, about: { id: "b1", title: "Salt Hours" }, at: "2026-12-08T10:00:00Z" });
  });
});
