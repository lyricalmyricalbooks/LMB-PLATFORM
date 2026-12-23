import { describe, expect, it } from "vitest";
import { BookOpen, ShoppingBag, Tag } from "lucide-react";

import { productsIcon } from "./areas";
import { dialogMark } from "./dialogMark";

describe("the picture on a pop-up", () => {
  it("follows what the title is about", () => {
    expect(dialogMark("Who's coming · Tuesday, December 22")?.tone).toBe("lilac");
    expect(dialogMark("Waiting list · Thursday, December 24")?.tone).toBe("lilac");
    expect(dialogMark("New order to pay")?.tone).toBe("mint");
    expect(dialogMark("Import products from a spreadsheet")?.tone).toBe("sky");
    expect(dialogMark("Nightly backups")?.tone).toBe("sky");
    expect(dialogMark("Log several at once")?.tone).toBe("mint");
    expect(dialogMark("Add several products")?.tone).toBe("sky");
  });
  it("leaves a title that is someone's own words alone", () => {
    expect(dialogMark("Ada Moreau")).toBeNull();
  });
});

describe("the products picture", () => {
  it("is a book only where the page is called Books", () => {
    expect(productsIcon(BookOpen, "Books")).toBe(BookOpen);
    expect(productsIcon(BookOpen, "Products")).toBe(ShoppingBag);
    expect(productsIcon(Tag, "Products")).toBe(Tag);
  });
});
