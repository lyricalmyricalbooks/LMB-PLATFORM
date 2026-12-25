// One list of what happened to an order, from its own record, the private packing record and the email log. Pure.
export type HistoryKind = "event" | "note" | "email";
export type HistoryRow = { key: string; kind: HistoryKind; at: number; words: string; to?: string; /** "Failed" or "Waiting to retry". */ trouble?: string; why?: string };

const time = (v: unknown) => { const n = Date.parse(String(v || "")); return Number.isFinite(n) ? n : 0; };

/** Newest first. Two things in the same second keep the later-written one on top. */
export function orderHistory(order: any, emails: readonly any[]): HistoryRow[] {
  const rows: HistoryRow[] = [];
  for (const [from, list] of [["o", order?.activity], ["p", order?.operations?.activity]] as const) {
    (Array.isArray(list) ? list : []).forEach((e: any, i: number) => {
      if (e?.message) rows.push({ key: `${from}${i}`, kind: e.type === "note" ? "note" : "event", at: time(e.createdAt), words: String(e.message) });
    });
  }
  emails.forEach((e, i) => rows.push({
    key: `e${e.id || i}`, kind: "email", at: time(e.at), words: String(e.subject || "Email"), to: String(e.to || ""),
    ...(e.status === "failed" ? { trouble: "Failed" } : e.status && e.status !== "sent" ? { trouble: e.status === "queued" ? "Waiting to retry" : String(e.status) } : {}),
    ...(e.error ? { why: String(e.error) } : {}),
  }));
  return rows.map((r, i) => ({ r, i })).sort((a, b) => b.r.at - a.r.at || b.i - a.i).map((x) => x.r);
}

const PAYMENT: Record<string, string> = { paid: "Paid", unpaid: "Not paid", pending: "Waiting on payment", refunded: "Refunded", refund_pending: "Refund on its way", failed: "Payment failed", cancelled: "Cancelled", expired: "Checkout ran out" };
/** The payment in plain words for the badge beside the order number. */
export function paymentWord(order: any): string {
  if (order?.status === "cancelled" && !["paid", "refunded", "refund_pending"].includes(order?.paymentStatus)) return "Cancelled";
  const s = String(order?.paymentStatus || "unpaid");
  return PAYMENT[s] || s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}
