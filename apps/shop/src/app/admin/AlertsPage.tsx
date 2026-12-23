import { alertRoute, type AdminAlert, type AlertRoute } from "./adminAlerts";
import { useShopWords } from "./shopWords";
import "./overview/overviewViz.css";
import { useContext } from "react";
import { CreditCard, DatabaseBackup, FileText, Mail, Package, ReceiptText, RefreshCw, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { EmptyState } from "./riso/components";
import { ALERT_CAP, AlertPartContext, TileMenu, TodoLine, useReportAlerts } from "./overview/OverviewParts";

// The Alerts page (#alerts, Julian 12 November 2026): each alert as a tile (v4), urgent first; on Home, a line of its To do.
// The list and the hidden ones come from AdminAlerts.tsx (visibleAlerts, useAlertDismissals) via the Dashboard.

/** The tile's small label and tone per alert tone (v4: alert tile for urgent, apricot for a look, white for reminders). */
const KIND: Record<string, string> = { danger: "Urgent", warning: "Needs a look" };
const TONE: Record<string, string> = { danger: "alert", warning: "apricot" };

const ICON: Partial<Record<AdminAlert["action"], LucideIcon>> = {
  retry: RefreshCw, general: DatabaseBackup, backups: DatabaseBackup, notifications: Mail, payments: CreditCard, invoices: FileText, bills: ReceiptText,
  cardAccount: CreditCard, webhook: CreditCard, billing: Wallet, stock: Package,
};

const ACTION_LABEL: Record<string, string> = {
  retry: "Try again", general: "Open Backups", backups: "Open Backups", notifications: "Open email deliveries",
  payments: "Open Payments", invoices: "Open invoices", bills: "Open bills to pay", cardAccount: "Open Payments", webhook: "Open payment checks", order: "Open order", billing: "See running costs", stock: "Open products",
};

export function AlertsPage({ alerts, hiddenCount, onDismiss, onShowHidden, onOpenOrder, onOpenOrders, onOpenWebhook, onOpenNotifications, onOpenGeneral, onOpenBackups, onOpenInvoices, onOpenBills, onOpenRoute, onRetry, onSeeAll, onHome = false }: {
  /** On Home: opens the Alerts page for the ones past the cap. */
  onSeeAll?: () => void;
  /** Drawn inside Home's To do (simpler admin, change 4): nothing when there is nothing, and no All clear tile of its own. */
  onHome?: boolean;
  /** The alerts still showing (`visibleAlerts`). */
  alerts: AdminAlert[];
  /** How many are hidden in this browser; they can be brought back. */
  hiddenCount: number;
  onDismiss: (a: AdminAlert) => void;
  onShowHidden: () => void;
  onOpenOrder: (id: string) => void;
  onOpenOrders: () => void;
  onOpenWebhook: () => void;
  onOpenNotifications: () => void;
  onOpenGeneral?: () => void;
  /** The combined admin's one place for backups (Stockroom › Backups); without it a backup alert opens Settings › General. */
  onOpenBackups?: () => void;
  /** Stockroom › Invoices (the automatic reminders' alert). */
  onOpenInvoices?: () => void;
  /** Stockroom › Bookkeeping › Bills to pay (bills due soon or late). */
  onOpenBills?: () => void;
  /** Opens the exact page and sub tab an alert names (`alertRoute`); without it the per-page callbacks above are used. */
  onOpenRoute?: (route: AlertRoute) => void;
  onRetry?: () => void;
}) {
  const w = useShopWords();
  const runAction = (a: AdminAlert) => (a.action === "retry" ? onRetry?.()
    : a.action === "general" || a.action === "backups" ? onOpenGeneral?.() : a.action === "notifications" ? onOpenNotifications()
      : a.action === "webhook" || a.action === "payments" || a.action === "cardAccount" ? onOpenWebhook()
        : a.action === "order" ? onOpenOrder(a.orderIds[0]) : onOpenOrders());
  const run = (a: AdminAlert) => {
    if (a.action === "backups" && onOpenBackups) return onOpenBackups();
    if (a.action === "invoices") return onOpenInvoices?.();
    if (a.action === "bills") return onOpenBills?.();
    const route = onOpenRoute && alertRoute(a);
    if (route) onOpenRoute(route);
    else runAction(a);
  };

  // On Home the alerts are lines of its To do list: urgent ones above the jobs, one reminder below, the rest a link away.
  const part = useContext(AlertPartContext);
  const isUrgent = (a: AdminAlert) => a.tone === "danger" || a.tone === "warning";
  const mine = onHome ? alerts.filter((a) => isUrgent(a) === (part === "urgent")) : alerts;
  const drawn = onHome ? mine.slice(0, part === "urgent" ? ALERT_CAP : 1) : alerts;
  const rest = mine.length - drawn.length;
  useReportAlerts(onHome ? drawn.length : 0, onHome ? mine.length : 0, onHome && part === "urgent" && drawn.length > 0);
  if (onHome) {
    return (
      <>
        {drawn.map((a, i) => (
          <TodoLine key={a.id} kind={a.action === "stock" ? "Stock" : a.action === "order" || a.action === "orders" ? "Orders" : undefined} title={w(a.title)} detail={w(a.detail)} lead={part === "urgent" && i === 0} alert={a.tone === "danger"}
            action={ACTION_LABEL[a.action] || "Review orders"} onAction={() => run(a)}
            menu={{ label: `More for ${w(a.title)}`, actions: [{ label: "Hide for now", onSelect: () => onDismiss(a) }] }} />
        ))}
        {rest > 0 && onSeeAll && <li><button type="button" className="rp-home-link" onClick={onSeeAll}>{rest} more {part === "urgent" ? (rest === 1 ? "alert" : "alerts") : (rest === 1 ? "reminder" : "reminders")}</button></li>}
        {part === "rest" && hiddenCount > 0 && <li className="rp-hint">{hiddenCount} hidden for now. <button type="button" className="rp-home-link" onClick={onShowHidden}>Show them again</button></li>}
      </>
    );
  }
  return (
    <div className="rp-stack">
      <ul className="rp-todo-tiles al-tiles" hidden={!alerts.length} aria-label={`Alerts (${alerts.length})`}>
        {drawn.map((a) => { const Icon = ICON[a.action] || ShoppingCart; return (
          <li key={a.id} className="rp-todo-tile" data-tone={TONE[a.tone] || "plain"} role={a.tone === "danger" ? "alert" : undefined}>
            <span className="al-icon" aria-hidden="true"><Icon size={26} strokeWidth={1.75} /></span>
            <span className="rp-todo-kind">{KIND[a.tone] || "Reminder"}</span>
            <span className="rp-todo-title">{w(a.title)}</span>
            <span className="rp-todo-body">{w(a.detail)}</span>
            <span className="rp-todo-acts">
              <button type="button" className="rp-todo-go" onClick={() => run(a)}>{ACTION_LABEL[a.action] || "Review orders"}</button>
            </span>
            <TileMenu label={`More for ${w(a.title)}`} actions={[{ label: "Hide for now", onSelect: () => onDismiss(a) }]} />
          </li>
        ); })}
      </ul>
      {!alerts.length && <EmptyState sketch="rows" tone="mint" icon="✅" title="All clear" description="Nothing needs you right now. New alerts show up here and in the top bar." />}
      {hiddenCount > 0 && (
        <p className="rp-hint">
          {hiddenCount} hidden for now. <button type="button" className="rp-home-link" onClick={onShowHidden}>Show them again</button>
        </p>
      )}
    </div>
  );
}
