import { expect, it } from "vitest";
import { deskCatalog } from "./deskCatalog";
import dialog from "./BookingCheckoutDialog.tsx?raw";

const titles = (books: any[]) => deskCatalog(books).map((p) => p.title);

it("never offers an archived product at the desk, so one that was taken down can't be sold there", () => {
  expect(titles([
    { id: "a", title: "Hair oil", price: 25, status: "published" },
    { id: "b", title: "Old comb", price: 9, status: "archived" },
    { id: "c", title: "Soap", price: 8 },
    { id: "d", title: "Free sample", price: 0, status: "published" },
  ])).toEqual(["Hair oil", "Soap"]);
});

it("offers every product, however many the shop has", () => {
  const books = Array.from({ length: 150 }, (_, i) => ({ id: `p${i}`, title: `Product ${i}`, price: 10, status: "published" }));
  expect(deskCatalog(books)).toHaveLength(150);
  expect(dialog).not.toMatch(/limit\(/);
});
