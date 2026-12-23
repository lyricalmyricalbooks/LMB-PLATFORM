// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileKind, guessColumns, isOwnSheet, setColumn, sheetAsImport, sheetColumns, type MoveFile, isStatement } from "./sortFiles";
import { mergeMoves, planMoveProducts } from "./moveProducts";
import { readStockFile } from "./stockFile";
import { madeId, productSlug } from "./moveIds";
import { readProductExport } from "../shopMove";
import { OLD_SHOPS, oldShopOf } from "./oldShops";

const DIR = join(process.cwd(), "testdata/moves");
const file = (name: string): MoveFile => { const text = readFileSync(join(DIR, name), "utf8"); return { id: name, name, text, kind: fileKind(text) }; };

describe("telling dropped files apart", () => {
  it("every real export is what its old shop says it is", () => {
    for (const name of readdirSync(DIR)) {
      const want = /orders/.test(name) ? "orders" : /customers/.test(name) ? "customers" : "products";
      expect([name, file(name).kind]).toEqual([name, want]);
    }
  });
  it("codes, gift cards, services, posts and something that isn't any of them", () => {
    expect(fileKind("Name,Value,Value Type,Times Used In Total,Starts At,Ends At,Status\nHELLO10,-10,percentage,3,2026-01-01,,active\n")).toBe("discounts");
    expect(fileKind("Code,Balance,Currency,Expires On\nABCD1234EFGH,25.00,CAD,\n")).toBe("giftCards");
    expect(fileKind("Service,Duration,Price\nHaircut,45 min,62\n")).toBe("services");
    expect(fileKind("<rss><channel><item><title>Hello</title><description>Hi there</description></item></channel></rss>")).toBe("posts");
    expect(fileKind("Email,First Name\nann@example.com,Ann\n")).toBe("customers");
    expect(fileKind("just a note")).toBe("unknown");
  });
});

describe("the owner's own spreadsheet", () => {
  const text = "Item,Cost to buyer,Shelf,Colour way,Notes\nSpeckled mug,32,24,Oat,reorder in spring\n,34,5,Moss,\nStacking bowls,58,9,,\n";
  it("each column is read, with a sample, and the ones nobody could guess are left out", () => {
    expect(guessColumns(text)).toEqual(["title", "retailPrice", "stockLevel", "colour", ""]);
    expect(sheetColumns({ text, columns: guessColumns(text) })[4]).toEqual({ heading: "Notes", sample: "reorder in spring", field: "" });
    expect(isOwnSheet({ kind: "products", text })).toBe(true);
    expect(setColumn(["title", "retailPrice"], 1, "title")).toEqual(["", "title"]);
  });
  it("lines of one name with a colour each are one product in those colours", () => {
    const made = planMoveProducts({ csvs: [], files: [{ id: "1", name: "stock.xlsx", kind: "products", text }], books: [], keepOptions: true, options: { newKind: "other" } });
    expect(made.problems).toEqual([]);
    expect(made.items.map((i) => [i.title, i.price, i.stock, i.noPhoto])).toEqual([["Speckled mug", 32, 29, true], ["Stacking bowls", 58, 9, true]]);
    expect(made.items[0].row.patch.options).toEqual([{ name: "Colour", values: ["Oat", "Moss"] }]);
    expect(made.items[0].oldPaths).toEqual([]);
  });
  it("without choices it is a plain list, and a column left out never arrives", () => {
    const plain = "Item,Cost to buyer,Notes\nMug,32,secret\n";
    expect(sheetAsImport({ text: plain, columns: ["title", "retailPrice", ""] })).toBe("Title,Price\nMug,32\n");
  });
});

