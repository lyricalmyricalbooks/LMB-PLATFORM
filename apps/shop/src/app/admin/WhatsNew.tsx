import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell } from "lucide-react";
import { Dialog } from "./riso/components";
import { APP_UPDATES, type AppUpdate } from "./appUpdates";
import { lastUpdated, lastUpdatedLine } from "./lastUpdated";

type UpdateLink = AppUpdate["links"][number];
const SEEN_KEY = "lm:whats-new-seen";

/** "2026-10-19" → "19 Oct 2026" (the reader's own date style); anything else is shown as written. */
function friendlyDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function seenId(): string {
  try { return localStorage.getItem(SEEN_KEY) || ""; } catch { return ""; }
}

/** A bell in the top bar (a dot while unread); the notes open in a pop-up window. `open`/`onOpenChange` let the phone's More
 *  page open the same window, since the bell is hidden on phones (sidebar redesign, option B, 3 Dec 2026). */
export function WhatsNew({ onNavigate, onHistoryOpen, appearance, open: openProp, onOpenChange }: {
  onNavigate: (link: UpdateLink) => void; onHistoryOpen: () => void; appearance: "light" | "dark";
  open?: boolean; onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (next: boolean) => { setOwnOpen(next); onOpenChange?.(next); };
  const latest = APP_UPDATES[0];
  const stamp = lastUpdated();
  const [unread, setUnread] = useState(() => !!latest && seenId() !== latest.id);
  const navigate = (link: UpdateLink) => { setOpen(false); onNavigate(link); };
  useEffect(() => {
    if (!open) return;
    onHistoryOpen();
    setUnread(false);
    try { if (latest) localStorage.setItem(SEEN_KEY, latest.id); } catch { /* private window: the dot just comes back */ }
  }, [open]);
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
      title={latest ? `What's new: ${latest.title}` : stamp ? lastUpdatedLine(stamp) : "What's new"}
      aria-label={`What's new${unread ? " (new update)" : ""}${latest ? `: ${latest.title}` : ""}`}>
      <Bell size={18} aria-hidden />
      {unread && <span className="rp-news-dot" aria-hidden />}
    </button>
    {createPortal(<Dialog appearance={appearance} open={open} onClose={() => setOpen(false)} title="What's new" description="What changed in your admin, newest first. Each note has a shortcut to try it.">
      {stamp && <p className="rp-update-stamp" title={`Version ${stamp.version}`}>{lastUpdatedLine(stamp)}</p>}
      {APP_UPDATES.map(entry)}
    </Dialog>, document.body)}
  </>;
}
