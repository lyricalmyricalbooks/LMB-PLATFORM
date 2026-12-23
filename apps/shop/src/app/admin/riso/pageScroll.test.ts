import { describe, expect, it } from "vitest";
import { startAt } from "./pageScroll";

describe("startAt", () => {
  it("opens another page at its top, however far down the last one was", () => {
    expect(startAt({ page: "orders" }, { page: "customers" }, 500)).toBe(0);
    expect(startAt({ page: "orders", inner: "order|1" }, { page: "customers" }, 500)).toBe(0);
  });
  it("opens an order or a product at its top", () => {
    expect(startAt({ page: "orders" }, { page: "orders", inner: "order|1" }, 500)).toBe(0);
    expect(startAt({ page: "orders", inner: "order|1" }, { page: "orders", inner: "order|2" }, 500)).toBe(0);
  });
  it("goes back to the same place in the list when it closes", () => {
    expect(startAt({ page: "orders", inner: "order|1" }, { page: "orders" }, 500)).toBe(500);
  });
});