describe("one product found in two places", () => {
  const address = "Handle,Title,Body (HTML),Variant Price,Variant Inventory Qty,Image Src\nmug,Speckled mug,Words from the page,32,,https://old.example/mug.jpg\nvase,Clay vase,,68,,\n";
  const own = "Handle,Title,Variant SKU,Variant Inventory Tracker,Variant Inventory Qty,Variant Price\nmug,Speckled mug,MUG-1,shopify,24,30\nhidden,Old thing,MUG-1,shopify,2,5\n";
  it("the file's price and stock win, the address fills what it left blank, and nothing doubles", () => {
    const made = planMoveProducts({ csvs: [address], files: [{ id: "1", name: "p.csv", kind: "products", text: own }], books: [] });
    expect(made.items.map((i) => [i.title, i.price, i.stock, i.photo])).toEqual([
      ["Speckled mug", 30, 24, "https://old.example/mug.jpg"], ["Old thing", 5, 2, ""], ["Clay vase", 68, null, ""]]);
    expect(made.items[0].row.patch).toMatchObject({ sku: "MUG-1", slug: "mug", description: "Words from the page" });
    expect(made.items[1].row.patch.sku).toBe("");
    expect(made.uncounted).toBe(true);
    expect(made.unread).toEqual([]);
  });
  it("two products of one name in one file stay two", () => {
    const twins = readProductExport("Handle,Title,Variant Price\na,Print,5\nb,Print,6\n")!;
    expect(mergeMoves([twins])!.books).toHaveLength(2);
    expect(mergeMoves([twins, readProductExport("Handle,Title,Variant Price\nc,Print,7\n")!])!.books).toHaveLength(3);
  });
  it("a product already in the shop is left alone and keeps its old links", () => {
    const made = planMoveProducts({ csvs: [address], files: [], books: [{ id: "b1", title: "Speckled mug", retailPrice: 99 }] });
    expect(made.here).toEqual([{ bookId: "b1", oldPaths: ["/products/mug"] }]);
    expect(made.items.map((i) => i.title)).toEqual(["Clay vase"]);
  });
  it("ten thousand products in parts", () => {
    const part = (from: number) => ["Handle,Title,Variant Price", ...Array.from({ length: 1000 }, (_, i) => `p-${from + i},Product ${from + i},5`)].join("\n");
    const started = Date.now();
    const made = planMoveProducts({ csvs: Array.from({ length: 10 }, (_, i) => part(i * 1000)), files: [], books: [] });
    expect(made.items).toHaveLength(10_000);
    expect(new Set(made.items.map((i) => i.key)).size).toBe(10_000);
    expect(Date.now() - started).toBeLessThan(15_000);
  });
});

it("a product's id is its own for one run, and its old word stays its address", () => {
  expect(madeId("run-1", "product", "/products/a")).toBe(madeId("run-1", "product", "/products/a"));
  expect(madeId("run-1", "product", "/products/a")).not.toBe(madeId("run-2", "product", "/products/a"));
  expect(productSlug("/product/clay-vase/")).toBe("clay-vase");
  expect([productSlug("/listing/123456"), productSlug("/p/Clay%20Vase"), productSlug(undefined)]).toEqual(["", "", ""]);
});

it("names an old shop only when its address does", () => {
  expect([oldShopOf("https://fern.myshopify.com/"), oldShopOf("www.etsy.com/shop/Fern"), oldShopOf("fern.example")]).toEqual(["shopify", "etsy", ""]);
  expect(OLD_SHOPS.at(-1)!.name).toBe("Something else");
});

describe("a stock download", () => {
  const products = "Handle,Title,Option1 Name,Option1 Value,Variant Price,Variant Inventory Qty,Image Src\nmug,Mug,Colour,Sand,28,,https://a.example/m.jpg\nmug,,,Moss,28,,\njam,Jam,Title,Default Title,12,,https://a.example/j.jpg\n";
  const perPlace = "Handle,Title,Option1 Name,Option1 Value,SKU,Location,Bin name,Committed (not editable),Available (not editable),On hand (current),On hand (new)\nmug,Mug,Colour,Sand,,Shop,,1,4,5,\nmug,Mug,Colour,Sand,,Barn,,0,6,6,\nmug,Mug,Colour,Moss,,Shop,,0,2,2,\njam,Jam,Title,Default Title,,Shop,,0,Not stocked,Not stocked,\njam,Jam,Title,Default Title,,Barn,,0,7,7,\ngone,Old thing,Title,Default Title,,Shop,,0,3,3,\n";
  const columns = "Handle,Title,Option1 Name,Option1 Value,SKU,HS Code,COO,Shop,Barn\nmug,Mug,Colour,Sand,,,,4,6\nmug,Mug,Colour,Moss,,,,2,0\njam,Jam,Title,Default Title,,,,not stocked,7\n";
  it("is known by what is in it, adds the places together, and never adds a product", () => {
    for (const text of [perPlace, columns]) {
      expect(fileKind(text)).toBe("stock");
      const made = planMoveProducts({ csvs: [products], files: [], stock: readStockFile(text)!, books: [], keepOptions: true, options: { newKind: "other" } });
      expect(made.items.map((i) => [i.title, i.stock])).toEqual([["Mug", 12], ["Jam", 7]]);
      expect((made.items[0].row.patch.variants as any[]).map((v) => v.stockLevel ?? v.stock)).toEqual([10, 2]);
    }
    expect(fileKind(products)).toBe("products");
  });
});

it("a bank or payout statement is never taken for a list of products", () => {
  const yes = ["Date,Description,Withdrawals,Deposits,Balance\n2026-01-02,COFFEE,4.50,,100", "Transaction Date,Description,Amount,Balance\n2026-01-02,PAY,9,100", "Payout Date,Status,Charges,Fees,Total\n2026-01-02,paid,4,1,3"];
  const no = ["Name,Price,Date added\nVase,20,2026-01-02", "Code,Balance,Date issued\nABCD,20,2026-01-02", "Handle,Title,Variant Price\nvase,Vase,20", "Email,Date joined,Credit\na@example.com,2026-01-02,3"];
  expect(yes.map(isStatement)).toEqual(yes.map(() => true));
  expect(no.map(isStatement)).toEqual(no.map(() => false));
});
