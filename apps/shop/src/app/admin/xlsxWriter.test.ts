// @vitest-environment jsdom
// The Excel writer (plan 23.38): what it writes reads back cell for cell, numbers stay numbers and codes stay text.
import { describe, expect, it, vi } from "vitest";
import { parseCsv } from "./catalogImport";
import { spreadsheetText } from "./spreadsheetFile";
import { csvForSheet, saveCsv, saveTable, toXlsx } from "./xlsxWriter";
import { orderApi } from "../lib/commerce";
import { readSpreadsheet } from "./spreadsheetFile";

const table = [
  ["Title", "ISBN", "Price", "Stock", "SKU", "Description"],
  ["Salt & Hours <2nd>", "9780306406157", "24.5", "7", "00123", 'Says "hi",\nthen leaves'],
  ["", "", "-3", "", "AB-1", ""],
];

describe("toXlsx", () => {
  it("reads back cell for cell", async () => {
    const bytes = toXlsx(table, "Books");
    const back = parseCsv(await spreadsheetText(new File([bytes as BlobPart], "books.xlsx")));
    expect(back).toEqual(table.map((r) => { const out = [...r]; while (out.length && out[out.length - 1] === "") out.pop(); return out; }));
  });

  it("writes numbers as numbers and codes as text, with a bold frozen heading row", () => {
    const zip = new TextDecoder().decode(toXlsx(table));
    expect(zip).toContain('<c r="C2"><v>24.5</v></c>');
    expect(zip).toContain('<c r="D2"><v>7</v></c>');
    expect(zip).toContain('<c r="B2" t="inlineStr"><is><t xml:space="preserve">9780306406157</t>');
    expect(zip).toContain('<c r="E2" t="inlineStr"><is><t xml:space="preserve">00123</t>');
    expect(zip).toContain('<c r="A1" t="inlineStr" s="1">');
    expect(zip).toContain('state="frozen"');
  });

  it("an exported book list keeps -isms and a stock of -3 as they are, with no formula apostrophe", () => {
    const rows = csvForSheet(`"Title","Stock"\n"'-isms","'-3"\n"'=SUM(A1)","4"`);
    expect(rows).toEqual([["Title", "Stock"], ["-isms", "-3"], ["=SUM(A1)", "4"]]);
    const zip = new TextDecoder().decode(toXlsx(rows));
    expect(zip).toContain('<c r="B2"><v>-3</v></c>');
    expect(zip).toContain('<c r="A3" t="inlineStr">');
  });
});

it("a CSV download starts with the mark Excel needs for accents, once, and our own importers read it back", async () => {
  const files: Blob[] = [];
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (b: Blob) => { files.push(b); return "blob:x"; }, revokeObjectURL: () => {} }));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const csv = "Title,Price\nÉté à Montréal,12\n";
  saveCsv("a.csv", csv); saveCsv("b.csv", `\uFEFF${csv}`); saveTable("c", csv, "csv", "C"); orderApi.downloadCsv("d.csv", csv);
  expect(files).toHaveLength(4);
  for (const file of files) {
    const bytes = new Uint8Array(await new Promise<ArrayBuffer>((done) => { const r = new FileReader(); r.onload = () => done(r.result as ArrayBuffer); r.readAsArrayBuffer(file); }));
    expect([...bytes.slice(0, 4)]).toEqual([0xef, 0xbb, 0xbf, 84]);
    expect(parseCsv((await readSpreadsheet(new File([bytes], "a.csv"))).text)).toEqual([["Title", "Price"], ["Été à Montréal", "12"]]);
  }
});
