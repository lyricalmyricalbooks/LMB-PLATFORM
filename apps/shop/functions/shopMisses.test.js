import { describe, expect, it, vi } from "vitest";
import { createShopMisses, cleanWords } from "./shopMisses";
import { fakeDb } from "./inventoryLink.fakes.mjs";

describe("telling Colophon the helper was wrong", () => {
  it("takes out every way to reach or name a customer, and keeps what the test needs", () => {
    const people = ["Maria O'Neil", "Li Wei"];
    expect(cleanWords("Tell maria o'neil (maria@example.com, 416-555-0134) her 2 vases go to 12 Elm Street, M6G 3H1", people))
      .toBe("Tell [name] ([email], [phone]) her 2 vases go to [address], [post code]");
    expect(cleanWords("Maria's order 100482213, card 4242 4242 4242 4242, +44 20 7946 0958, see https://example.com/x?y=1", people))
      .toBe("[name]'s order [number], card [number], [phone], see [link]");
    expect(cleanWords("Put the marianne vase on sale, 20% off, $18.50, from 2026-12-26 to 2027-01-05, keep 10", people))
      .toBe("Put the marianne vase on sale, 20% off, $18.50, from 2026-12-26 to 2027-01-05, keep 10");
  });

  it("finds the names in the shop's own records and sends only the cleaned words", async () => {
    const send = vi.fn(async () => ({ ok: true }));
    const db = fakeDb({ "orders/1": { createdAt: "1", customer: { name: "Priya Shah" } }, "contactMessages/1": { createdAt: "2", name: "Tomas" }, "bookings/1": { createdAt: "3", customer: { name: "Ines Roy" } } });
    expect(await createShopMisses({ db, send }).report({ asked: "Is Priya's order out?", said: "Ines has none", want: "Look for Tomas" })).toEqual({ sent: true });
    expect(send).toHaveBeenCalledWith({ asked: "Is [name]'s order out?", said: "[name] has none", want: "Look for [name]" });
  });

  it("sends nothing when the names can't be read, or there was no question", async () => {
    const send = vi.fn();
    const broken = { collection: () => ({ orderBy() { return this; }, limit: () => ({ get: async () => { throw new Error("down"); } }) }) };
    await expect(createShopMisses({ db: broken, send }).report({ asked: "x" })).rejects.toThrow("down");
    await expect(createShopMisses({ db: fakeDb({}), send }).report({ asked: " " })).rejects.toThrow(/Ask the helper/);
    expect(send).not.toHaveBeenCalled();
  });
});
