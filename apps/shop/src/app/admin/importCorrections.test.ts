import { expect, it } from "vitest";
import { correctionSheet, importIssues } from "./importCorrections";
import { planImport } from "./catalogImport";

it("exports the original skipped records without successful or unconfirmed writes", () => {
  const csv = 'Title,Price,SKU\nGood,10,001\n"Bad, title",oops,002\nUnknown,12,003';
  const issues = importIssues(planImport(csv, []).rows, [{ line: 4, title: "Unknown", message: "Disconnected" }]);
  expect(issues.map(i => [i.line, i.skipped])).toEqual([[3, true], [4, false]]);
  expect(correctionSheet(csv, issues)).toEqual([["Title","Price","SKU"],["Bad, title","oops","002"]]);
});
