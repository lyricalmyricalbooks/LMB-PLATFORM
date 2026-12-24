// Bank files as real banks write them (made-up lines in each bank's own layout). One wrong sign or day here would put
// wrong money in a shop's books, so every layout is checked line by line.
import { describe, expect, it } from "vitest";
import { parseCsv } from "../catalogImport";
import { dayParts, openBankFile, readBankRows, readOfx, readQif, toCents, type ReadOptions } from "./bankFile";

const csv = (text: string, opts: ReadOptions = {}) => readBankRows(parseCsv(text), opts);
const short = (r: ReturnType<typeof csv>) => r.lines.map((l) => `${l.date} ${l.cents} ${l.name}`);

describe("amounts and days", () => {
  it("reads money however it is written", () => {
    expect(["$1,234.56", "(12.50)", "12.50-", "−3.1", "1.234,56", "1 234,56 $", "12.50 DR", "5.00 CR", "CA$7", "1,234", "'-2.00", ".5"].map(toCents))
      .toEqual([123456, -1250, -1250, -310, 123456, 123456, -1250, 500, 700, 123400, -200, 50]);
    expect(["", "abc", "12/3", "--"].map(toCents)).toEqual([null, null, null, null]);
  });
  it("reads a day however it is written, and refuses one that doesn't exist", () => {
    expect(["2026-12-03", "20261203", "3-Dec-2026", "03 Dec 26", "December 3, 2026", "2026/12/03 09:12:00"].map((d) => (dayParts(d) as { iso: string }).iso)).toEqual(Array(6).fill("2026-12-03"));
    expect([dayParts("2026-02-30"), dayParts("hello")]).toEqual([null, null]);
  });
});

describe("spreadsheets from banks", () => {
  it("no headings: day, words, out, in, balance", () => {
    const r = csv("12/21/2026,COFFEE,4.50,,95.50\n12/22/2026,E-TRANSFER,,100.00,195.50\n12/23/2026,PAPER,20.00,,175.50\n");
    expect(short(r)).toEqual(["2026-12-21 -450 COFFEE", "2026-12-22 10000 E-TRANSFER", "2026-12-23 -2000 PAPER"]);
    expect(r).toMatchObject({ said: { date: "2026-12-23", cents: 17550 }, askDays: false });
  });
  it("no headings: day, amount, blanks, words", () => {
    expect(short(csv('"12/23/2026","-12.50","*","","PURCHASE EXAMPLE"\n"12/24/2026","80.00","*","","DEPOSIT EXAMPLE"\n'))).toEqual(["2026-12-23 -1250 PURCHASE EXAMPLE", "2026-12-24 8000 DEPOSIT EXAMPLE"]);
  });
  it("two currency columns, two description columns and an account number", () => {
    const r = csv('"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\nChequing,01234-5678901,12/21/2026,,"MISC PAYMENT","EXAMPLE PRINT",-41.25,,\nChequing,01234-5678901,12/23/2026,,"DEPOSIT",,310.00,,\n');
    expect(short(r)).toEqual(["2026-12-21 -4125 MISC PAYMENT EXAMPLE PRINT", "2026-12-23 31000 DEPOSIT"]);
  });
  it("words above the headings, and days written as one number", () => {
    const r = csv("Following data is valid as of 20261224 (Year/Month/Day/Hour)\n\nFirst Bank Card,Transaction Type,Date Posted, Transaction Amount,Description\n'500766',DEBIT,20261222,-18.2,[PR]EXAMPLE POST\n'500766',CREDIT,20261223,250.0,[CW]TF 00\n");
    expect(short(r)).toEqual(["2026-12-22 -1820 [PR]EXAMPLE POST", "2026-12-23 25000 [CW]TF 00"]);
  });
  it("a summary above the list, a beginning balance row and a running balance", () => {
    const r = csv('Description,,Summary Amt.\nBeginning balance as of 12/01/2026,,"1,000.00"\n\nDate,Description,Amount,Running Bal.\n12/01/2026,Beginning balance as of 12/01/2026,,"1,000.00"\n12/02/2026,EXAMPLE,"-50.00","950.00"\n12/15/2026,DEPOSIT,"25.00","975.00"\n');
    expect(short(r)).toEqual(["2026-12-02 -5000 EXAMPLE", "2026-12-15 2500 DEPOSIT"]);
    expect(r.said).toEqual({ date: "2026-12-15", cents: 97500 });
  });
  it("newest first: the balance is the top row's", () => {
    const r = csv("Date,Description,Withdrawals,Deposits,Balance\n2026-12-23,B,10.00,,90.00\n2026-12-22,A,,60.00,100.00\n2026-12-20,C,5.00,,40.00\n");
    expect(r.said).toEqual({ date: "2026-12-23", cents: 9000 });
    expect(r.lines.map((l) => l.cents)).toEqual([-1000, 6000, -500]);
  });
  it("a card's file: charges written as plus are money out, and what is owed is below zero", () => {
    const text = "Date,Description,Amount\n12/20/2026,EXAMPLE A,20.00\n12/21/2026,EXAMPLE B,30.00\n12/22/2026,PAYMENT RECEIVED,-50.00\n";
    expect(csv(text, { card: true }).lines.map((l) => l.cents)).toEqual([-2000, -3000, 5000]);
    expect(csv(text, { card: true, flip: false }).lines.map((l) => l.cents)).toEqual([2000, 3000, -5000]);
    const owed = csv("Date,Description,Amount,Balance\n12/20/2026,A,20.00,120.00\n12/21/2026,B,30.00,150.00\n12/22/2026,C,5.00,155.00\n", { card: true });
    expect([owed.lines[0].cents, owed.said]).toEqual([-2000, { date: "2026-12-22", cents: -15500 }]);
    const right = csv("Date,Description,Amount,Balance\n12/20/2026,A,-20.00,120.00\n12/21/2026,B,-30.00,150.00\n", { card: true });
    expect([right.lines[0].cents, right.said!.cents]).toEqual([-2000, -15000]);
  });
  it("a debit column written with minus signs is still money out, and pending rows are left out", () => {
    const r = csv("Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit,Status\n2026-12-01,2026-12-02,1234,A,Merch,-9.00,,Posted\n2026-12-03,2026-12-04,1234,B,Pay,,40.00,Posted\n2026-12-05,,1234,C,Merch,3.00,,Pending\n");
    expect(short(r)).toEqual(["2026-12-01 -900 A", "2026-12-03 4000 B"]);
    expect(r.skipped).toBe(1);
  });
  it("French headings and decimal commas", () => {
    expect(short(csv("Date;Description;Retrait;Dépôt;Solde\n2026-12-01;CAFÉ;4,50;;95,50\n2026-12-02;VIREMENT;;1 100,00;1 195,50\n"))).toEqual(["2026-12-01 -450 CAFÉ", "2026-12-02 110000 VIREMENT"]);
  });
  it("asks which number is the day only when the file can't say", () => {
    const both = "Date,Description,Amount\n03/04/2026,A,-1.00\n05/04/2026,B,-2.00\n";
    expect(csv(both, { monthFirstHome: true, today: "2026-12-24" })).toMatchObject({ askDays: true, dayFirst: false });
    expect(csv(both, { monthFirstHome: true, today: "2026-12-24", dayFirst: true }).lines[0].date).toBe("2026-04-03");
    expect(csv("Date,Description,Amount\n03/04/2026,A,-1\n23/04/2026,B,-2\n")).toMatchObject({ askDays: false, dayFirst: true });
    // Read the other way round this would be a day that hasn't come yet.
    expect(csv("Date,Description,Amount\n05/12/2026,A,-1\n", { today: "2026-05-20" })).toMatchObject({ askDays: false, dayFirst: false });
  });
  it("a file with no bank lines says so in plain words", () => {
    expect(() => csv("Title,Author\nSalt,Ada\n")).toThrow(/No bank lines were found/);
    expect(() => csv("Date,Description,Amount\n")).toThrow(/No bank lines/);
  });
});

