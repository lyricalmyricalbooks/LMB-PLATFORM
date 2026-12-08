import { describe, expect, it } from "vitest";
import { openerTodoWords } from "./finalCheckStage";

describe("openerTodoWords (calmer opener)", () => {
  it("names the common things left in plain words", () => {
    expect(openerTodoWords({ id: "payments", label: "No payment method is enabled" }).title).toBe("Turn on card payments");
    expect(openerTodoWords({ id: "shipping", label: "No shipping profile exists" }).title).toBe("Set your delivery prices");
    expect(openerTodoWords({ id: "policies", label: "Missing store policies: Shipping" }).why).toContain("returns");
    expect(openerTodoWords({ id: "policies", label: "x" }, true).why).not.toContain("returns");
  });
  it("uses the shop's own nouns for products", () => {
    expect(openerTodoWords({ id: "books", label: "No published books" }, false, (s) => s.replace("book", "product")).title).toBe("Add your first product");
  });
  it("keeps a check's own words when it has no plain ones", () => {
    expect(openerTodoWords({ id: "new-check", label: "Something new", detail: "Why" })).toEqual({ title: "Something new", why: "Why" });
  });
  it("never shows technical words", () => {
    for (const id of ["payments", "card-account", "shipping", "policies", "books", "services", "booking-hours", "booking-page", "mailing-address", "email", "colophon-terms"]) {
      const { title, why } = openerTodoWords({ id, label: "" });
      expect(`${title} ${why}`).not.toMatch(/profile|enabled|configuration|key|method/i);
    }
  });
});
