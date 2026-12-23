import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell } from "lucide-react";
import { Dialog, LoadingState, PrimaryButton } from "./riso/components";
import "./alerts.css";
import type { AppUpdate } from "./appUpdates";
import { dateFormat } from "../../shared/dateFormats";
import { lastUpdated, lastUpdatedLine } from "./lastUpdated";
import type { AdminAlert } from "./adminAlerts";

type UpdateLink = AppUpdate["links"][number];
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
export function WhatsNew({ onNavigate, onHistoryOpen, appearance, open: openProp, onOpenChange, alerts = [], onOpenAlerts }: {
  onNavigate: (link: UpdateLink) => void; onHistoryOpen: () => void; appearance: "light" | "dark";
  open?: boolean; onOpenChange?: (open: boolean) => void;
  /** The alerts still showing (urgent first); their count sits on the bell. */
  alerts?: AdminAlert[]; onOpenAlerts?: () => void;
}) {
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
  useEffect(() => { if (open) onHistoryOpen(); }, [open]);
  useEffect(() => {
    if (!open || !latest) return;
    setSeen(latest.id);
    try { localStorage.setItem(SEEN_KEY, latest.id); } catch { /* private window: the dot just comes back */ }
  }, [open, latest]);
  const entry = (update: AppUpdate, index: number) => (
    <article className="rp-update-entry" key={update.id}>
      <time dateTime={update.date}>{friendlyDate(update.date)}</time>
      {index === 0 && <span className="rp-update-new">Latest</span>}
      <h3>{update.title}</h3>
      <p>{update.summary}</p>
      <div className="rp-update-links">
        {update.links.map((link) => <button type="button" key={link.label} onClick={() => navigate(link)}>{link.label} →</button>)}
      </div>
    </article>
  );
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
      title={alerts.length ? "Alerts and what's new" : "What's new"}
      description={alerts.length ? "What needs a look first, then what changed in your admin." : "What changed in your admin, newest first. Each note has a shortcut to try it."}>
      {alerts.length > 0 && (
        <section className="rp-bell-alerts" aria-label="Alerts">
          <ul>
            {alerts.slice(0, 3).map((a) => (
              <li key={a.id} data-tone={a.tone}><strong>{a.title}</strong><span>{a.detail}</span></li>
            ))}
          </ul>
          {onOpenAlerts && (
            <PrimaryButton size="sm" onClick={() => { setOpen(false); onOpenAlerts(); }}>
              {alerts.length > 3 ? `See all ${alerts.length} alerts` : alerts.length === 1 ? "Sort it out" : "Sort them out"}
            </PrimaryButton>
          )}
        </section>
      )}
      {stamp && <p className="rp-update-stamp" title={`Version ${stamp.version}`}>{lastUpdatedLine(stamp)}</p>}
      {open && (notes ? notes.map(entry) : <LoadingState label="Loading what's new…" />)}
    </Dialog>, document.body)}
  </>;
}
