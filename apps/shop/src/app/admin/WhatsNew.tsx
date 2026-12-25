import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, Bell, BookOpen, CalendarDays, CreditCard, DatabaseBackup, FileText, Home, Mail, Megaphone, MessageCircle, Package, Palette, ReceiptText, RefreshCw, Search, Settings, ShoppingCart, Users, Wallet, type LucideIcon } from "lucide-react";
import { ActionMenu, Dialog, LoadingState } from "./riso/components";
import { ACTION_LABEL } from "./alertWays";
import { canHide, hideWords } from "./alertHides";
import { useShopWords } from "./shopWords";
import "./alerts.css";
import type { AppUpdate } from "./appUpdates";
import { dateFormat } from "../../shared/dateFormats";
import { lastUpdated, lastUpdatedLine } from "./lastUpdated";
import type { AdminAlert } from "./adminAlerts";

type UpdateLink = AppUpdate["links"][number];
/** Notes shown at a time, and alerts listed before "See all". */
const PAGE = 8, MOST = 5;
const AREA: Record<string, LucideIcon> = {
  design: Palette, catalog: BookOpen, collections: BookOpen, orders: ShoppingCart, overview: Home, bookings: CalendarDays, classes: CalendarDays,
  events: CalendarDays, inventory: Package, customers: Users, discounts: Megaphone, newsletter: Megaphone, channels: Megaphone, helper: MessageCircle, messages: MessageCircle,
};
const ALERT_ICON: Partial<Record<AdminAlert["action"], LucideIcon>> = {
  retry: RefreshCw, general: DatabaseBackup, backups: DatabaseBackup, notifications: Mail, payments: CreditCard, invoices: FileText, bills: ReceiptText,
  cardAccount: CreditCard, webhook: CreditCard, billing: Wallet, stock: Package,
};
const timeWords = (at: number) => dateFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(at));
function dayWords(date: string): string {
  const d = new Date(`${date}T12:00:00`), now = new Date();
  const ago = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime() - d.getTime()) / 864e5);
  return ago === 0 ? "Today" : ago === 1 ? "Yesterday" : friendlyDate(date);
}
const SEEN_KEY = "lm:whats-new-seen";

/** "2026-10-19" → "19 Oct 2026" (the reader's own date style); anything else is shown as written. */
function friendlyDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return isNaN(d.getTime()) ? date : dateFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(d);
}

// Over a thousand notes, more than half of what the admin used to download before its first page: they come on their own,
// once the page is up or the bell is pressed. A failed download (offline) is tried again on the next press.
let notesKept: AppUpdate[] | null = null;
function useNotes(open: boolean): AppUpdate[] | null {
  const [notes, setNotes] = useState(notesKept);
  useEffect(() => {
    if (notes) return;
    let live = true;
    const load = () => { import("./appUpdates").then((m) => { notesKept = m.APP_UPDATES; if (live) setNotes(notesKept); }).catch(() => {}); };
    if (open) { load(); return () => { live = false; }; }
    const timer = window.setTimeout(load, 1500);
    return () => { live = false; window.clearTimeout(timer); };
  }, [open, notes]);
  return notes;
}

function seenId(): string {
  try { return localStorage.getItem(SEEN_KEY) || ""; } catch { return ""; }
}

/** A bell in the top bar (a dot while unread); the notes open in a pop-up window. `open`/`onOpenChange` let the phone's More
 *  page open the same window, since the bell is hidden on phones (sidebar redesign, option B, 3 Dec 2026).
 *  Calmer admin (4 Dec 2026): the bell is the one place for alerts too. It carries their count, and the window starts
 *  with them, so the top bar no longer has a bell and a separate "2 alerts" pill (phones keep the short pill). */
