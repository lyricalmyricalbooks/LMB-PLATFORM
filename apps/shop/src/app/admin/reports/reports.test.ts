import { describe, expect, it } from "vitest";
import { answerReport, readReports, reportCsv, type Question } from "./reportModel";
import { dayTakings, effectWords, noteEffect, pinsFor, readNotes, type DayNote } from "./dayNotes";

const NOW = Date.parse("2026-12-24T17:00:00Z");
const order = (day: string, email: string, items: any[], more: any = {}): any => {
  const goods = items.reduce((s, i) => s + i.price * i.quantity, 0);
  return { id: `${day}-${email}`, paymentStatus: "paid", createdAt: `${day}T17:00:00Z`, customer: { name: email.split("@")[0], email, address: { country: "CA" } }, items, subtotal: goods, total: goods - (more.discount || 0) + (more.shipping || 0), ...more };
};
const tea = (quantity: number) => ({ id: "tea", title: "Tea", price: 10, quantity }), jam = (quantity: number) => ({ id: "jam", title: "Jam", price: 5, quantity });
const ORDERS = [
  order("2026-05-01", "ada@example.com", [tea(1)]),
  order("2026-12-10", "ada@example.com", [tea(2), jam(2)], { discount: 6, appliedDiscount: { code: "winter" }, shipping: 9 }),
  order("2026-12-11", "ben@example.com", [jam(4)], { customer: { name: "Ben", email: "ben@example.com", address: { country: "United States" } } }),
  order("2026-12-12", "cleo@example.com", [tea(1)], { paymentStatus: "unpaid" }),
  order("2026-12-12", "dee@example.com", [tea(9)], { isTest: true }),
];
const ask = (q: Partial<Question>) => answerReport({ measure: "sales", by: "product", period: "30d", who: "everyone", ...q }, ORDERS, [{ id: "tea", categories: ["DRINKS", "Gifts"] }, { id: "jam", categories: [] }] as any, NOW);
const rows = (a: ReturnType<typeof ask>) => a.rows.map((r) => [r.label, r.value]);

describe("your reports", () => {
  it("splits what was kept between the products, and every split has the same total", () => {
    // Ada paid 24 of 30 for goods: tea 16, jam 8. Ben paid 20 for jam. Delivery, tests and unpaid orders stay out.
    expect(rows(ask({}))).toEqual([["Jam", 28], ["Tea", 16]]);
    for (const by of ["product", "category", "country", "source", "customer", "day", "week", "month"] as const) expect(ask({ by }).total).toBe(44);
    expect(ask({}).rows[0].width).toBe(100);
  });
  it("takes a part refund off in proportion, delivery and all", () => {
    // Ada paid 33 (24 of goods, 9 delivery) and got a third back, so two thirds of the goods money stays.
    const a = answerReport({ measure: "sales", by: "product", period: "30d", who: "everyone" }, [{ ...ORDERS[1], refundedAmountMinor: 1100 }], [], NOW);
    expect(a.total).toBe(16);
    expect(a.rows.map((r) => r.value)).toEqual([10.67, 5.33]);
  });
  it("knows new customers from the ones who came back", () => {
    expect(rows(ask({ by: "customer", who: "new" }))).toEqual([["Ben", 20]]);
    expect(rows(ask({ by: "customer", who: "back" }))).toEqual([["ada", 24]]);
  });
  it("counts orders once and averages over them", () => {
    expect(rows(ask({ measure: "orders" }))).toEqual([["Jam", 2], ["Tea", 1]]);
    expect(ask({ measure: "orders" }).total).toBe(2);
    expect(ask({ measure: "average" }).total).toBe(22);
    expect(ask({ measure: "items" }).total).toBe(8);
  });
  it("reads countries, categories and discounts in words", () => {
    expect(rows(ask({ by: "country", measure: "orders" }))).toEqual([["Canada", 1], ["United States", 1]]);
    expect(rows(ask({ by: "category" })).map(([l]) => l)).toEqual(["No category", "Drinks", "Gifts"]);
    expect(rows(ask({ by: "discount" }))).toEqual([["WINTER", 24]]);
    expect(ask({ by: "discount" }).orders).toBe(1);
  });
  it("shows every month, quiet ones too, newest first", () => {
    const a = ask({ by: "month", period: "ytd" });
    expect(a.rows).toHaveLength(12);
    expect(a.rows[0]).toMatchObject({ label: "December 2026", value: 44 });
    expect(a.rows[1].value).toBe(0);
  });
  it("has no rows when nothing was sold", () => expect(ask({ by: "month", period: "lastMonth" }).rows).toEqual([]));
  it("downloads safely", () => {
    const q: Question = { measure: "sales", by: "product", period: "30d", who: "everyone" };
    expect(reportCsv(q, { rows: [{ key: "a", label: "=SUM(A1)", value: 3, width: 1 }], total: 3, orders: 1 }, "CAD")).toBe('"Sales by product, the last 30 days, everyone"\n"Product","Sales (CAD)"\n"\'=SUM(A1)",3\n"Total",3');
  });
  it("leaves out anything it can't read", () => {
    expect(readReports("nope")).toEqual([]);
    expect(readReports(JSON.stringify([{ id: "a", name: "Old", measure: "gone", by: "day", period: "30d", who: "new" }, { id: "b", name: "Good", measure: "sales", by: "day", period: "30d", who: "new", junk: 1 }]))).toEqual([{ id: "b", name: "Good", measure: "sales", by: "day", period: "30d", who: "new" }]);
  });
});

describe("notes on days", () => {
  const takings = dayTakings(ORDERS);
  const note = (more: Partial<DayNote>): DayNote => ({ id: "n", kind: "newsletter", title: "Newsletter", day: "2026-12-10", ...more });
  const money = (n: number) => `$${n}`;
  it("compares the first three days with the three before", () => {
    const e = noteEffect(note({}), takings, "2026-12-24");
    expect(e).toEqual({ days: 3, took: 53, before: 0 });
    expect(effectWords(note({}), e!, money)).toBe("in the first 3 days. The 3 days before took $0.");
  });
  it("compares only the days so far, one day for a closed day, and nothing for a day to come", () => {
    expect(noteEffect(note({ day: "2026-12-11" }), takings, "2026-12-12")).toEqual({ days: 2, took: 20, before: 33 });
    expect(noteEffect(note({ kind: "closed", day: "2026-12-11" }), takings, "2026-12-24")).toEqual({ days: 1, took: 20, before: 33 });
    expect(noteEffect(note({ until: "2026-12-30", day: "2026-12-20" }), takings, "2026-12-24")?.days).toBe(5);
    expect(noteEffect(note({ day: "2026-12-30" }), takings, "2026-12-24")).toBeNull();
  });
  it("names a pin only where there is room", () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
    const pins = pinsFor([note({ id: "a", day: "2026-12-10" }), note({ id: "b", day: "2026-12-10" }), note({ id: "c", day: "2026-12-12" }), note({ id: "d", day: "2026-12-20" }), note({ id: "e", day: "2025-01-01" })], days);
    expect(pins.map((p) => [p.note.id, p.up, p.named])).toEqual([["a", 0, true], ["b", 1, false], ["c", 0, false], ["d", 0, true]]);
  });
  it("reads notes back, without a last day before the first", () => expect(readNotes(JSON.stringify([note({ until: "2026-12-01" }), { id: 1 }]))).toEqual([note({})]));
});
