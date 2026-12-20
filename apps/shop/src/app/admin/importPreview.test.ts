import { describe, expect, it } from "vitest";
import { planImport } from "./catalogImport";
import { noteWords, reviewRows } from "./importPreview";
import { goodsWords } from "./sells";

describe("noteWords", () => {
  it("puts a note in the shop's words and leaves what the file said alone", () => {
    expect(noteWords("Type how many you have in the book editor.", goodsWords)).toBe("Type how many you have in the product editor.");
    expect(noteWords("The title “The Book of Hours” matches 2 books (Book one, Book two).", goodsWords))
      .toBe("The title “The Book of Hours” matches 2 products (Book one, Book two).");
    expect(noteWords("A new book needs a Title.", (t) => t)).toBe("A new book needs a Title.");
  });
});

describe("catalogue review", () => {
  it("flags a second identifier even when the primary barcode differs", () => {
    const { rows } = planImport("Title,Barcode,SKU,Price\nTea,111,A1,12\nCoffee,222,a1,15", []);
    expect(rows[0].action).toBe("create");
    expect(reviewRows(rows, "conflicts", "")).toEqual([rows[1]]);
    expect(rows[1]).toMatchObject({ action: "error", patch: {} });
    expect(rows[1].errors.join(" ")).toContain("Line 2");
  });

  it("prevents a matched product taking another product’s SKU", () => {
    const { rows } = planImport("ID,Title,SKU\na,New title,Y", [
      { id: "a", title: "First", sku: "X" }, { id: "b", title: "Second", sku: "Y" },
    ]);
    expect(rows[0]).toMatchObject({ action: "error", identityConflict: true, patch: {} });
  });

  it("finds titles and line numbers beyond the first page without changing the import", () => {
    const titles = Array.from({ length: 180 }, (_, i) => "Item " + i);
    const { rows } = planImport(["Title", ...titles, "Érable"].join("\n"), []);
    expect(reviewRows(rows, "create", "erable").map(r => r.line)).toEqual([182]);
    expect(reviewRows(rows, "all", "182")[0].title).toBe("Érable");
    expect(reviewRows(rows, "warnings", "Érable")).toHaveLength(1);
    expect(reviewRows(rows, "error", "")).toEqual([]);
    expect(rows[0].title).toBe("Item 0");
    expect(rows).toHaveLength(181);
  });
});
