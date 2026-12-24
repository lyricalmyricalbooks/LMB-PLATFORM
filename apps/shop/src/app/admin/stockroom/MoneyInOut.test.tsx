// @vitest-environment jsdom
// Tax & Bookkeeping › Money in and out: with no bank it still shows the books, each bank line is answered one at a time and
// lands in the books, an answer can be taken back, one account can be looked at alone, and an accountant changes nothing.
import { createRoot } from "react-dom/client";
import { act, type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, app: {}, db: {} }));
import { EMPTY_BANK_VIEW, type AccountLine, type BankFeedApi, type BankMatch, type BankView } from "./bankFeedApi";
import { MoneyInOut } from "./MoneyInOut";
import type { StockroomRecords } from "./stockroomData";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
type Row = Record<string, any>;
const settle = () => act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); });
const click = async (el: Element | null | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await settle(); };
const button = (words: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().startsWith(words));

const line = (id: string, date: string, cents: number, name: string, extra: Partial<AccountLine> = {}): AccountLine => ({ id, bankId: "", date, cents, currency: "CAD", name, account: "Chequing", accountId: "a", state: "waiting", ...extra });
const banked: BankView = {
  ...EMPTY_BANK_VIEW, addOn: { on: false, price: "", extraPrice: "", included: 2 },
  accounts: [{ id: "a", name: "Chequing", kind: "everyday", currency: "CAD", file: true, start: { date: "2026-11-30", cents: 100000 }, said: { date: "2026-12-20", cents: 98800 } }],
  lines: [line("paper", "2026-12-10", -1200, "PAPER SUPPLY CO"), line("canva", "2026-12-09", -1699, "CANVA* 02913"), line("in", "2026-12-08", 1699, "E-TRANSFER")],
};
const books: Row = { businessExpenses: [{ id: 7, desc: "Paper", amount: 12, currency: "CAD", date: "2026-12-10", cat: "Office" }], expenseRules: [{ id: "r1", match: "canva", cat: "Software & Subscriptions" }] };

function bankDoor(start: BankView) {
  let view = { ...start, waiting: start.lines.filter((l) => l.state === "waiting") };
  const decided: BankMatch[] = [], set = (lines: AccountLine[]) => (view = { ...view, lines, waiting: lines.filter((l) => l.state === "waiting") });
  const api: Partial<BankFeedApi> = {
    status: async () => view, check: async () => view,
    decide: async (matches) => { decided.push(...matches); return set(view.lines.map((l) => { const m = matches.find((x) => x.lineId === l.id); return m ? { ...l, state: m.kind, ref: m.ref } : l; })); },
    undecide: async (ids) => set(view.lines.map((l) => (ids.includes(l.id) ? { ...l, state: "waiting", ref: undefined } : l))),
  };
  return { api: api as BankFeedApi, decided };
}
async function show(view: BankView, owner = true) {
  document.body.innerHTML = "";
  const box = document.body.appendChild(document.createElement("div"));
  const door = bankDoor(view);
  let tc = structuredClone(books);
  const save = vi.fn(async (change: (tc: Row | null) => Row) => { tc = change(tc); return { ok: true, note: { tone: "ok", text: "Saved." }, taxCenter: tc }; });
  const records = { books: [], states: {}, taxCenter: tc } as unknown as StockroomRecords;
  const rows = [
    { date: "2026-12-10", type: "Business Exp.", sourceType: "businessExpense", itemId: 7, desc: "Paper", cat: "Office", baseAmount: 12, origAmount: 12, origCurrency: "CAD", isIncome: false },
    { date: "2026-11-02", type: "Sale", sourceType: "gift", itemId: 1, desc: "Gift (Support page)", cat: "Income", baseAmount: 40, isIncome: true },
  ];
  const draw: ReactNode = <MemoryRouter><MoneyInOut records={records} rows={rows} orders={[]} currency="CAD" span="2026" spanText="2026" today="2026-12-20"
    onTaxCenter={owner ? () => {} : undefined} bankDeps={{ api: door.api, save: save as never }} /></MemoryRouter>;
  await act(async () => createRoot(box).render(draw));
  await settle();
  return { box, ...door, save, tc: () => tc };
}

describe("Money in and out", () => {
  it("with no bank line yet, shows the books' own money and offers the free file first", async () => {
    const { box } = await show(EMPTY_BANK_VIEW);
    for (const words of ["In less out, 2026", "28.00", "Add a bank file", "opening soon", "December", "Paper"]) expect(box.textContent).toContain(words);
    expect(box.textContent).not.toContain("Support page");
    await click(button("Show November"));
    expect(box.textContent).toContain("Support page");
  });
  it("asks about one line at a time; a match touches only the bank's side", async () => {
    const { box, decided, save } = await show(banked);
    expect(box.textContent).toContain("3 to sort");
    expect(box.textContent).toContain("988.00");
    await click(button("Yes, that’s it"));
    expect(decided).toEqual([{ lineId: "paper", kind: "expense", ref: "7" }]);
    expect(save).not.toHaveBeenCalled();
    expect(box.textContent).toContain("2 to sort");
  });
  it("a new cost lands in the books once, and undo takes it out again", async () => {
    const { box, decided, tc } = await show(banked);
    await click(button("Yes, that’s it"));
    await click(button("Yes, add it"));
    expect(decided.at(-1)).toMatchObject({ lineId: "canva", kind: "added" });
    expect(tc().businessExpenses).toHaveLength(2);
    expect(tc().businessExpenses.find((e: Row) => String(e.id) === decided.at(-1)!.ref)).toMatchObject({ amount: 16.99, cat: "Software & Subscriptions", date: "2026-12-09" });
    await click(button("Undo"));
    expect(tc().businessExpenses).toHaveLength(1);
    expect(box.textContent).toContain("2 to sort");
  });
  it("something else takes the owner's own words", async () => {
    const { decided } = await show({ ...banked, lines: [banked.lines[2]] });
    await click(button("Something else"));
    const input = document.querySelector<HTMLInputElement>(".rp-mo-ask input")!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Deposit back from the hall"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => { input.closest("form")!.requestSubmit(); });
    await settle();
    expect(decided).toEqual([{ lineId: "in", kind: "other", ref: "Deposit back from the hall" }]);
  });
  it("one account shows its own lines, and says so when it agrees with the bank", async () => {
    const { box } = await show(banked);
    await click(button("Chequing"));
    expect(box.textContent).toContain("Chequing only.");
    expect(box.textContent).toContain("Agrees with the bank up to Dec 20");
    expect(box.textContent).toContain("CANVA* 02913");
    await click(button("Show all accounts"));
    expect(box.textContent).not.toContain("Chequing only.");
  });
  it("an accountant sees it all and has nothing to press that changes it", async () => {
    const { box } = await show(banked, false);
    expect(box.textContent).toContain("The shop’s owner sorts these.");
    for (const words of ["Yes, that’s it", "Add a bank file", "Accept all"]) expect(button(words)).toBeUndefined();
    await click(button("Chequing"));
    expect(button("More for")).toBeUndefined();
  });
});
