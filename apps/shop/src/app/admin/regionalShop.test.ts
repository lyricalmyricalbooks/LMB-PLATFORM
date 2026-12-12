import { stockValueCsv } from "./stockroom/stockValue";
import { expect, it, vi } from "vitest";
import { shopCalendarDay } from "../../shared/shopTimeZone";
import { parseMoney, planImport } from "./catalogImport";
import { catalogToCsv } from "./bulkPricing";
import { orderPreviewVars, previewItemsTable } from "./emailPreviewData";
import { salesReportCsv } from "./overview/salesReport";

vi.mock("../../lib/shopProfile", async (original) => ({ ...await original<object>(), shopCurrency: () => "USD" }));

it("imports US prices, refuses foreign prices and identifies report currency", () => {
  expect(parseMoney("US$1,200.50")).toBe(1200.5);
  expect(parseMoney("12 USD")).toBe(12);
  expect(parseMoney("CA$25")).toBeNaN();
  expect(parseMoney("12$34")).toBeNaN();
  expect(planImport("Title,Price (CAD)\nBook,12", []).problems.join()).toContain("Convert");
  expect(planImport("Title,Price (USD)\nBook,12", []).counts.create).toBe(1);
  const book = { id: "test", title: "Blue", retailPrice: 12, status: "draft" };
  expect(planImport(catalogToCsv([book]), [book]).counts.error).toBe(0);
  expect(salesReportCsv([], "2026-01-01", "2026-01-01")).toContain("(USD,");
});

it("uses the saved rate for lines and exact charged cents for the email total", () => {
  const order = { total: 20, subtotal: 20, shipping: 0, exchangeRate: 1.35, expectedCurrency: "CAD", expectedAmountMinor: 2699 };
  expect(orderPreviewVars({ total: 20 }).total_price).toBe("US$20.00");
  expect(orderPreviewVars(order).total_price).toBe("CA$26.99");
  expect(previewItemsTable(order)).toContain("CA$27.00");
});

it.each(["Toronto", "Chicago", "Denver", "Vancouver"])("keeps local dates through clock changes in %s", city => {
  for (const day of ["2026-03-08", "2026-11-01"]) {
    expect(shopCalendarDay(new Date(day + "T03:30:00Z"), "America/" + city)).toBe(day === "2026-03-08" ? "2026-03-07" : "2026-10-31");
    expect(shopCalendarDay(new Date(day + "T12:00:00Z"), "America/" + city)).toBe(day);
  }
});

it("labels the inventory valuation in the reporting currency", () => {
  const csv = stockValueCsv([{ id: "bk", title: "Dawn", maxPrint: 2, productionCost: 10, listPrice: 20, currency: "CAD" }], {}, { CAD_USD: 0.75 }, [], "Press", "2026-12-11");
  expect(csv).toContain("FX Rate (USD)");
  expect(csv).toContain("USD $30.00");
  expect(csv).not.toContain("(CAD)");
  expect(stockValueCsv([{ id: "ca", maxPrint: 2, currency: "CAD" }], {}, {}, [], "Press", "2026-12-11")).toContain("Incomplete valuation");
});
