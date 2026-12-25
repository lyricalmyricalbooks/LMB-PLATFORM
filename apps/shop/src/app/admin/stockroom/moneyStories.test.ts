import { describe, expect, it } from "vitest";

import { productSales } from "../salesTrend";
import { canRemindNow } from "./InvoiceDialogs";
import { invoiceEmail, markEmailedChange, type InvoiceRow } from "./invoiceMake";
import { daysSinceSent, madeInvoices, payHistory, quoteFollowUp, stockistIdeas, stockistMonths, stockistNext } from "./moneyStories";
import { skipRepeatChange } from "./recurringInvoices";
import { lastsUntil } from "./stockBoard";
import type { Stockist } from "./stockists";

const inv = (id: string, more: Partial<InvoiceRow> = {}): InvoiceRow => ({
  id, num: id.toUpperCase(), ownerBookId: "a", billedTo: "Fern Shop", person: true, date: "2026-11-01", dueDate: "2026-12-01",
  total: 50, code: "CAD", status: "sent", overdue: false, inv: {}, paidAt: null, ...more,
});
const noon = (d: string) => new Date(`${d}T12:00:00`).getTime();

describe("how a customer pays", () => {
  it("counts their other invoices only, and takes the middle time to pay", () => {
    const rows = [inv("a"), inv("b", { status: "paid", paidAt: noon("2026-11-04") }), inv("c", { status: "paid", paidAt: noon("2026-11-11") }), inv("d", { status: "paid", paidAt: noon("2026-12-31"), billedTo: "fern shop " }),
      inv("e", { total: 20 }), inv("f", { status: "cancelled" }), inv("g", { billedTo: "Someone else" }), inv("h", { person: false })];
    const h = payHistory(rows[0], rows);
    expect(h.others.map((r) => r.id)).toEqual(["b", "c", "d", "e"]);
    expect([h.usualDays, h.paidCount, h.paid, h.owed]).toEqual([10, 3, [{ code: "CAD", amount: 150 }], [{ code: "CAD", amount: 20 }]]);
  });
  it("says nothing about days until a paid invoice says when", () => {
    expect(payHistory(inv("a"), [inv("b", { status: "paid" })]).usualDays).toBeNull();
    expect(payHistory(inv("a", { billedTo: "—" }), [inv("b", { billedTo: "—" })]).others).toEqual([]);
  });
});

describe("the late invoices one press reminds", () => {
  const now = noon("2026-12-20");
  const late = (id: string, more: Record<string, unknown> = {}) => inv(id, { overdue: true, inv: { id, status: "sent", storeEmail: "a@example.com", ...more } });
  it("leaves out a missing address, a promise still running and a reminder from today", () => {
    const rows = [late("a"), late("b", { storeEmail: "" }), late("c", { reminders: [{ at: now - 3_600_000, to: "a@example.com", status: "sent" }] }), inv("d")];
    expect(canRemindNow(rows, "2026-12-20", now).map((r) => r.id)).toEqual(["a"]);
  });
});

describe("emailing an invoice", () => {
  it("lists what it is for, and counts a draft as owed only once it has gone", () => {
    const mail = invoiceEmail({ num: "INV-1", storeName: "Fern", storeEmail: "a@example.com", date: "2026-12-01", items: [{ description: "Mugs", qty: 2, unitPrice: 10, discountPct: 50 }], total: 10 }, {} as never, "CAD");
    expect(mail.body).toMatch(/Mugs × 2: .*10\.00/);
    const state = markEmailedChange("i", 5, "a@example.com")({ invoices: [{ id: "i", status: "draft" }] });
    expect(state.invoices[0]).toMatchObject({ status: "sent", emails: [{ at: 5, to: "a@example.com" }] });
    expect(markEmailedChange("i", 5, "a@example.com")({ invoices: [{ id: "i", status: "paid" }] }).invoices[0].status).toBe("paid");
  });
});

const shop = (more: Partial<Stockist> = {}) => ({ name: "Corner", contact: "", titles: [], sent: 0, sold: 0, onShelf: 0, owed: [], invoices: [], overdue: [], ledger: [], ...more }) as unknown as Stockist;
const sale = (date: string, qty: number, more = {}) => ({ type: "Sale", date, qty, status: "pending", voided: false, invoiceNum: "", ...more }) as never;