export function WhatsNew({ onNavigate, onHistoryOpen, appearance, open: openProp, onOpenChange, alerts = [], onOpenAlerts, onAlert, onHide, hiddenCount = 0, onShowHidden, checkedAt, checking = false, onCheck }: {
  onNavigate: (link: UpdateLink) => void; onHistoryOpen: () => void; appearance: "light" | "dark";
  open?: boolean; onOpenChange?: (open: boolean) => void;
  /** The alerts still showing (urgent first); their count sits on the bell. */
  alerts?: AdminAlert[]; onOpenAlerts?: () => void;
  /** An alert's own button (alertWays.ts), hiding one for a while, and when the last check finished. */
  onAlert?: (a: AdminAlert) => void; onHide?: (a: AdminAlert) => void; hiddenCount?: number; onShowHidden?: () => void;
  checkedAt?: number | null; checking?: boolean; onCheck?: () => void;
}) {
  const w = useShopWords();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (next: boolean) => { setOwnOpen(next); onOpenChange?.(next); };
  const notes = useNotes(open);
  const latest = notes?.[0];
  const stamp = lastUpdated();
  const [seen, setSeen] = useState(seenId);
  const unread = !open && !!latest && seen !== latest.id;
  const navigate = (link: UpdateLink) => { setOpen(false); onNavigate(link); };
  const urgent = alerts.some((a) => a.tone === "danger");
  const alertWords = `${alerts.length} ${alerts.length === 1 ? "alert" : "alerts"}`;
  // What was unread when the window opened, so the "New" marks stay while it is being read.
  const [seenBefore, setSeenBefore] = useState(seenId);
  const [query, setQuery] = useState("");
  const [shownCount, setShownCount] = useState(PAGE);
  useEffect(() => { if (open) { setSeenBefore(seenId()); setQuery(""); setShownCount(PAGE); } }, [open]);
  useEffect(() => { if (open) onHistoryOpen(); }, [open]);
  useEffect(() => {
    if (!open || !latest) return;
    setSeen(latest.id);
    try { localStorage.setItem(SEEN_KEY, latest.id); } catch { /* private window: the dot just comes back */ }
  }, [open, latest]);
  const fresh = notes ? Math.max(0, notes.findIndex((n) => n.id === seenBefore)) : 0;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = (notes || []).filter((n) => { const text = `${n.title} ${n.summary}`.toLowerCase(); return words.every((q) => text.includes(q)); });
  const page = found.slice(0, shownCount);
  const days = [...new Set(page.map((n) => n.date))];
  const entry = (update: AppUpdate) => {
    const Icon = AREA[update.links[0]?.tab] || Settings;
    return (
      <li className="bw-note" key={update.id}>
        <span className="bw-pic" aria-hidden="true"><Icon size={19} strokeWidth={1.75} /></span>
        <div>
          <h4>{update.title}{notes!.indexOf(update) < fresh && <span className="bw-new">New</span>}</h4>
          <p>{update.summary}</p>
          <div className="bw-links">{update.links.map((link) => <button type="button" key={link.label} onClick={() => navigate(link)}>{link.label}</button>)}</div>
        </div>
      </li>
    );
  };
  return <>
    <button type="button" className="rp-topbar-tool rp-news-bell" onClick={() => setOpen(true)} aria-haspopup="dialog"
      title={alerts.length ? alertWords : latest ? `What's new: ${latest.title}` : stamp ? lastUpdatedLine(stamp) : "What's new"}
      aria-label={alerts.length ? `${alertWords}${urgent ? ", one or more urgent" : ""}, and what's new` : `What's new${unread ? " (new update)" : ""}${latest ? `: ${latest.title}` : ""}`}>
      <Bell size={18} aria-hidden />
      {alerts.length > 0
        ? <span className="rp-bell-count" data-urgent={urgent || undefined} aria-hidden>{alerts.length}</span>
        : unread && <span className="rp-news-dot" aria-hidden />}
    </button>
    {createPortal(<Dialog appearance={appearance} open={open} onClose={() => setOpen(false)}
      title="Alerts and what's new"
      size="lg" mark={null} description="What needs a look first, then what changed in your admin.">
      <section className="bw-part" aria-label="Alerts">
        <header className="bw-head">
          <h3>Needs you</h3>
          <p role="status">{checking ? "Checking now…" : checkedAt ? `Checked at ${timeWords(checkedAt)}` : "Not checked yet"}{onCheck && !checking && <button type="button" onClick={onCheck}>Check again</button>}</p>
        </header>
        {alerts.length > 0 ? (
          <ul className="bw-alerts">
            {alerts.slice(0, MOST).map((a, i) => { const Icon = ALERT_ICON[a.action] || ShoppingCart; return (
              <li key={a.id} data-tone={a.tone}>
                <span className="bw-pic" aria-hidden="true"><Icon size={21} strokeWidth={1.75} /></span>
                <div className="bw-words">{a.tone === "danger" && <span className="bw-urgent">Urgent</span>}<strong>{w(a.title)}</strong><p>{w(a.detail)}</p></div>
                <button type="button" className="bw-go" data-main={i === 0 || undefined} disabled={a.action === "retry" && checking} onClick={() => { if (a.action !== "retry") setOpen(false); onAlert?.(a); }}>{ACTION_LABEL[a.action] || "Review orders"}</button>
                {onHide && canHide(a) && <ActionMenu label={`More for ${w(a.title)}`} actions={[{ label: hideWords(a), onSelect: () => onHide(a) }]} />}
              </li>
            ); })}
          </ul>
        ) : checkedAt ? (
          <div className="bw-clear"><span className="bw-pic" aria-hidden="true"><BadgeCheck size={21} strokeWidth={1.75} /></span>
            <div><strong>{hiddenCount ? "Nothing else needs you" : "Nothing needs you"}</strong><p>{hiddenCount ? "Hidden alerts come back by themselves if the problem is still there." : "Payments, orders, emails, stock and backups all look fine."}</p></div></div>
        ) : <LoadingState label="Checking your shop…" />}
        {((alerts.length > 0 && onOpenAlerts) || hiddenCount > 0) && <p className="bw-foot">
          {alerts.length > 0 && onOpenAlerts && <button type="button" onClick={() => { setOpen(false); onOpenAlerts(); }}>{alerts.length > MOST ? `See all ${alerts.length} alerts` : "See what each one is about"}</button>}
          {hiddenCount > 0 && <span>{hiddenCount} hidden for now <button type="button" onClick={onShowHidden}>Show {hiddenCount === 1 ? "it" : "them"}</button></span>}
        </p>}
      </section>
      <section className="bw-part" aria-label="What's new">
        <header className="bw-head">
          <h3>What's new</h3>
          {fresh > 0 && <p>{fresh} since you last looked</p>}
        </header>
        <label className="bw-find"><Search size={17} aria-hidden /><input type="search" value={query} placeholder="Search everything that's new" aria-label="Search what's new" onChange={(e) => { setQuery(e.target.value); setShownCount(PAGE); }} /></label>
        {open && (notes ? days.map((d) => (
          <div className="bw-day" key={d}>
            <h4 className="bw-date"><time dateTime={d}>{dayWords(d)}</time></h4>
            <ul>{page.filter((n) => n.date === d).map(entry)}</ul>
          </div>
        )) : <LoadingState label="Loading what's new…" />)}
        {notes && !found.length && <p className="bw-none">Nothing here says “{query.trim()}”. Try a shorter word.</p>}
        {found.length > shownCount && <button type="button" className="bw-more" onClick={() => setShownCount((n) => n + PAGE)}>Show older</button>}
        {stamp && <p className="rp-update-stamp bw-stamp" title={`Version ${stamp.version}`}>{lastUpdatedLine(stamp)}</p>}
      </section>
    </Dialog>, document.body)}
  </>;
}
