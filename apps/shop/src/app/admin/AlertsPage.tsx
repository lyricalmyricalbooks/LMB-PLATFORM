import type { AdminAlert } from "./adminAlerts";
import { canHide, hideWords } from "./alertHides";
import { ACTION_LABEL, runAlert, type AlertWays } from "./alertWays";
import { useShopWords } from "./shopWords";
import "./overview/overviewViz.css";
import { CreditCard, DatabaseBackup, FileText, Mail, Package, ReceiptText, RefreshCw, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { EmptyState } from "./riso/components";
import { TileMenu } from "./overview/OverviewParts";

// The Alerts page (#alerts, Julian 12 November 2026): each alert as a tile (v4), urgent first. Home shows them
// among its own jobs (overview/HomePage.tsx), with the same button words and the same place to go (alertWays.ts).
// The list and the hidden ones come from AdminAlerts.tsx (visibleAlerts, useAlertDismissals) via the Dashboard.

/** The tile's small label and tone per alert tone (v4: alert tile for urgent, apricot for a look, white for reminders). */
const KIND: Record<string, string> = { danger: "Urgent", warning: "Needs a look" };
const TONE: Record<string, string> = { danger: "alert", warning: "apricot" };

const ICON: Partial<Record<AdminAlert["action"], LucideIcon>> = {
  retry: RefreshCw, general: DatabaseBackup, backups: DatabaseBackup, notifications: Mail, payments: CreditCard, invoices: FileText, bills: ReceiptText,
  cardAccount: CreditCard, webhook: CreditCard, billing: Wallet, stock: Package,
};

export function AlertsPage({ alerts, hiddenCount, onDismiss, onShowHidden, ways }: {
  /** The alerts still showing (`visibleAlerts`). */
  alerts: AdminAlert[];
  /** How many are hidden for now; they can be brought back. */
  hiddenCount: number;
  onDismiss: (a: AdminAlert) => void;
  onShowHidden: () => void;
  ways: AlertWays;
}) {
  const w = useShopWords();
  return (
    <div className="rp-stack">
      <ul className="rp-todo-tiles al-tiles" hidden={!alerts.length} aria-label={`Alerts (${alerts.length})`}>
        {alerts.map((a) => { const Icon = ICON[a.action] || ShoppingCart; return (
          <li key={a.id} className="rp-todo-tile" data-tone={TONE[a.tone] || "plain"} role={a.tone === "danger" ? "alert" : undefined}>
            <span className="al-icon" aria-hidden="true"><Icon size={26} strokeWidth={1.75} /></span>
            <span className="rp-todo-kind">{KIND[a.tone] || "Reminder"}</span>
            <span className="rp-todo-title">{w(a.title)}</span>
            <span className="rp-todo-body">{w(a.detail)}</span>
            <span className="rp-todo-acts">
              <button type="button" className="rp-todo-go" onClick={() => runAlert(a, ways)}>{ACTION_LABEL[a.action] || "Review orders"}</button>
            </span>
            {canHide(a) && <TileMenu label={`More for ${w(a.title)}`} actions={[{ label: hideWords(a), onSelect: () => onDismiss(a) }]} />}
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
