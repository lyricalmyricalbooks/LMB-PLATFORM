import { parseCsv, type ImportRow } from "./catalogImport";

type Failure = { line: number; title: string; message?: string };

export function importIssues(rows: Pick<ImportRow, "action" | "errors" | "line" | "title">[], failed: Failure[]) {
  const invalid = rows.filter(row => row.action === "error").map(row => ({
    line: row.line, title: row.title, reason: row.errors.join(" · "), skipped: true,
  }));
  return invalid.concat(failed.map(row => ({
    line: row.line, title: row.title, reason: row.message || "", skipped: false,
  }))).sort((a, b) => a.line - b.line);
}

// Only validation failures are known never to have reached the server. A lost response could mean
// the write succeeded. Never include those rows in a sheet meant for another import.
export function correctionSheet(text: string, issues: ReturnType<typeof importIssues>) {
  const table = parseCsv(text);
  return [table[0], ...issues.filter(issue => issue.skipped).map(issue => table[issue.line - 1])];
}
