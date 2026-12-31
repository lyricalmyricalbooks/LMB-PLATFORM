import type { AdminAlert } from "./adminAlerts";
import { aboutAlert, AREA_WORDS, areaStates, backWords, type AboutRow, type AlertFacts, type Area } from "./alertPage";
import { canHide, hideWords } from "./alertHides";
import { ACTION_LABEL, runAlert, type AlertWays } from "./alertWays";
import { MONEY_SIGN } from "./moneySign";
import { usePhotoFinder } from "./productPhotos";
import { useShopWords } from "./shopWords";
import { Blocks, Check, ChevronRight, CreditCard, DatabaseBackup, EyeOff, FileText, Globe, Mail, Package, ReceiptText, RefreshCw, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { Initials, PhotoStack, RowPic, type BoardTone } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { InkButton, PageActions, SecondaryButton } from "./riso/components";
import { TileMenu } from "./overview/OverviewParts";
import "./alertsPage.css";

// The Alerts page (#alerts; redone 24 December 2026): the most urgent alert first and in colour, the rest under it, each with
// the orders, emails or products it is about, so the fix is one press away. Beside them, what the check looked at, and the
// alerts hidden for now with the day each comes back. Home shows the same alerts among its own jobs (overview/HomePage.tsx)
// with the same button words and the same place to go (alertWays.ts). What the page says is worked out in alertPage.ts.

const ICON: Partial<Record<AdminAlert["action"], LucideIcon>> = {
  retry: RefreshCw, general: DatabaseBackup, backups: DatabaseBackup, notifications: Mail, payments: CreditCard, invoices: FileText, bills: ReceiptText,
  cardAccount: CreditCard, webhook: CreditCard, billing: Wallet, stock: Package, apps: Blocks,
};
const AREA_LOOK: Record<Area, { icon: LucideIcon; tone: BoardTone }> = {
  payments: { icon: CreditCard, tone: "mint" }, orders: { icon: ShoppingCart, tone: "apricot" }, stock: { icon: Package, tone: "sky" },
  emails: { icon: Mail, tone: "lilac" }, backups: { icon: DatabaseBackup, tone: "sky" }, website: { icon: Globe, tone: "lilac" },
};
/** The rows shown under an alert before "and 3 more". */
const ROWS = 4;
const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function AlertsPage({ alerts, hidden, onDismiss, onShow, ways, facts = {}, services = false, checkedAt, checking = false, onCheck, onOpenProduct, onEmails }: {
  /** The alerts still showing (`visibleAlerts`), most urgent first. */
  alerts: AdminAlert[];
  /** The ones hidden for now, and when each comes back. */
  hidden: Array<{ alert: AdminAlert; until: number }>;
  onDismiss: (a: AdminAlert) => void;
  onShow: (a: AdminAlert) => void;
  ways: AlertWays;
  facts?: AlertFacts;
  /** A shop that sells no products has no stock to check. */
  services?: boolean;
  checkedAt?: number | null; checking?: boolean; onCheck?: () => void;
  onOpenProduct?: (id: string) => void;
  /** Settings › Emails, where the owner picks which alerts are also emailed. */
  onEmails?: () => void;
}) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  // Nothing has been read yet: the page says so rather than "All clear".
  const waiting = checkedAt === null && !alerts.length;

  const row = (r: AboutRow) => {
    const open = r.orderId ? () => ways.onOpenOrder(r.orderId!) : r.bookId && onOpenProduct ? () => onOpenProduct(r.bookId!) : undefined;
    const inside = (
      <>
        {r.items ? <PhotoStack items={r.items.map((i) => ({ src: photoOf(i), name: i.title }))} size={44} /> : <Initials name={r.person || r.title} size={44} />}
        <span className="al-row-words"><strong>{r.title}</strong><span>{r.note}</span></span>
        {r.amount !== undefined && <b>{money(r.amount)}</b>}
        {open && <ChevronRight size={18} aria-hidden="true" />}
      </>
    );
    return <li key={r.key}>{open ? <button type="button" className="al-row" onClick={open}>{inside}</button> : <div className="al-row">{inside}</div>}</li>;
  };

  return (
    <div className="al-page rp-alerts-page">
      <PageActions>
        {onCheck && <SecondaryButton onClick={onCheck} disabled={checking}>{checking ? "Checking…" : "Check now"}</SecondaryButton>}
        {onEmails && <MoreMenu actions={[{ label: "Choose alert emails", onSelect: onEmails }]} />}
      </PageActions>

      <div className="al-main">
        <ul className="al-list" hidden={!alerts.length} aria-label={`Alerts (${alerts.length})`}>
          {alerts.map((a, i) => {
            const Icon = ICON[a.action] || ShoppingCart, about = aboutAlert(a, facts), label = ACTION_LABEL[a.action] || "Review orders", Button = i ? SecondaryButton : InkButton;
            return (
              <li key={a.id} className="al-card" data-lead={i === 0 || undefined} data-tone={a.tone} role={a.tone === "danger" ? "alert" : undefined}>
                <div className="al-top">
                  <span className="al-pic" aria-hidden="true"><Icon size={i ? 20 : 24} strokeWidth={1.75} /></span>
                  <div className="al-words">
                    {a.tone === "danger" && <span className="al-urgent">Urgent</span>}
                    <h2>{w(a.title)}</h2>
                    {/* The rows below already name each product. */}
                    {!(a.action === "stock" && about.length) && <p>{w(a.detail)}</p>}
                  </div>
                  {canHide(a) && <TileMenu label={`More for ${w(a.title)}`} actions={[{ label: hideWords(a), onSelect: () => onDismiss(a) }]} />}
                </div>
                {about.length > 0 && <ul className="al-rows" aria-label="What it is about">{about.slice(0, ROWS).map(row)}</ul>}
                <div className="al-foot">
                  <Button onClick={() => runAlert(a, ways)}>{label}</Button>
                  {about.length > ROWS && <span>and {about.length - ROWS} more</span>}
                </div>
              </li>
            );
          })}
        </ul>
        {!alerts.length && (
          <section className="al-card al-clear" data-lead="" role="status">
            <span className="al-pic" aria-hidden="true">{waiting ? <RefreshCw size={24} strokeWidth={1.75} /> : <Check size={26} strokeWidth={2} />}</span>
            <h2>{waiting ? "Checking your shop…" : "All clear"}</h2>
            <p>{waiting ? "This takes a few seconds." : "Nothing needs you right now. When something does, it shows here and on the bell."}</p>
          </section>
        )}
      </div>

      <aside className="al-side" aria-label="About these alerts">
        {!waiting && (
          <section className="al-card">
            <h2>What gets checked</h2>
            <ul className="al-areas">
              {areaStates(alerts, hidden.map((h) => h.alert), facts.failed, services).map((x) => (
                <li key={x.id} data-state={x.state}>
                  <RowPic icon={AREA_LOOK[x.id].icon} tone={AREA_LOOK[x.id].tone} />
                  <span><strong>{x.name}</strong><span>{AREA_WORDS[x.state]}</span></span>
                  {x.state === "good" && <Check size={18} aria-hidden="true" />}
                </li>
              ))}
            </ul>
            <p className="al-soft">{checkedAt ? `Last checked at ${new Date(checkedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. ` : ""}It checks by itself every 5 minutes while you're here.</p>
          </section>
        )}
        {hidden.length > 0 && (
          <section className="al-card">
            <h2>Hidden for now</h2>
            <ul className="al-hidden">
              {hidden.map(({ alert: a, until }) => (
                <li key={a.id}>
                  <RowPic icon={EyeOff} />
                  <span><strong>{w(a.title)}</strong><span>{backWords(until)}</span></span>
                  <SecondaryButton size="sm" onClick={() => onShow(a)} aria-label={`Show now: ${w(a.title)}`}>Show now</SecondaryButton>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
