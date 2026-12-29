import { describe, expect, it } from "vitest";
import { matchCustomers, matchOrders, matchSite } from "./globalSearch";

const orders = [
  { id: "a1", orderId: "LM-1042", customer: { email: "Ann@x.com", name: "Ann Lee" } },
  { id: "a2", orderId: "LM-2000", customer: { email: "ann@x.com", name: "Ann Lee" } },
  { id: "t", orderId: "LM-1043", isTest: true, customer: { email: "t@x.com" } },
];

describe("global search", () => {
  it("finds orders by number with or without #, email or name, never test orders", () => {
    expect(matchOrders(orders, "#LM-1042").map((o) => o.id)).toEqual(["a1"]);
    expect(matchOrders(orders, "lm-104").map((o) => o.id)).toEqual(["a1"]);
    expect(matchOrders(orders, "ann@x").map((o) => o.id)).toEqual(["a1", "a2"]);
    expect(matchOrders(orders, "")).toEqual([]);
  });
  it("lists each customer once", () => {
    expect(matchCustomers(orders, "lee")).toEqual([{ email: "ann@x.com", name: "Ann Lee" }]);
    expect(matchCustomers(orders, "an")).toEqual([]);
  });
  it("finds the website's pages, posts and collections by name, the closest kept and each kind together", () => {
    const pages = [
      { id: "1", title: "About", slug: "about", status: "published" },
      { id: "2", title: "All about binding", slug: "binding", kind: "post", status: "published" },
      { id: "3", title: "Whereabouts", slug: "where", status: "draft" },
      { id: "4", title: "About nothing" },
    ];
    const found = matchSite(pages, [{ id: "c", name: "About the sea", hidden: true }], "About");
    expect(found.map((f) => [f.kind, f.label, f.hidden])).toEqual([["Page", "About", false], ["Page", "Whereabouts", true], ["Blog post", "All about binding", false], ["Collection", "About the sea", true]]);
    expect(matchSite(pages, [], "about", 1).map((f) => f.id)).toEqual(["1"]);
    expect(matchSite(pages, [], "a")).toEqual([]);
  });
});
