// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fairNameOf, registerSalesForDay } from "@stockroom/fair-mode.js";

vi.mock("./stockroomWrite", () => ({
  stockroomWriteApi: { saveBookState: vi.fn() },
  describeResult: (r: { message?: string }) => ({ tone: "error", text: r.message || "Refused." }),
}));
import { stockroomWriteApi } from "./stockroomWrite";
import { stockroomApi } from "./stockroomData";
import { Till } from "./TillPage";
import { addTillLine, cashKept, readTillDay, writeTillDay, keepTillDay, retryTillDays, cartLines, cashChange, findItems, initials, leftFor, newTillSale, readQueue, tillItems, totalsOf, uploadLine, waitingCopies, writeQueue } from "./till";
import type { StockroomRecords } from "./stockroomData";
import { openCashDrawer } from "./tillDrawer";

const records = (): StockroomRecords => ({
  books: [
    { id: "salt", title: "Salt Almanac", listPrice: 18, currency: "CAD", isbn: "978-1-23456-789-7" },
    { id: "tide", title: "Tidewrack", listPrice: 12, currency: "CAD" },
    { id: "zine", title: "The Ferry Poems", listPrice: 10, currency: "USD" },
  ],
  states: { salt: { stock: 38, hist: [] }, tide: { stock: 1, hist: [] }, zine: { hist: [] } },
  taxCenter: null,
});

