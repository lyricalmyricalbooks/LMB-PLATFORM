import { describe, expect, it } from "vitest";
import { fileCosts } from "./fileCosts";
const T = "2026-12-23";
describe("costs in a bank file or a list", () => {
  it("takes only money going out, never a transfer or a card payment", () => {
    const got = fileCosts("Date,Description,Debit,Credit,Balance\n2026-12-01,\"TAPE, CO\",8.00,,92\n2026-12-02,DEPOSIT,,50.00,142\n2026-12-03,TFR-TO 123,20.00,,122\n2026-12-04,VISA PAYMENT,30,,92\nTotal,,58,50,", T);
    expect(got).toMatchObject({ lines: ["2026-12-01, TAPE CO, 8.00"], cameIn: 1, moved: 2, unread: 1 });
  });
  it("reads money out as less than nothing when the file does", () => {
    expect(fileCosts("Transaction Date,Description,Amount\n12/20/2026,CANVA,-16.99\n12/21/2026,REFUND,4.00", T)).toMatchObject({ lines: ["2026-12-20, CANVA, 16.99"], cameIn: 1, monthFirst: false });
    expect(fileCosts("Date,What,Cost\n2026-12-20,Tape,$1,208.50", T)).toMatchObject({ lines: [], unread: 1 });
    expect(fileCosts("Date,Description,Amount\n2026-12-20,CANVA,16.99\n2026-12-20,INK,9\n2026-12-21,THANK YOU,-50", T)).toMatchObject({ lines: ["2026-12-20, CANVA, 16.99", "2026-12-20, INK, 9.00"], cameIn: 1 });
    expect(fileCosts("Date,What,Cost\n2026-12-20,Tape,\"$1,208.50\"", T).lines).toEqual(["2026-12-20, Tape, 1208.50"]);
    expect(fileCosts("Date,What,Amount\n2026-12-20,Tape,(8.00)", T).lines).toEqual(["2026-12-20, Tape, 8.00"]);
  });
  it("reads the day first when a day can't be a month, and says when it can't tell", () => {
    expect(fileCosts("Date,What,Cost\n25/11/2026,Tape,8\n03/12/2026,Ink,9", T)).toMatchObject({ lines: ["2026-11-25, Tape, 8.00", "2026-12-03, Ink, 9.00"], monthFirst: false });
    expect(fileCosts("Date,What,Cost\n03/04/2026,Tape,8", T)).toMatchObject({ lines: ["2026-03-04, Tape, 8.00"], monthFirst: true });
  });
  it("reads a bank's file with no headings, and leaves out days to come", () => {
    expect(fileCosts("12/20/2026,CANVA,16.99,,1200.10\n12/21/2026,SALES,,80.00,1280.10\n12/30/2026,RENT,900.00,,380.10", T)).toMatchObject({ lines: ["2026-12-20, CANVA, 16.99"], cameIn: 1, later: 1 });
  });
});
