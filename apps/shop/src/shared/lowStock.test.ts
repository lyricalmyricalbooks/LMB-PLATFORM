import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as shop from "./lowStock";
import { runningLow } from "../app/admin/inventoryInsights";
import { lowStockAlert } from "../app/admin/adminAlerts";
import { stockInfo } from "../app/admin/catalogList";

const server = createRequire(import.meta.url)("../../functions/shared/lowStock.js") as typeof shop;
const alerts = createRequire(import.meta.url)("../../functions/lowStockAlert.js");

const tee = { id: "tee", title: "Tee", trackInventory: true, lowStockAt: 2, variants: [{ id: "s", name: "S", stock: 1 }, { id: "m", name: "M", stock: 20 }, { id: "l", name: "L", stock: 0 }] };
const mug = { id: "mug", title: "Mug", trackInventory: true, stockLevel: 4 };

describe.each([["shop", shop], ["server", server]])("low point (%s copy)", (_n, rules) => {
  it("uses the product's own point, else the shop's line", () => {
    expect(rules.lowLineFor(tee, 5)).toBe(2);
    expect(rules.lowLineFor(mug, 5)).toBe(5);
    expect(rules.lowLineFor({ lowStockAt: "" }, 5)).toBe(5);
    expect(rules.lowLineFor({ lowStockAt: 0 }, 5)).toBe(0);
    expect(rules.ownLowPoint({ lowStockAt: -1 })).toBeNull();
  });
});

describe("running low, size by size", () => {
  it("lists each size at or below its product's point, the same as the morning email", () => {
    const rows = runningLow([tee, mug, { ...mug, id: "draft", status: "draft" }], 5);
    expect(rows.map((r) => [r.key, r.stock, r.state])).toEqual([["tee::l", 0, "out"], ["tee::s", 1, "low"], ["mug", 4, "low"]]);
    expect(alerts.lowStockRows([tee, mug], 5).map((r: any) => r.key)).toEqual(rows.map((r) => r.key));
  });

  it("says it in one alert, which comes back when the list changes", () => {
    const a = lowStockAlert(runningLow([tee, mug], 5))!;
    expect(a.title).toBe("3 items are running low (1 sold out)");
    expect(a.detail).toBe("Tee (L): sold out, Tee (S): 1 left, Mug: 4 left.");
    expect(lowStockAlert(runningLow([tee], 5))!.key).not.toBe(a.key);
    expect(lowStockAlert([])).toBeNull();
  });

  it("shows a product as running low when one size is, even with plenty in all", () => {
    expect(stockInfo(tee, undefined, 5)).toMatchObject({ kind: "low", text: "2 running low · 21 in all" });
    expect(stockInfo({ ...tee, variants: [{ id: "m", name: "M", stock: 20 }] }, undefined, 5).kind).toBe("instock");
  });
});
