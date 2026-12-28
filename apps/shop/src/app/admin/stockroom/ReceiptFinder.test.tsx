// @vitest-environment jsdom
// Receipt finder on the page: what was found, adding all, attaching, going through the doubtful ones, and the start.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, app: {}, db: {} }));
let kept: Record<string, any> = {};
vi.mock("./stockroomWrite", async (real) => ({ ...(await real<object>()), stockroomWriteApi: { updateSetting: async (_k: string, change: (v: any) => any) => { kept = change(kept); return { status: "saved", value: kept, conflicts: [], merged: false }; } } }));
import type { CostLine } from "./costLines";
import { ReceiptFinder } from "./ReceiptFinder";
import type { InboxView, WaitingReceipt } from "./receiptInboxApi";
import { taxRatesApi } from "./taxRates";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.spyOn(taxRatesApi, "expenseRatesFor").mockResolvedValue({});
const settle = () => act(async () => { for (let i = 0; i < 40; i += 1) await Promise.resolve(); });
const button = (words: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().startsWith(words));
const click = async (words: string) => { const el = button(words); expect(el, words).toBeTruthy(); await act(async () => { el!.click(); }); await settle(); };
const mail = (id: string, vendor: string, total: string, more: Partial<WaitingReceipt> & { facts?: any } = {}): WaitingReceipt => ({ id, from: `${vendor} <hi@${id}.example>`, subject: "Your receipt", receivedAt: "2026-11-11T10:00:00.000Z", looksLike: true, hasFile: false, fileName: "", snippet: "", ...more,
  facts: more.facts === null ? null : { vendor, what: `Goods from ${vendor}`, date: "2026-11-11", total, tax: "", currency: "CAD", number: id, taxNumber: "1", ...more.facts } });
const missing: CostLine = { key: "biz:7", id: "7", scope: "business", itemId: "", itemTitle: "", date: "2026-11-10", desc: "Clay", vendor: "Clay House", cat: "Other", trip: "", ref: "", base: 90, noRate: false, amount: 90, currency: "CAD", taxPaid: 0, counts: 1, receipt: "missing", receipts: [], big: null, made: "" };
const ALL = () => [mail("a", "Box Co", "20.00"), mail("b", "Lamp Co", "30.00"), mail("c", "Clay House", "90.00"), mail("d", "Heat Co", "", { facts: null, skip: "no-amount", link: "https://pay.example/r/1" }), mail("e", "Post", "", { facts: null, skip: "notice" })];

let view: InboxView, root: Root;
const api = {
  status: async () => view, check: async () => view, start: async () => (view = { ...view, on: true }), stop: async () => (view = { ...view, on: false }), codeSeen: async () => view, newAddress: async () => view,
  done: async () => {}, doneAll: vi.fn(async (ids: string[]) => { view = { ...view, waiting: view.waiting.filter((r) => !ids.includes(r.id)) }; }), words: async () => "Thank you", read: vi.fn(async () => view), sender: async () => view,
  file: async () => new File(["x"], "r.pdf"),
};
function Page() {
  const [tc, setTc] = useState<Record<string, any> | null>(kept);
  return <ReceiptFinder api={api as never} initial={null} lines={[missing]} taxCenter={tc} base="CAD" today="2026-12-01" claims onTaxCenter={setTc} onView={() => {}} onClose={() => {}} upload={async () => "https://files.example/r"} />;
}
async function show(waiting: WaitingReceipt[], more: Partial<InboxView> = {}) {
  view = { available: true, on: true, address: "receipts+x@colophon.example", checkedAt: new Date().toISOString(), gmailCode: null, waiting, senders: [], ...more };
  const box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  await act(async () => root.render(<MemoryRouter><Page /></MemoryRouter>));
  await settle();
  return box;
}
beforeEach(() => { document.body.innerHTML = ""; kept = { businessExpenses: [{ id: 7, desc: "Clay", vendor: "Clay House", amount: 90, cat: "Other", date: "2026-11-10" }] }; api.doneAll.mockClear(); });
afterEach(async () => { await act(async () => root.unmount()); });

describe("Receipt finder", () => {
  it("says what was found and adds nothing by itself", async () => {
    const box = await show(ALL());
    for (const words of ["5 emails read", "in 2 new costs", "1 fits a cost with no receipt", "1 to check"]) expect(box.textContent).toContain(words);
    expect(kept.businessExpenses).toHaveLength(1);
  });
  it("adds every new one at once", async () => {
    await show(ALL());
    await click("Add all 2");
    expect(kept.businessExpenses.map((e: any) => e.amount).sort()).toEqual([20, 30, 90]);
    expect(api.doneAll).toHaveBeenCalledWith(["a", "b"]);
  });
  it("attaches one to its cost without making another", async () => {
    await show(ALL());
    await click("Attach it");
    expect(kept.businessExpenses).toHaveLength(1);
    expect(JSON.stringify(kept)).toContain("https://files.example/r");
  });
  it("asks for the amount of one behind a link, with the link at hand", async () => {
    await show(ALL());
    await click("Look at it");
    expect(document.querySelector('a[href="https://pay.example/r/1"]')).toBeTruthy();
    const before = kept.businessExpenses.length;
    await click("Add it");
    expect(kept.businessExpenses).toHaveLength(before);
    expect(document.querySelector('[aria-invalid="true"]')).toBeTruthy();
  });
  it("starts with three steps and the address when nothing has come", async () => {
    const box = await show([]);
    for (const words of ["Open Gmail with the search done", "Forward as attachment", "receipts+x@colophon.example"]) expect(box.textContent).toContain(words);
    await click("Collect new ones automatically");
    expect(document.body.textContent).toContain("Bring in the receipts rule");
  });
  it("says Opening soon until the platform opens it", async () => {
    expect((await show([], { available: false, on: false, address: "" })).textContent).toContain("Opening soon");
  });
});
