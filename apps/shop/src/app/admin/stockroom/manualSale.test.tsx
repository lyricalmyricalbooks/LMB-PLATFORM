// @vitest-environment jsdom
// Record a sale: the products sold lately to tap, and the price that follows the product (never the last one's).
import { createRoot } from "react-dom/client";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../ordersStore", () => ({ loadOrderBooks: async () => [] }));
import { ManualSale, quickPicks } from "./ManualPage";
import type { StockroomRecords } from "./stockroomData";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const records = {
  books: [{ id: "mug", title: "Mug", listPrice: 28, currency: "CAD" }, { id: "print", title: "Print", listPrice: 24, currency: "CAD" }, { id: "tea", title: "Tea", listPrice: 16, currency: "CAD" }],
  states: { print: { hist: [{ date: "2026-12-01" }] }, tea: { hist: [{ date: "2026-12-20", voided: true }] } }, taxCenter: null,
} as unknown as StockroomRecords;

describe("Record a sale", () => {
  it("offers what sold most recently first, leaving out voided sales", () => {
    expect(quickPicks(records).map((p) => p.id)).toEqual(["print", "mug", "tea"]);
  });

  it("moves the price to the tapped product, and keeps a price typed by hand", async () => {
    const el = document.createElement("div"); document.body.append(el);
    const root = createRoot(el);
    await act(async () => root.render(<ManualSale records={records} />));
    const tap = async (name: string) => act(async () => { [...el.querySelectorAll<HTMLButtonElement>(".sb-picks button")].find((b) => b.textContent?.includes(name))!.click(); });
    const price = () => el.querySelectorAll<HTMLInputElement>('input[type="number"]')[1];
    await tap("Mug");
    expect(Number(price().value)).toBe(28);
    await tap("Print");
    expect(Number(price().value)).toBe(24);
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(price(), "20"); price().dispatchEvent(new Event("input", { bubbles: true })); });
    await tap("Mug");
    expect(price().value).toBe("20");
    await act(async () => root.unmount());
  });
});
