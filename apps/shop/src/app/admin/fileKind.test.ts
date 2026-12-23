import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sheetKind } from "./fileKind";
import { SAMPLE_SHEET } from "./serviceImport";

const folders = ["testdata/moves", "src/app/admin/fixtures/exports"];
const files = folders.flatMap((f) => readdirSync(f).filter((n) => n.endsWith(".csv")).map((n) => join(f, n)));

describe("what a spreadsheet holds", () => {
  it.each(files)("knows the real export %s", (file) => {
    const want = /orders|SoldOrder|transactions/i.test(file) ? "orders" : /customers|contacts|profiles/.test(file) ? "customers" : "products";
    expect(sheetKind(readFileSync(file, "utf8"))).toBe(want);
  });
  it.each([
    ["Title,Price,Stock\nVase,24,3", "products"],
    ["Item,SKU,RRP\nVase,V1,24", "products"],
    ["Name,Phone,E-mail\nAda,1,a@example.com", "customers"],
    ["Email,Total Orders,Total Spent\na@example.com,3,80", "customers"],
    ["Order ID,Email,Total\n1001,a@example.com,30", "orders"],
    ["Order ID,Buyer,Order Total\n1001,Ada,30", "orders"],
    ["Order,Date,Item,Qty,Price\n1,2026-01-02,Vase,1,24", "orders"],
    ["Code,Value,Value Type\nSPRING,10,percentage", "discounts"],
    ["Coupon code,% off\nSPRING,10", "discounts"],
    ["Id,Last Characters,Customer Name,Email,Balance\n1,ab12,Ada,a@example.com,20", "giftcards"],
    ["Gift card number,Remaining amount\n1234567890,20", "giftcards"],
    [SAMPLE_SHEET, "services"],
    ["Title,Body HTML,Published at\nHello,<p>x</p>,2026-01-02", "posts"],
    ["Date,Description,Debit,Credit,Balance\n2026-01-02,TAPE,8.00,,100", "money"],
    ["Transaction Date,Description,Amount\n01/02/2026,TAPE,-8.00", "money"],
    ["Date,What,Cost\n2026-01-02,Tape,8", "money"],
    ["12/20/2026,CANVA,16.99,,1200.10\n12/21/2026,TAPE,8.00,,1192.10", "money"],
    ["Colour,Mood\nred,calm", "unknown"],
    ["Just a note to myself", "unknown"],
    ["", "unknown"],
  ])("%s", (text, kind) => expect(sheetKind(text)).toBe(kind));
});