describe("till rules", () => {
  it("makes tiles with initials, prices and copies on hand", () => {
    const items = tillItems(records());
    expect(items.map((i) => [i.initials, i.price, i.cur, i.onHand, i.tone])).toEqual([
      ["SA", 18, "CAD", 38, "mint"], ["T", 12, "CAD", 1, "apricot"], ["FP", 10, "USD", null, "sky"],
    ]);
    expect(initials("A")).toBe("A");
    expect(findItems(items, "9781234567897").map((i) => i.id)).toEqual(["salt"]);
    expect(findItems(items, "ferry").map((i) => i.id)).toEqual(["zine"]);
  });

  it("totals per currency and counts down copies left", () => {
    const items = tillItems(records());
    const cart = { salt: 1, tide: 2, zine: 1 };
    const lines = cartLines(cart, items);
    expect(totalsOf(lines)).toEqual([{ cur: "CAD", amount: 42 }, { cur: "USD", amount: 10 }]);
    const sale = newTillSale(lines.slice(0, 1), "Cash", "", 1_700_000_000_000);
    expect(leftFor(items[0], waitingCopies([sale]), { salt: 2 })).toBe(35);
    expect(leftFor(items[1], {}, cart)).toBe(-1);
    expect(leftFor(items[2], {}, cart)).toBeNull();
  });

  it("adds the stockroom register's row once, readable by its end-of-day rules", () => {
    const items = tillItems(records());
    const sale = newTillSale(cartLines({ tide: 2 }, items), "Card", "Harbour Fair", new Date(2026, 10, 11, 14).getTime());
    const state: Record<string, unknown> = { stock: 1, hist: [] };
    const mutate = addTillLine(sale, sale.lines[0], records().books[1]);
    mutate(state);
    mutate(state);
    const hist = state.hist as Array<Record<string, unknown>>;
    expect(hist).toHaveLength(1);
    expect(state.stock).toBe(0);
    expect(hist[0]).toMatchObject({ chan: "Book Fair", qty: 2, price: 12, notes: "Card · Harbour Fair", date: "2026-11-11", num: sale.num, enteredBy: "Publisher", cur: "CAD" });
    expect(fairNameOf(hist[0].notes)).toBe("Harbour Fair");
    const day = registerSalesForDay([{ id: "tide", title: "Tidewrack", currency: "CAD", hist }], "2026-11-11");
    expect(day.sales[0]).toMatchObject({ num: sale.num, method: "Card", units: 2, totals: { CAD: 24 } });
  });

  it("holds a day the device refuses to store, and saves it once it can", () => {
    const full = { setItem: () => { throw new Error("quota"); } };
    expect(keepTillDay({ day: "2026-11-12", drawer: null, tips: { CAD: 300 } }, full)).toBe(false);
    expect(readTillDay("2026-11-12").tips).toEqual({ CAD: 300 });
    expect(retryTillDays()).toBe(true);
    expect(JSON.parse(localStorage.getItem("lm-admin-till-day")!).tips).toEqual({ CAD: 300 });
    localStorage.clear();
  });

  it("never lets an older held day overwrite a newer saved one", () => {
    const full = { setItem: () => { throw new Error("quota"); } };
    keepTillDay({ day: "2026-12-21", drawer: null, tips: { CAD: 100 } }, full);
    writeTillDay({ day: "2026-12-22", drawer: null, tips: { CAD: 500 } });
    expect(retryTillDays()).toBe(true);
    expect(readTillDay("2026-12-22").tips).toEqual({ CAD: 500 });
    localStorage.clear();
  });

  it("keeps the queue on the device and says what is waiting", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const sale = newTillSale(cartLines({ salt: 1 }, tillItems(records())), "Cash", "", 1);
    expect(writeQueue([sale], storage)).toBe(true);
    expect(readQueue(storage)).toEqual([sale]);
    writeQueue([], storage);
    expect(readQueue(storage)).toEqual([]);
    expect(uploadLine({ online: false, waiting: 2, kept: true }).text).toBe("Offline · 2 sales waiting to upload");
    expect(uploadLine({ online: true, waiting: 0, kept: true }).tone).toBe("ok");
    expect(uploadLine({ online: true, waiting: 1, kept: false }).tone).toBe("risk");
  });
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const save = vi.mocked(stockroomWriteApi.saveBookState);
const button = (root: HTMLElement, text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent === text)!;
/** Charge on the till, pick how they pay on the sheet, then Charge on the sheet. */
async function pay(host: HTMLElement, how: string, given?: string) {
  await act(async () => { host.querySelector<HTMLButtonElement>(".rp-till-pay button")!.click(); });
  await act(async () => { button(document.body, how).click(); });
  if (given !== undefined) {
    const input = document.querySelector<HTMLInputElement>(".rp-till-cash input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, given);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  await act(async () => { [...document.querySelectorAll<HTMLButtonElement>(".rp-dialog-foot button")].pop()!.click(); });
}

describe("the Till page", () => {
  // Each page is unmounted after its test, so no React work (timers, the sold line) runs once the page is gone.
  const roots: ReturnType<typeof createRoot>[] = [];
  beforeEach(() => { localStorage.clear(); save.mockReset(); document.body.innerHTML = ""; });
  afterEach(async () => { await act(async () => { roots.splice(0).forEach((r) => r.unmount()); }); });

  async function mount(clock: { t: number }) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    roots.push(root);
    await act(async () => { root.render(<Till records={records()} now={() => clock.t} />); });
    return host;
  }

  it("drops the names of who sells when they arrive after the page is closed", async () => {
    let answer!: (value: unknown) => void;
    const setting = vi.spyOn(stockroomApi, "setting").mockReturnValue(new Promise((resolve) => { answer = resolve; }) as never);
    await mount({ t: 0 });
    await act(async () => { roots.splice(0).forEach((r) => r.unmount()); });
    const kept = JSON.stringify({ ...localStorage });
    await act(async () => { answer(["Robin"]); });
    expect(JSON.stringify({ ...localStorage })).toBe(kept);
    setting.mockRestore();
  });

  it("rings up a sale, waits out the undo, then stores each line", async () => {
    const clock = { t: new Date(2026, 10, 11, 14).getTime() };
    save.mockImplementation(async (bookId, mutate) => ({ status: "saved", state: mutate({ stock: 38, hist: [] }), merged: false, conflicts: [], written: [] }) as never);
    const host = await mount(clock);
    await act(async () => { host.querySelector<HTMLButtonElement>("[aria-label^='Add Salt Almanac']")!.click(); });
    await act(async () => { host.querySelector<HTMLButtonElement>("[aria-label^='Add Salt Almanac']")!.click(); });
    expect(host.querySelector(".rp-till-total")!.textContent).toContain("CA$36.00");
    await pay(host, "Cash");
    expect(host.querySelector(".rp-till-sold")!.textContent).toContain("Sold · CA$36.00 · Cash");
    expect(readQueue()).toHaveLength(1);
    expect(save).not.toHaveBeenCalled();
    clock.t += 9000;
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toBe("salt");
    expect(readQueue()).toEqual([]);
    expect(host.querySelector(".rp-till-upload")!.textContent).toBe("All sales uploaded");
  });

  it("Undo takes the sale back before it is stored", async () => {
    const clock = { t: Date.now() };
    const host = await mount(clock);
    await act(async () => { host.querySelector<HTMLButtonElement>("[aria-label^='Add Tidewrack']")!.click(); });
    await pay(host, "Card reader");
    await act(async () => { button(host, "Undo").click(); });
    expect(readQueue()).toEqual([]);
    expect(host.querySelector(".rp-till-lines")!.textContent).toContain("Tidewrack × 1");
    expect(save).not.toHaveBeenCalled();
  });

  it("the payment sheet shows the change, and waits while the cash given is short", async () => {
    const clock = { t: Date.now() };
    const host = await mount(clock);
    await act(async () => { host.querySelector<HTMLButtonElement>("[aria-label^='Add Salt Almanac']")!.click(); });
    expect(host.querySelector(".rp-till-pay button")!.textContent).toBe("Charge CA$18.00");
    await pay(host, "Cash", "10");
    expect(readQueue()).toEqual([]);
    expect(document.querySelector(".rp-till-change")!.getAttribute("data-tone")).toBe("short");
    expect(document.querySelector(".rp-till-sheet-warn")!.textContent).toBe("CA$8.00 still to pay");
    await act(async () => { button(document.body, "CA$50").click(); });
    expect(document.querySelector(".rp-till-change")!.textContent).toBe("Change dueCA$32.00");
    await act(async () => { [...document.querySelectorAll<HTMLButtonElement>(".rp-dialog-foot button")].pop()!.click(); });
    expect(readQueue()).toHaveLength(1);
    expect(readQueue()[0].method).toBe("Cash");
    expect(document.querySelector(".rp-till-sheet")).toBeNull();
  });

  it("Other records an e-transfer or a free copy", async () => {
    const clock = { t: Date.now() };
    const host = await mount(clock);
    await act(async () => { host.querySelector<HTMLButtonElement>("[aria-label^='Add Tidewrack']")!.click(); });
    await act(async () => { host.querySelector<HTMLButtonElement>(".rp-till-pay button")!.click(); });
    await act(async () => { button(document.body, "Other").click(); });
    await act(async () => { button(document.body, "Free copy").click(); });
    await act(async () => { [...document.querySelectorAll<HTMLButtonElement>(".rp-dialog-foot button")].pop()!.click(); });
    expect(readQueue()[0].method).toBe("Comp/Gift");
  });

  it("keeps a sale on the device while offline, and shows a refusal", async () => {
    const clock = { t: Date.now() };
    save.mockResolvedValueOnce({ status: "failed", reason: "offline", message: "Offline." } as never);
    const host = await mount(clock);
    await act(async () => { host.querySelector<HTMLButtonElement>("[aria-label^='Add Tidewrack']")!.click(); });
    await pay(host, "Cash");
    clock.t += 9000;
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(readQueue()).toHaveLength(1);
    expect(host.querySelector(".rp-till-upload")!.textContent).toContain("1 sale waiting");
    save.mockResolvedValueOnce({ status: "refused", reason: "no-permission", message: "Only the owner can record sales." } as never);
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(host.querySelector(".rp-till-stuck")!.textContent).toContain("Only the owner can record sales.");
    expect(readQueue()[0].problem).toBe("Only the owner can record sales.");
  });
});

describe("tips, split payments and the cash drawer", () => {
  const roots: ReturnType<typeof createRoot>[] = [];
  beforeEach(() => { localStorage.clear(); save.mockReset(); document.body.innerHTML = ""; });
  afterEach(async () => { await act(async () => { roots.splice(0).forEach((r) => r.unmount()); }); });
  const clock = { t: new Date(2026, 10, 11, 14).getTime() };
  const type = async (input: HTMLInputElement, value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const click = async (el: HTMLElement) => act(async () => { el.click(); });
  const charge = () => [...document.querySelectorAll<HTMLButtonElement>(".rp-dialog-foot button")].pop()!;
  async function open(add = "Add Salt Almanac") {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    roots.push(root);
    await act(async () => { root.render(<Till records={records()} now={() => clock.t} />); });
    await click(host.querySelector<HTMLButtonElement>(`[aria-label^='${add}']`)!);
    await click(host.querySelector<HTMLButtonElement>(".rp-till-pay button")!);
    return host;
  }

  it("adds a tip to the charge and the change, keeps it off the line, and counts it for the day", async () => {
    await open();
    await click(button(document.body, "15%"));
    expect(charge().textContent).toBe("Charge CA$20.70");
    await type(document.querySelector<HTMLInputElement>(".rp-till-cash input")!, "30");
    expect(document.querySelector(".rp-till-change")!.textContent).toBe("Change dueCA$9.30");
    await click(charge());
    const [sale] = readQueue();
    expect(sale.tipCents).toBe(270);
    expect(sale.lines[0].price).toBe(18);
    expect(readTillDay(sale.day).tips).toEqual({ CAD: 270 });
    await click(button(document.body, "Undo"));
    expect(readTillDay(sale.day).tips.CAD).toBe(0);
  });

  it("waits until a split covers the total, and keeps only the cash that stays", async () => {
    await open();
    const day = "2026-11-11";
    writeTillDay({ day, drawer: openCashDrawer({ id: day, openingFloatCents: 5000, currency: "CAD", openedBy: "till", openedAt: "" }), tips: {} });
    await click(button(document.body, "Split"));
    const amounts = () => [...document.querySelectorAll<HTMLInputElement>(".rp-till-split input")];
    await type(amounts()[1], "10");
    await click(charge());
    expect(readQueue()).toEqual([]);
    expect(document.querySelector(".rp-till-sheet-warn")!.textContent).toBe("CA$8.00 still to pay");
    await type(amounts()[0], "10");
    await click(charge());
    const [sale] = readQueue();
    expect(sale.method).toBe("Split (Cash 8.00 + Card 10.00)");
    expect(cashKept(sale)).toBe(800);
    expect(readTillDay(day).drawer!.movements.map((m) => m.amountCents)).toEqual([800]);
  });

  it("forgets yesterday's float and tips", () => {
    writeTillDay({ day: "2026-11-10", drawer: null, tips: { CAD: 500 } });
    expect(readTillDay("2026-11-11")).toEqual({ day: "2026-11-11", drawer: null, tips: {} });
  });
});

describe("cash given on the payment sheet", () => {
  it("says the change due or what is still to pay, and nothing until a number is typed", () => {
    expect(cashChange(18, "")).toBeNull();
    expect(cashChange(18, "abc")).toBeNull();
    expect(cashChange(18, "20")).toEqual({ covered: true, amount: 2 });
    expect(cashChange(18, "18")).toEqual({ covered: true, amount: 0 });
    expect(cashChange(36.4, "20,10")).toEqual({ covered: false, amount: 16.3 });
  });
});
