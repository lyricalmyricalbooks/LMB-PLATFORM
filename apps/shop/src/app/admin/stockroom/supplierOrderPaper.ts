// The printed order to a supplier, on the shared document kit, as invoices are (invoicePaper.ts).
import { fmt, fmtD } from "@stockroom/money.js";

import { docRaw, documentFrame, documentPage, documentTable, documentTotals } from "../../../shared/documentKit";
import type { InvoiceSettings } from "./invoiceMake";
import { printPage } from "./invoicePaper";
import { lineTotal, orderTotal, type SupplierOrder } from "./supplierOrders";

const escape = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function orderPage(o: Pick<SupplierOrder, "number" | "supplier" | "email" | "lines" | "note" | "currency" | "dueBy">, day: string, settings: InvoiceSettings): string {
  const { total, complete } = orderTotal(o.lines);
  const priced = o.lines.some((l) => l.cost != null);
  const right = "right" as const;
  return documentPage(`Order ${o.number}`, documentFrame({
    press: { name: settings.name, lines: [...settings.addr.split("\n"), settings.email, settings.web].map((l) => l.trim()).filter(Boolean) },
    title: "Order", reference: String(o.number),
    details: [
      { label: "To", value: docRaw([o.supplier, o.email].filter(Boolean).map(escape).join("<br>")) },
      { label: "Date", value: fmtD(day) },
      ...(o.dueBy ? [{ label: "Needed by", value: fmtD(o.dueBy) }] : []),
    ],
    body: documentTable([{ label: "Item" }, { label: "Qty", align: right }, ...(priced ? [{ label: "Each", align: right }, { label: "Amount", align: right }] : [])],
      o.lines.map((l) => [l.title, l.qty, ...(priced ? [l.cost == null ? "" : fmt(l.cost, o.currency), l.cost == null ? "" : fmt(lineTotal(l), o.currency)] : [])]))
      + (complete ? documentTotals([{ label: "Total", value: fmt(total, o.currency), strong: true }]) : "")
      + (o.note ? `<p style="margin-top:18px;white-space:pre-wrap">${escape(o.note)}</p>` : ""),
    footer: "",
  }));
}

export const printOrder = (...args: Parameters<typeof orderPage>) => printPage(`Order ${args[0].number}`, orderPage(...args));