describe("the next thing to do with a stockist", () => {
  const today = "2026-12-20";
  it("puts money first: late, then not billed yet", () => {
    const late = { id: "i", num: "INV-9", payable: true, daysLate: 1, total: 5, code: "CAD" } as never;
    expect(stockistNext(shop({ overdue: [late], owed: [{ code: "CAD", amount: 9 }], ledger: [sale("2026-12-01", 3)] }), today)).toMatchObject({ kind: "late", title: "INV-9 is 1 day late" });
    expect(stockistNext(shop({ owed: [{ code: "CAD", amount: 9 }], ledger: [sale("2026-12-01", 3)] }), today)).toMatchObject({ kind: "bill" });
  });
  it("then a nearly empty shelf, then a long quiet", () => {
    expect(stockistNext(shop({ titles: [{ bookId: "a", bookTitle: "Mug", sent: 10, sold: 9, onShelf: 1 } as never] }), today)).toMatchObject({ kind: "send", bookId: "a" });
    const quiet = { onShelf: 4, ledger: [{ type: "Shipment", date: "2026-09-01", qty: 4, voided: false } as never] };
    expect(stockistNext(shop(quiet), today)).toMatchObject({ kind: "ask" });
    expect(stockistNext(shop(quiet), "2026-09-20")).toBeNull();
  });
  it("adds up months across a new year and leaves voided sales out", () => {
    const m = stockistMonths(shop({ ledger: [sale("2026-12-03", 2), sale("2027-01-04", 3), sale("2027-01-05", 9, { voided: true })] }), "2027-01-20", 3);
    expect(m).toEqual([{ month: "2026-11", qty: 0 }, { month: "2026-12", qty: 2 }, { month: "2027-01", qty: 3 }]);
  });
  it("asks what sold only when something is on their shelf", () => {
    expect(stockistIdeas(shop(), "Fern & Kiln").map((i) => i.label)).not.toContain("Ask what sold");
  });
});

describe("quotes, schedules and stock", () => {
  it("counts from the last email, and only names a last day still ahead", () => {
    const r = { num: "Q-1", total: 5, code: "CAD", billedTo: "Fern", date: "2026-12-01", validUntil: "2026-12-10", quote: { sentAt: noon("2026-12-01"), emails: [{ at: noon("2026-12-08") }] } } as never;
    expect(daysSinceSent(r, noon("2026-12-12"))).toBe(4);
    expect(quoteFollowUp(r, "Kiln", "2026-12-09").body).toContain("good until");
    expect(quoteFollowUp(r, "Kiln", "2026-12-12").body).not.toContain("good until");
  });
  it("skips one day once, keeps the 31st, and ends past the last day", () => {
    const state = { recurringInvoices: [{ id: "r", status: "active", every: "month", nextDate: "2027-01-31", anchorDay: 31, endDate: "2027-03-01" }] };
    skipRepeatChange("r", "2027-01-31", 1)(state);
    skipRepeatChange("r", "2027-01-31", 2)(state); // a second press, or another device
    expect(state.recurringInvoices[0]).toMatchObject({ nextDate: "2027-02-28", status: "active" });
    skipRepeatChange("r", "2027-02-28", 3)(state);
    expect(state.recurringInvoices[0]).toMatchObject({ nextDate: "2027-03-31", status: "ended" });
  });
  it("matches a schedule's invoices, newest first, and admits one that was deleted", () => {
    const made = madeInvoices({ pattern: { made: [{ date: "2026-10-01", num: "A", invoiceId: "a" }, { date: "2026-11-01", num: "B", invoiceId: "gone" }] } } as never, [inv("a")]);
    expect(made.map((m) => [m.num, m.invoice?.id])).toEqual([["B", undefined], ["A", "a"]]);
  });
  it("names the day the shelf empties, and none when nothing sells", () => {
    expect(lastsUntil(3, 0, "2026-12-20")).toBe("");
    expect(lastsUntil(300, 1, "2026-12-20")).toBe("");
    expect(lastsUntil(3, 6, "2026-12-20") > "2026-12-20").toBe(true);
  });
  it("adds one product's sales from mixed orders without claiming the whole order's money", () => {
    const line = (title: string, qty: number) => ({ id: title, title, qty });
    const p = productSales([{ date: "2026-12-01", channel: "Website", amount: 90, cur: "CAD", who: "Ada", lines: [line("Mug", 2), line("Tea", 1)] }, { date: "2026-12-02", channel: "In person", amount: 20, cur: "CAD", lines: [line("mug", 1)] }], "Mug");
    expect([p.qty, p.sales, p.rows.map((r) => r.amount), p.places[0].channel]).toEqual([3, 2, [20, null], "Website"]);
  });
});
