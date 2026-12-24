// @vitest-environment jsdom
// Record a sale: the products sold lately to tap, each with its own price, and a second tap for one more.
import { createRoot } from "react-dom/client";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../ordersStore", () => ({ loadOrderBooks: async () => [] }));
import { ManualSale } from "./ManualPage";
import { quickPicks } from "./SaleBasket";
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

  it("adds each tapped product at its own price, one more on a second tap, and keeps a price typed by hand", async () => {
    const el = document.createElement("div"); document.body.append(el);
    const root = createRoot(el);
    await act(async () => root.render(<ManualSale records={records} />));
    const tap = async (name: string) => act(async () => { [...el.querySelectorAll<HTMLButtonElement>(".rp-pop-picks button")].find((b) => b.textContent?.includes(name))!.click(); });
    const box = (label: string) => el.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
    await tap("Mug");
    await tap("Print");
    expect([box("Price each, Mug").value, box("Price each, Print").value]).toEqual(["28", "24"]);
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box("Price each, Mug"), "20"); box("Price each, Mug").dispatchEvent(new Event("input", { bubbles: true })); });
    await tap("Mug");
    expect([box("How many Mug").value, box("Price each, Mug").value, box("How many Print").value]).toEqual(["2", "20", "1"]);
    expect(el.textContent).toContain("64.00");
    await act(async () => root.unmount());
  });
});
