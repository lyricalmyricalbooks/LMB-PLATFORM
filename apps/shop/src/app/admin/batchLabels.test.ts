import { beforeEach, describe, expect, it, vi } from "vitest";

const rates = vi.fn();
const buy = vi.fn();
vi.mock("./api", () => ({ adminApi: { getCanadaPostLabelRates: (...a: unknown[]) => rates(...a), buyCanadaPostLabel: (...a: unknown[]) => buy(...a) } }));

import { buyRow, cheapestForRest, labelBatchOf, labelTotals, priceRow, readyRows, startingRate, type LabelRow } from "./batchLabels";
import { addressKey, packingKey } from "./fulfillment";

const ready = (id: string, extra: any = {}) => {
  const order: any = { id, paymentStatus: "paid", items: [{ id: "a", title: "A", quantity: 1 }], customer: { address: { street: "1 Main", city: "Toronto", country: "CA", zip: "M6G 3H1", state: "ON" } }, ...extra };
  return { ...order, operations: { addressReviewed: addressKey(order), packed: packingKey(order), ...extra.operations } };
};
const offered = [{ id: "cheap", name: "Regular Parcel", amount: 10.1, currency: "CAD" }, { id: "fast", name: "Xpresspost", amount: 20.2, currency: "CAD" }];
const box = { length: "10", width: "8", height: "2" };

describe("buying labels for several orders", () => {
  beforeEach(() => { rates.mockReset(); buy.mockReset(); });

  it("takes packed orders with no label and counts the rest", () => {
    const orders = [ready("ok"), ready("labelled", { labelUrl: "https://x" }), ready("test", { isTest: true, practiceOrder: true }), ready("unpaid", { paymentStatus: "unpaid" }), ready("unticked")];
    const { act, skipped } = labelBatchOf(orders, new Set(["ok", "labelled", "test", "unpaid"]));
    expect(act.map((o) => o.id)).toEqual(["ok"]);
    expect(skipped).toBe(3);
  });

  it("starts on the service the customer paid for, and never swaps it silently", () => {
    expect(startingRate(offered, {})).toBe("cheap");
    expect(startingRate(offered, { shippingMethod: "Canada Post Xpresspost" })).toBe("fast");
    expect(startingRate(offered, { shippingMethod: "Courier" })).toBe("");
  });

  it("adds the ready rows' prices to the cent", async () => {
    rates.mockResolvedValue({ shipmentId: "s", rates: offered });
    const rows = [await priceRow(ready("a"), box), await priceRow(ready("b", { shippingMethod: "Xpresspost" }), box), await priceRow(ready("c", { shippingMethod: "Courier" }), box)];
    expect(readyRows(rows)).toHaveLength(2);
    expect(labelTotals(rows)).toEqual([{ currency: "CAD", amount: 30.3 }]);
    expect(rows[2].rateId).toBe("");
    expect(labelTotals(cheapestForRest(rows))).toEqual([{ currency: "CAD", amount: 40.4 }]);
  });

  it("never offers a failed purchase again from the same window", async () => {
    buy.mockRejectedValue(new Error("A label purchase is pending."));
    const row: LabelRow = { order: ready("a"), rates: offered, shipmentId: "s", rateId: "cheap", problem: "" };
    const after = await buyRow(row);
    expect(after.problem).toBeTruthy();
    expect(readyRows([after])).toHaveLength(0);
    expect(buy).toHaveBeenCalledTimes(1);
  });
});
