// A list on a phone is two short lines a row: which cell goes where (components.tsx phonePlaces).
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DataTable, phonePlaces, type Column } from "./components";

type Row = { who: string; due: string; sent: number; total: string };
const columns: Column<Row>[] = [
  { key: "due", header: "Due", render: (r) => r.due },
  { key: "who", header: "Supplier", lead: true, render: (r) => r.who },
  { key: "sent", header: "Sent", numeric: true, render: (r) => r.sent },
  { key: "total", header: "Total", numeric: true, render: (r) => r.total },
  { key: "status", header: "Status", render: () => "Late" },
  { key: "do", header: "", render: () => <button>Pay</button> },
];
const html = (stackOnPhone?: boolean | "fields", due = "Dec 2") => renderToStaticMarkup(
  <DataTable caption="Bills" columns={columns} rows={[{ who: "Riso Print", due, sent: 3, total: "CA$20.00" }]} rowKey={(r) => r.who} stackOnPhone={stackOnPhone} />);

describe("a list's phone row", () => {
  it("leads with the name and the last figure, the rest small, buttons and badges at the right", () => {
    expect(phonePlaces(columns)).toEqual(["sub", "lead", "label", "end", "act", "act"]);
  });
  it("follows a column's own place, and keeps one figure on line one", () => {
    expect(phonePlaces([{ key: "a", header: "A" }, { key: "b", header: "Spent", numeric: true, phone: "end" }, { key: "c", header: "Budget", numeric: true }]))
      .toEqual(["lead", "end", "label"]);
  });
  it("names a bare count and leaves out a cell with nothing in it", () => {
    expect(html()).toContain('data-stack="list"');
    expect(html()).toMatch(/data-label="Sent" data-phone="label" data-named=""/);
    expect(html(true, "—")).toMatch(/data-label="Due" data-phone="hide"/);
  });
  it("keeps one card a row for tables you type in, and a plain table when asked", () => {
    expect(html("fields")).toContain('data-stack="phone"');
    expect(html("fields")).not.toContain("data-phone");
    expect(html(false)).not.toContain("data-stack");
  });
});
