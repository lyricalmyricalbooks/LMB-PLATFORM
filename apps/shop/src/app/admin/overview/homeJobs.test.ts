import { describe, expect, it } from "vitest";
import { homeAlerts, openJobs, packHome, type HomeJob } from "./homeJobs";
import { runningOutRows } from "./HomePage";
import { waitedLine } from "./HomeTiles";

const job = (key: string, count: number | null, more: Partial<HomeJob> = {}): HomeJob => ({ key, kind: "Orders", title: key, count, action: "Open", onOpen: () => {}, ...more });

describe("Home's jobs", () => {
  it("puts trouble first, then the urgent, and leaves out what is empty or marked done", () => {
    const jobs = [job("reviews", 2), job("none", 0), job("unknown", null), job("money", 1, { urgent: true }), job("alert", 1, { danger: true }), job("done", 3)];
    expect(openJobs(jobs, { done: 3 }).map((j) => j.key)).toEqual(["alert", "money", "reviews"]);
  });
  it("brings a job marked done back once its count changes", () => {
    expect(openJobs([job("reviews", 4)], { reviews: 3 })).toHaveLength(1);
  });
  it("leaves out an alert another tile already says", () => {
    const alerts = ["ship-late", "low-stock", "test-mode", "emails"].map((id) => ({ id })) as any;
    const ids = (parcels: boolean, stock: boolean, testShop: boolean) => homeAlerts(alerts, { parcels, stock, testShop }).map((a) => a.id);
    expect(ids(true, true, true)).toEqual(["emails"]);
    expect(ids(false, false, false)).toEqual(["ship-late", "low-stock", "test-mode", "emails"]);
  });
});

describe("Home's rows", () => {
  const work = ["a", "b", "c", "d", "e", "f", "g"], fillers = ["x", "y", "z"];
  it("fills every row, whatever there is to show", () => {
    for (let n = 0; n <= work.length; n++) for (const best of [true, false]) for (const last of ["minute", null]) for (let f = 0; f <= 3; f++) {
      const cells = packHome(work.slice(0, n), { best, last, fillers: fillers.slice(0, f) });
      let row = 0;
      for (const c of cells) { row += c.span; expect(row, JSON.stringify(cells)).toBeLessThanOrEqual(6); if (row === 6) row = 0; }
      expect(row, JSON.stringify(cells)).toBe(0);
      expect(new Set(cells.map((c) => c.id)).size).toBe(cells.length);
      for (const id of work.slice(0, n)) expect(cells.some((c) => c.id === id)).toBe(true);
      if (last) expect(cells.some((c) => c.id === last)).toBe(true);
    }
  });
  it("shows no filler on a day that fills its rows by itself", () => {
    expect(packHome(["a", "b", "c"], { best: true, last: "minute", fillers }).map((c) => c.id)).toEqual(["a", "b", "c", "best", "minute"]);
    expect(packHome(["a", "b", "c", "d"], { best: true, last: "minute", fillers }).map((c) => c.id)).toEqual(["a", "b", "c", "best", "d", "minute"]);
  });
});

describe("Running out", () => {
  const NOW = Date.parse("2026-12-24T17:00:00Z");
  const book = (id: string, ...stock: number[]) => ({ id, title: id, trackInventory: true, stockLevel: stock[0], variants: stock.length > 1 ? stock.map((n, i) => ({ id: `${id}${i}`, name: `Size ${i}`, stockLevel: n })) : [] });
  it("gives a product one row, however many of its sizes are gone", () => {
    const rows = runningOutRows([], [book("Mug", 0, 0, 50), book("Bowl", 0), book("Full", 80)], 5, NOW);
    expect(rows.map((r) => r.bookId).sort()).toEqual(["Bowl", "Mug"]);
    expect(rows.find((r) => r.bookId === "Mug")).toMatchObject({ title: "Mug", out: true, note: "2 of its choices sold out" });
    expect(rows.find((r) => r.bookId === "Bowl")).toMatchObject({ out: true, note: "Sold out" });
  });
});

describe("the lines", () => {
  it("names who has waited longest", () => {
    const o = (name: string, ageDays: number) => ({ id: name, ageDays, customer: { name } }) as any;
    expect(waitedLine([o("Ada Moreau", 2), o("Ben", 0)])).toBe("Ada has waited longest, 2 days.");
    expect(waitedLine([o("Ada Moreau", 1)])).toBe("Ada has waited 1 day.");
    expect(waitedLine([o("Ada", 0), o("Ben", 0)])).toBe("All ordered today.");
    expect(waitedLine([{ id: "x", ageDays: 3 } as any, o("Ben", 1)])).toBe("The longest has waited 3 days.");
  });
});