describe("OFX, QFX and QIF", () => {
  const ofx = "OFXHEADER:100\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>CAD<BANKTRANLIST>\n<STMTTRN>\n<TRNTYPE>DEBIT\n<DTPOSTED>20261222120000[-5:EST]\n<TRNAMT>-41.25\n<FITID>1\n<NAME>EXAMPLE &amp; CO\n<MEMO>PRINT\n</STMTTRN>\n<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261223<TRNAMT>310.00<FITID>2<NAME>DEPOSIT</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>1000.10<DTASOF>20261224</LEDGERBAL></STMTRS>";
  it("reads every line and the balance", () => {
    const r = readOfx(ofx);
    expect(short(r)).toEqual(["2026-12-22 -4125 EXAMPLE & CO PRINT", "2026-12-23 31000 DEPOSIT"]);
    expect(r).toMatchObject({ said: { date: "2026-12-24", cents: 100010 }, currency: "CAD", card: false });
  });
  it("reads Quicken's own form", () => {
    const r = readQif("!Type:CCard\nD12/23'26\nT-12.50\nPEXAMPLE\n^\nD12/24'26\nT40.00\nPPAYMENT\n^\n", { card: true });
    expect(short(r)).toEqual(["2026-12-23 -1250 EXAMPLE", "2026-12-24 4000 PAYMENT"]);
    expect(r.card).toBe(true);
  });
  it("opens a file by what is in it, and explains a PDF", async () => {
    expect((await openBankFile(new File([ofx], "statement.txt"))).read({}).lines).toHaveLength(2);
    await expect(openBankFile(new File(["%PDF-1.7"], "s.pdf"))).rejects.toThrow(/PDF statement/);
  });
});
