import { describe, expect, it } from "vitest";
import type { ExpenseLine } from "./moneyReports";
import { pileUp } from "./ReceiptsGrid";
import { costIcon } from "./costIcon";

const line = (key: string, desc: string, receipt = "missing", over = {}) => ({ key, desc, receipt, scope: "business", itemId: "", date: "2026-01-01", ...over }) as unknown as ExpenseLine;

describe("receipts that repeat", () => {
  it("piles three or more of the same, where the first one stood, and leaves the rest alone", () => {
    const out = pileUp([line("a", "Hosting"), line("b", "Lunch"), line("c", "hosting "), line("d", "Hosting"), line("e", "Lunch")]);
    expect(out.map((p) => ("lines" in p ? p.lines.map((l) => l.key) : p.key))).toEqual([["a", "c", "d"], "b", "e"]);
  });
  it("never piles kept receipts with missing ones, nameless costs or two products' costs", () => {
    expect(pileUp([line("a", "Hosting"), line("b", "Hosting", "attached"), line("c", "Hosting")])).toHaveLength(3);
    expect(pileUp([line("a", ""), line("b", ""), line("c", "")])).toHaveLength(3);
    expect(pileUp(["x", "y", "z"].map((id) => line(id, "Print run", "missing", { scope: "item", itemId: id })))).toHaveLength(3);
  });
});

it("a cost's icon follows its category, and an unknown one still gets one", () => {
  expect(costIcon("Shipping & Postage")).not.toBe(costIcon("Software & Subscriptions"));
  expect(costIcon("Something new")).toBe(costIcon(""));
});
