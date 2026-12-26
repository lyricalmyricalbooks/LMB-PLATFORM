// @vitest-environment jsdom
// Orders that can't be read, or haven't come yet, never show as a shop that sold nothing.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const m = vi.hoisted(() => ({ orders: vi.fn(), books: vi.fn(async () => [] as any[]) }));
vi.mock("../ordersCache", () => ({ getOrdersCached: m.orders }));
vi.mock("../api", () => ({ adminApi: { getAllBooks: m.books, getSettings: async () => ({}), getDailyAnalyticsBetween: async () => [] } }));
vi.mock("../googleAnalytics", () => ({ forgetReports: () => {}, googleAnalyticsApi: { report: async () => ({ connected: false, code: "no_property" }) } }));
vi.mock("../reports/reportsStore", () => ({ reportsStore: { loadReports: async () => [], loadNotes: async () => [] } }));
import { AnalyticsPage } from "./AnalyticsPage";

it("says the sales couldn't be read, with Try again, and shows no figures while they load", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  let fail!: (e: Error) => void;
  m.orders.mockReturnValueOnce(new Promise((_, no) => { fail = no; }));
  await act(async () => { createRoot(root).render(<AnalyticsPage />); });
  expect(root.textContent).toContain("Reading your");
  expect(root.textContent).not.toMatch(/no orders|\$0/i);
  await act(async () => { fail(new Error("offline")); });
  expect(root.textContent).toContain("Your sales couldn't be read");
  expect(root.textContent).not.toMatch(/no orders|\$0/i);

  m.orders.mockResolvedValue([]);
  m.books.mockRejectedValueOnce(new Error("offline"));
  const again = () => act(async () => { [...root.querySelectorAll("button")].find((b) => /Try again/.test(b.textContent || ""))!.click(); });
  await again();
  expect(root.textContent).toContain("Your sales couldn't be read");
  await again();
  expect(root.textContent).not.toContain("couldn't be read");
  expect(root.textContent).not.toContain("Reading your");
  expect(m.orders).toHaveBeenCalledTimes(3);
});
