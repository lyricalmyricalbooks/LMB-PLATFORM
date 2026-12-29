import { describe, expect, it } from "vitest";
import { jobFits, jobLabel, orderByNumber, searchJobs } from "./searchActions";

describe("search that does things", () => {
  it("reads adding a product and making a discount", () => {
    expect(searchJobs("add product")).toEqual([{ kind: "newProduct" }]);
    expect(searchJobs("New book")).toEqual([{ kind: "newProduct" }]);
    expect(searchJobs("make a discount")).toEqual([{ kind: "newDiscount" }]);
    expect(searchJobs("create code")).toEqual([{ kind: "newDiscount" }]);
  });
  it("reads an order job with or without #", () => {
    expect(searchJobs("refund 1042")).toEqual([{ kind: "order", verb: "refund", number: "1042" }]);
    expect(searchJobs("ship #WEB-1041")).toEqual([{ kind: "order", verb: "ship", number: "web-1041" }]);
    expect(searchJobs("order 7")).toEqual([{ kind: "order", verb: "open", number: "7" }]);
  });
  it("reads turning on a way to sell", () => {
    expect(searchJobs("turn on events")).toEqual([{ kind: "waysToSell", way: "Events" }]);
    expect(jobLabel(searchJobs("turn on gizmos")[0])).toBe("Choose your ways to sell");
  });
  it("leaves an ordinary name search alone", () => {
    expect(searchJobs("moth press")).toEqual([]);
    expect(searchJobs("ad")).toEqual([]);
  });
  it("reads making an order, an invoice and logging a cost", () => {
    expect(searchJobs("create an order")).toEqual([{ kind: "newOrder" }]);
    expect(searchJobs("new invoice")).toEqual([{ kind: "newInvoice" }]);
    for (const said of ["log a cost", "add cost", "add receipt", "log expense"]) expect(searchJobs(said)).toEqual([{ kind: "logExpense" }]);
    expect(jobLabel({ kind: "logExpense" })).toBe("Log a cost");
  });
  it("offers only jobs the shop has the page for", () => {
    const fits = (said: string, stockroom: boolean, orderForm: boolean) => searchJobs(said).filter((j) => jobFits(j, { stockroom, orderForm })).length;
    for (const said of ["new invoice", "log a cost", "fair mode", "record a sale"]) { expect(fits(said, false, true)).toBe(0); expect(fits(said, true, false)).toBe(1); }
    expect(fits("create an order", true, false)).toBe(0);
    expect(fits("create an order", false, true)).toBe(1);
    expect(fits("add product", false, false)).toBe(1);
  });
  it("finds the order a number means", () => {
    const orders = [{ id: "a1", orderId: "#1042" }, { id: "b2", orderId: "WEB-1041" }];
    expect(orderByNumber(orders, "1042")?.id).toBe("a1");
    expect(orderByNumber(orders, "web-1041")?.id).toBe("b2");
    expect(orderByNumber(orders, "9")).toBeUndefined();
  });
  it("recognises collection, stockroom, and help jobs", () => {
    expect(searchJobs("new collection")).toEqual([{ kind: "newCollection" }]);
    expect(searchJobs("fair mode")).toEqual([{ kind: "fairMode" }]);
    expect(searchJobs("record a sale")).toEqual([{ kind: "recordSale" }]);
    expect(searchJobs("log expense")).toEqual([{ kind: "logExpense" }]);
    expect(searchJobs("count stock")).toEqual([{ kind: "countStock" }]);
    expect(searchJobs("how do i refund")).toEqual([{ kind: "openHelp", query: "how do i refund" }]);
    expect(jobLabel({ kind: "fairMode" })).toBe("Open Fair mode (Till)");
  });
});
