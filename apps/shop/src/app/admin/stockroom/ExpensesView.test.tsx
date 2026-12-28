// @vitest-environment jsdom
// Tax & Bookkeeping › Expenses and receipts: limits, one of two costs taken out and put back, a missing receipt found, bills
// and repeating costs as rows, and an accountant who changes nothing.
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, app: {}, db: {} }));
let kept: Record<string, any> = {};
vi.mock("./stockroomWrite", async (real) => ({ ...(await real<object>()), stockroomWriteApi: { updateSetting: async (_k: string, change: (v: any) => any) => { kept = change(kept); return { status: "saved", value: kept, conflicts: [], merged: false }; } } }));
vi.mock("./shopSettingsHook", () => ({ usePublicSettings: () => ({ taxes: { setup: { country: "CA", registered: true } } }) }));
let finder = false;
vi.mock("../featuresApi", async (real) => ({ ...(await real<object>()), useReceiptFinder: () => finder }));
import { ExpensesView } from "./ExpensesView";
import { taxCenterModel } from "./moneyReports";
import type { StockroomRecords } from "./stockroomData";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const settle = () => act(async () => { for (let i = 0; i < 15; i += 1) await Promise.resolve(); });
const click = async (el: Element | null | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await settle(); };
const button = (words: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().startsWith(words));
const cost = (id: number, date: string, desc: string, amount: number, more = {}) => ({ id, date, desc, amount, baseAmount: amount, currency: "CAD", cat: "Office", ...more });
const START = () => ({
  settings: { baseCurrency: "CAD" }, costLimits: { 2026: { Office: 40 } },
  businessExpenses: [cost(1, "2026-12-12", "Packing tape", 23.6), cost(2, "2026-12-13", "Packing tape", 23.6), cost(3, "2026-10-02", "Kiln", 3000, { capital: true, receipt: "https://x/k.pdf" })],
  bills: [{ id: "b1", supplier: "Clay House", amount: 640, currency: "CAD", dueDate: "2020-01-02", cat: "Office", status: "open" }],
  recurring: [{ id: "s1", desc: "Studio rent", amount: 250, currency: "CAD", frequency: "monthly", startDate: "2099-01-01", cat: "Office" }],
});
const box0 = () => ({ available: finder, on: finder, address: finder ? "receipts+x@colophon.example" : "", checkedAt: "", gmailCode: null, waiting: [] });
const inbox = { status: async () => box0(), check: async () => box0(), done: async () => {} };

function Page({ owner }: { owner: boolean }) {
  const [tc, setTc] = useState<Record<string, any>>(kept);
  const records = { books: [], states: {}, taxCenter: tc } as unknown as StockroomRecords;
  const args = { records, taxCenter: tc, today: "2026-12-24", now: new Date("2026-12-24T12:00:00Z") };
  const rows = tc.businessExpenses.map((e: any) => ({ date: e.date, sourceType: "businessExpense", itemId: e.id, desc: e.desc, cat: e.cat, baseAmount: e.amount, origAmount: e.amount, origCurrency: "CAD", isIncome: false }));
  const model = { rows, gaps: { gaps: [], hidden: [] }, trips: [], recurring: [], args } as unknown as ReturnType<typeof taxCenterModel>;
  return <ExpensesView records={records} model={model} allRows={rows} books={{}} states={{}} span="2026" spanText="2026" year="2026" today="2026-12-24" currency="CAD" money={(n) => `CA$${n.toFixed(2)}`} stockists={[]}
    onTaxCenter={owner ? setTc : undefined} onReceipt={() => {}} onEmailed={() => {}} onConfirm={() => {}} onLog={() => {}} onSeveral={() => {}} onFull={() => {}} inbox={inbox as never} />;
}
async function show(owner = true) {
  document.body.innerHTML = "";
  const box = document.body.appendChild(document.createElement("div"));
  await act(async () => createRoot(box).render(<MemoryRouter><Page owner={owner} /></MemoryRouter>));
  await settle();
  return box;
}
beforeEach(() => { kept = START(); });

describe("Expenses and receipts", () => {
  it("shows what is over its limit, without the big purchase in the running costs", async () => {
    const box = await show();
    for (const words of ["CA$47.20 day-to-day costs in 2026", "CA$7 over", "2 receipts missing", "Logged twice?"]) expect(box.textContent).toContain(words);
  });
  it("takes one of the two out, and Undo puts it back", async () => {
    const box = await show();
    await click(button("Remove one"));
    expect(kept.businessExpenses.map((e: any) => e.id)).toEqual([1, 3]);
    expect(box.textContent).not.toContain("Logged twice?");
    await click(button("Undo"));
    expect(kept.businessExpenses.map((e: any) => e.id).sort()).toEqual([1, 2, 3]);
  });
  it("opens the receipt finder only where it is switched on", async () => {
    await show();
    expect(button("Find receipts in my email")).toBeFalsy();
    finder = true;
    try {
      const box = await show();
      await click(button("Find receipts in my email"));
      expect(box.textContent).not.toContain("Where the money goes");
      expect(document.body.textContent).toContain("Receipt finder");
    } finally { finder = false; }
  });
  it("goes through the missing receipts one at a time", async () => {
    await show();
    await click(button("Go through them"));
    await click(button("It needs none"));
    expect(kept.businessExpenses.filter((e: any) => e.noReceiptNeeded || e.receiptExempt || e.noReceipt).length).toBe(1);
  });
  it("pays a bill from its row, and opens one as a page", async () => {
    const box = await show();
    await click(button("Bills to pay"));
    expect(box.textContent).toContain("1 bill late");
    await click(button("Add a bill"));
    expect(box.textContent).not.toContain("Where the money goes");
    await click(button("Cancel"));
    await click(button("Bills to pay"));
    await click(button("Mark the bill from Clay House paid"));
    await click([...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === "Mark paid"));
    expect(kept.bills[0].status).toBe("paid"); expect(kept.businessExpenses).toHaveLength(4);
    expect(box.textContent).toContain("Every bill is paid.");
  });
  it("shows an accountant everything and lets them change nothing", async () => {
    const box = await show(false);
    expect(box.textContent).toContain("Where the money goes");
    for (const w of ["Remove one", "Change limits", "Drop a receipt", "Go through", "Add receipt", "Add the receipt", "More for Packing"]) expect(button(w)).toBeUndefined();
    await click(button("Bills to pay")); expect(button("Add a bill")).toBeUndefined(); expect(button("Mark the bill")).toBeUndefined();
    await click(button("Repeating")); expect(box.textContent).toContain("Studio rent"); expect(button("Add a repeating")).toBeUndefined();
    await click(button("Big purchases")); expect(button("Add a big purchase")).toBeUndefined();
    expect(kept).toEqual(START());
  });
});
