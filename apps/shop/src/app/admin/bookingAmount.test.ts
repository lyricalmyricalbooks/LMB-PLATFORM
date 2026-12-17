import { expect, it } from "vitest";
import { bookingAmountMinor, serviceAmountMinor } from "./bookingAmount";

it("keeps French and English booking amounts identical down to the cent", () => {
  for (const input of ["12,50", "12,5", "12.50", " 12.5 "]) expect(bookingAmountMinor(input)).toBe(1250);
  expect(bookingAmountMinor(",05")).toBe(5);
  expect(bookingAmountMinor("1")).toBe(100);
  expect(bookingAmountMinor("0")).toBe(0);
});

it("rejects signs, ambiguous grouping and excess precision without rewriting the input", () => {
  for (const input of ["", "-12", "1,000", "1.005", "4,3.2", "1e2", "1 2", "$12", "9007199254740992"]) {
    expect(bookingAmountMinor(input)).toBeNull();
  }
});

it("keeps optional service prices blank but never saves malformed prices as free", () => {
  expect(serviceAmountMinor("", "Price")).toBe(0);
  expect(serviceAmountMinor("12,50", "Price")).toBe(1250);
  for (const amount of ["-2", "1.005", "12.3.5", "1e2"]) {
    expect(() => serviceAmountMinor(amount, "Deposit")).toThrow("Deposit");
  }
});
