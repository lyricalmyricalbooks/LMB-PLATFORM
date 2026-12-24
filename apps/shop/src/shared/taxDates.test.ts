import { describe, expect, it } from "vitest";
import { incomeTaxSetupOf, nextIncomePayment, nextOpenDay, taxDates, taxHolidays } from "./taxDates";

const NOW = Date.parse("2026-12-24T17:00:00Z");
const tc = (incomeTax: Record<string, unknown>, more: Record<string, unknown> = {}) => ({ incomeTax: { since: "2026-12-01", ...incomeTax }, ...more });
const days = (list: ReturnType<typeof taxDates>) => list.map((d) => `${d.due} ${d.title}`);

describe("tax dates", () => {
  it("moves a weekend or public holiday to the next working day", () => {
    expect(nextOpenDay("2027-01-31", "CA")).toBe("2027-02-01");
    expect(nextOpenDay("2027-02-28", "CA")).toBe("2027-03-01");
    // March 31 2029 is the Saturday between Good Friday and Easter Monday.
    expect(nextOpenDay("2029-03-31", "CA")).toBe("2029-04-03");
    expect(nextOpenDay("2026-09-30", "CA")).toBe("2026-10-01");
    expect(nextOpenDay("2027-04-15", "US")).toBe("2027-04-15");
    // Emancipation Day kept on Friday April 15 in 2022.
    expect(nextOpenDay("2022-04-15", "US")).toBe("2022-04-18");
  });
  it("keeps the US holidays Publication 509 lists for 2027", () => {
    expect([...taxHolidays("US", 2027)].sort()).toEqual(["2027-01-01", "2027-01-18", "2027-02-15", "2027-04-16", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-10-11", "2027-11-11", "2027-11-25", "2027-12-24", "2027-12-31"]);
  });
  it("gives a Canadian who works for themselves the payment, the return, and the parts when they pay ahead", () => {
    expect(days(taxDates({ country: "CA", taxCenter: tc({ runs: "me" }), now: NOW }))).toEqual(["2027-04-30 Pay your 2026 income tax", "2027-06-15 Send your 2026 income tax return"]);
    const ahead = taxDates({ country: "CA", taxCenter: tc({ runs: "me", ahead: true }), now: NOW });
    expect(nextIncomePayment(ahead)?.due).toBe("2027-03-15");
    expect(ahead.filter((d) => d.kind === "ahead" && !d.late).map((d) => d.due)).toEqual(["2027-03-15", "2027-06-15", "2027-09-15", "2027-12-15"]);
  });
  it("knows the US dates for a person, a partnership and a company", () => {
    expect(days(taxDates({ country: "US", taxCenter: tc({ runs: "me", ahead: true }), now: NOW })).slice(0, 3)).toEqual([
      "2027-01-15 Pay 2026 income tax ahead, part 4 of 4", "2027-04-15 Pay your 2026 income tax and send the return", "2027-04-15 Pay 2027 income tax ahead, part 1 of 4"]);
    expect(days(taxDates({ country: "US", taxCenter: tc({ runs: "partnership" }), now: NOW }))[0]).toBe("2027-03-15 Send the partnership's 2026 return");
    expect(taxDates({ country: "US", taxCenter: tc({ runs: "company" }), now: NOW }).map((d) => d.due)).toEqual(["2027-03-15", "2027-04-15"]);
  });
  it("follows a company's own year end", () => {
    const list = taxDates({ country: "CA", taxCenter: tc({ runs: "company", yearEnd: 9 }), now: NOW });
    expect(days(list)).toEqual(["2027-03-31 Send your company's 2026 year-end return", "2027-11-30 Pay your company's 2027 year-end income tax"]);
  });
  it("has no income tax dates until the owner says what they run", () => {
    expect(taxDates({ country: "CA", taxCenter: null, now: NOW })).toEqual([]);
    expect(taxDates({ country: "CA", taxCenter: tc({ runs: "other" }), now: NOW })).toEqual([]);
    expect(incomeTaxSetupOf({ incomeTax: { runs: "sultan", yearEnd: 40 } })).toMatchObject({ runs: "", yearEnd: 12 });
  });
  it("calls a date late only if it was on the list, and drops what is ticked", () => {
    const may = Date.parse("2027-05-03T17:00:00Z");
    expect(taxDates({ country: "CA", taxCenter: tc({ runs: "me" }), now: may })[0]).toMatchObject({ due: "2027-04-30", late: true, daysLeft: -3 });
    expect(taxDates({ country: "CA", taxCenter: tc({ runs: "me", since: "2027-05-01" }), now: may })[0].due).toBe("2027-06-15");
    expect(taxDates({ country: "CA", taxCenter: tc({ runs: "me", done: { "income:2026:pay": "2027-04-01" } }), now: may })[0].due).toBe("2027-06-15");
  });
  it("adds sales tax returns not filed yet, and slips when makers were paid", () => {
    const salesTax = { country: "CA", registered: true, frequency: "quarterly", doneAt: "2026-07-05T00:00:00Z" } as any;
    const list = taxDates({ country: "CA", taxCenter: { salesTaxReturns: { "ca-cra:2026-07-01~2026-09-30": { filedAt: "2026-10-20" } } }, salesTax, slips: true, now: NOW });
    expect(days(list)).toEqual(["2027-02-01 Send Oct to Dec 2026 GST/HST", "2027-03-01 Year-end slips for the people you paid in 2026"]);
    expect(list[0]).toMatchObject({ named: "2027-01-31", returnKey: "ca-cra:2026-10-01~2026-12-31" });
    expect(taxDates({ country: "CA", taxCenter: null, salesTax, now: NOW })[0]).toMatchObject({ late: true, due: "2026-11-02" });
  });
});
