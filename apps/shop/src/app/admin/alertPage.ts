// The Alerts page's rules (AlertsPage.tsx draws them): what each alert is about, row by row, and the areas of the shop the
// check looks at, so a quiet page still says what was checked. Pure and tested.
import type { AdminAlert } from "./adminAlerts";
import { currentRows, needsAttention } from "./emailLogDisplay";
import type { LowRow } from "./inventoryInsights";
import { orderContents } from "./orderBoard";

/** What the last check read, for the rows under an alert. */
export type AlertFacts = { orders?: any[] | null; emails?: any[]; low?: LowRow[]; /** What couldn't be read, in the check's own words. */ failed?: string[] };

export type AboutRow = {
  key: string; title: string; note: string;
  /** Pictures: the order's products, or the product itself. */
  items?: Array<{ id?: string; title: string }>;
  /** A person with no picture shows their initials. */
  person?: string;
  /** The total, said on the right. */
  amount?: number;
  orderId?: string; bookId?: string;
};

const orderRow = (o: any): AboutRow => ({
  key: o.id, orderId: o.id, title: String(o.customer?.name || o.customer?.email || `Order ${o.orderId || o.id}`), note: [o.orderId || o.id, orderContents(o)].filter(Boolean).join(", "),
  items: (o.items || []).filter((i: any) => i && !i.promoGift).slice(0, 2).map((i: any) => ({ id: i.id, title: String(i.title || i.name || "") })), amount: Number(o.total) || 0,
});

/** The orders, emails or products an alert is about, in the alert's own order. Empty when it is about none of those. */
export function aboutAlert(a: AdminAlert, facts: AlertFacts): AboutRow[] {
  if (a.action === "stock") {
    return (facts.low || []).map((r) => ({ key: r.key, bookId: r.bookId, title: r.edition ? `${r.title}, ${r.edition}` : r.title, note: r.state === "out" ? "Sold out" : `${r.stock} left`, items: [{ id: r.bookId, title: r.title }] }));
  }
  if (a.action === "notifications") {
    return currentRows(facts.emails || []).filter(needsAttention).map((e: any, i) => ({ key: String(e.id || i), title: String(e.to || "A customer"), person: String(e.to || "?"),
      note: [e.subject, e.status === "queued" ? "waiting to go again" : "didn't go through"].filter(Boolean).join(", ") }));
  }
  const byId = new Map((facts.orders || []).map((o) => [o.id, o]));
  return a.orderIds.map((id) => byId.get(id)).filter(Boolean).map(orderRow);
}

export type Area = "payments" | "orders" | "stock" | "emails" | "backups" | "website";
export const AREAS: Array<{ id: Area; name: string }> = [
  { id: "payments", name: "Payments" }, { id: "orders", name: "Orders and parcels" }, { id: "stock", name: "Stock" },
  { id: "emails", name: "Emails to customers" }, { id: "backups", name: "Backups" }, { id: "website", name: "Your website" },
];

const PAYMENT = new Set(["mismatch", "payment-reconciliation", "paid-twice", "unpaid-stripe", "dispute", "refund-failed", "partial-refund", "webhook", "gift-card-conflict", "gift-cards-not-issued",
  "manual-pending", "invoice-overdue", "card-account-needs", "card-account-past-due", "test-mode", "review-held"]);
/** The area an alert belongs to; null for a bill or a check that couldn't finish, which aren't about the shop's running. */
export function areaOf(a: Pick<AdminAlert, "id" | "action">): Area | null {
  if (a.id === "shop-errors") return "website";
  if (PAYMENT.has(a.id)) return "payments";
  if (a.action === "stock" || a.id === "oversold" || a.id === "inventory-conflict") return "stock";
  if (a.action === "notifications") return "emails";
  if (a.action === "backups") return "backups";
  if (a.action === "order" || a.action === "orders") return "orders";
  if (a.action === "payments" || a.action === "cardAccount" || a.action === "webhook" || a.action === "invoices") return "payments";
  return null;
}

/** The check's words for what it couldn't read (Dashboard) and the areas each one leaves unknown. */
const UNREAD: Record<string, Area[]> = {
  "the payment status": ["payments"], "your card account": ["payments"], "your orders": ["payments", "orders"], "the email log": ["emails"], "the backup status": ["backups"],
  "the stockroom link": ["orders"], "your stock": ["stock"], "the shop errors": ["website"],
};

export type AreaState = { id: Area; name: string; state: "good" | "look" | "hidden" | "unread" };
/** Each area as the last check found it. An area that couldn't be read never says it is fine. */
export function areaStates(shown: AdminAlert[], hidden: AdminAlert[], failed: string[] = [], services = false): AreaState[] {
  const open = new Set(shown.map(areaOf)), away = new Set(hidden.map(areaOf)), unread = new Set(failed.flatMap((f) => UNREAD[f] || []));
  return AREAS.filter((x) => !(services && x.id === "stock")).map((x) => ({ ...x, state: open.has(x.id) ? "look" : unread.has(x.id) ? "unread" : away.has(x.id) ? "hidden" : "good" }));
}
export const AREA_WORDS: Record<AreaState["state"], string> = { good: "All well", look: "Needs a look", hidden: "Hidden for now", unread: "Couldn't be read" };

/** When a hidden alert comes back: "Back tomorrow", "Back on Thursday". */
export function backWords(until: number, now = Date.now()): string {
  const start = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const days = Math.round((start(until) - start(now)) / 864e5);
  if (days <= 0) return "Back later today";
  if (days === 1) return "Back tomorrow";
  return `Back on ${new Date(until).toLocaleDateString(undefined, days < 7 ? { weekday: "long" } : { weekday: "long", month: "short", day: "numeric" })}`;
}
