// Where an alert's button goes and what it says, the same on the Alerts page and on Home. Its own small file, so Home
// doesn't load the Alerts page.
import { alertRoute, type AdminAlert, type AlertRoute } from "./adminAlerts";

export const ACTION_LABEL: Record<string, string> = {
  retry: "Try again", general: "Open Backups", backups: "Open Backups", notifications: "Open email deliveries",
  payments: "Open Payments", invoices: "Open invoices", bills: "Open bills to pay", cardAccount: "Open Payments", webhook: "Open payment checks", order: "Open order", billing: "See running costs", stock: "Open products", apps: "Open Apps",
};

/** Where an alert's button can go: the Dashboard's own ways to open a page. */
export type AlertWays = {
  onOpenOrder: (id: string) => void;
  onOpenOrders: () => void;
  onOpenWebhook: () => void;
  onOpenNotifications: () => void;
  onOpenGeneral?: () => void;
  /** The combined admin's one place for backups (Settings › Backups); without it a backup alert opens Settings › General. */
  onOpenBackups?: () => void;
  /** Stockroom › Invoices (the automatic reminders' alert). */
  onOpenInvoices?: () => void;
  /** Stockroom › Bookkeeping › Bills to pay (bills due soon or late). */
  onOpenBills?: () => void;
  /** Opens the exact page and sub tab an alert names (`alertRoute`); without it the per-page ways above are used. */
  onOpenRoute?: (route: AlertRoute) => void;
  onRetry?: () => void;
};

/** What pressing an alert's button does. */
export function runAlert(a: AdminAlert, to: AlertWays) {
  if (a.action === "backups" && to.onOpenBackups) return to.onOpenBackups();
  if (a.action === "invoices") return to.onOpenInvoices?.();
  if (a.action === "bills") return to.onOpenBills?.();
  const route = to.onOpenRoute && alertRoute(a);
  if (route) return to.onOpenRoute!(route);
  if (a.action === "retry") return to.onRetry?.();
  if (a.action === "general" || a.action === "backups") return to.onOpenGeneral?.();
  if (a.action === "notifications") return to.onOpenNotifications();
  if (a.action === "webhook" || a.action === "payments" || a.action === "cardAccount") return to.onOpenWebhook();
  if (a.action === "order") return to.onOpenOrder(a.orderIds[0]);
  return to.onOpenOrders();
}
