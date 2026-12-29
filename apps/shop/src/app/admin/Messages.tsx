import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArchiveRestore, CalendarPlus, Check, Link2, ListChecks, Mail, MailOpen, Trash2 } from "lucide-react";
import { messagesData, type MessagesCursor } from "./messagesApi";
import { adminApi } from "./api";
import { PaymentLinkDialog } from "./PaymentLinkDialog";
import { quoteRequestOf, type QuoteRequest } from "./paymentLinks";
import { useBookingsOn } from "./bookingsApi";
import type { BookAgain } from "./BookingWindows";
import { canBookFrom, noteFromMessage } from "./bookFromMessage";
import {
  ActionMenu, Checkbox, ConfirmDialog, EmptyState, ErrorState, GhostButton, LoadingState,
  PageActions, SearchField, SecondaryButton, ToastProvider, useRisoToast,
} from "./riso/components";
import { MoreMenu } from "./riso/calm";
import { Bars, Board, BoardTile, Donut, FilterTabs, Initials, ListCard } from "./riso/board";
import { hasReplied, isUnread, toDate, type ContactMessage } from "./messageState";
import { CustomerBrief, useOrdersOf } from "./customers/CustomerBrief";
import { ReplyBox } from "./messages/ReplyBox";
import "./messages.css";

// Book from a message (plan 4, 3.6): the New booking window, read only when used.
const BookAgainDialog = lazy(() => import("./BookingWindows").then((m) => ({ default: m.BookAgainDialog })));

// Messages sent from the storefront Contact Form section (collection `contactMessages`).
/** "Dec 1, 2026, 8:39 AM", the way an order's date reads, instead of the browser's "12/1/2026, 8:39:32 AM". */
function sentAt(d: Date): string {
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export { hasReplied, isUnread, type ContactMessage } from "./messageState";
export type Filter = "inbox" | "unread" | "replied" | "archived";

const PAGE = 100;

export function filterMessages(list: ContactMessage[], filter: Filter, q: string) {
  const needle = q.trim().toLowerCase();
  return list.filter((m) => {
    if (filter === "archived" ? m.status !== "archived" : m.status === "archived") return false;
    if (filter === "unread" && !isUnread(m)) return false;
    if (filter === "replied" && !hasReplied(m)) return false;
    if (!needle) return true;
    return [m.name, m.email, m.subject, m.form, m.message].some((s) => (s || "").toLowerCase().includes(needle));
  });
}

/** What the list shows: the folder, plus the open message while it is read or answered, so it doesn't vanish from Unread mid-reply. */
export function inFolder(list: ContactMessage[], filter: Filter, q: string, open: string | null) {
  const shown = new Set(filterMessages(list, filter, q).map((m) => m.id));
  if (filter === "unread" && filterMessages(list, "inbox", q).some((m) => m.id === open)) shown.add(open!);
  return list.filter((m) => shown.has(m.id));
}

/** Status a message returns to when it leaves the archive (or after undoing an archive). */
/** A form message's answers to show (blank ones left out), and whether its message is only those answers again. */
export function formAnswers(m: ContactMessage): { rows: Array<{ label: string; value: string }>; messageIsAnswers: boolean } {
  const rows = (Array.isArray(m.answers) ? m.answers : []).filter((a) => a && String(a.value || "").trim());
  return { rows, messageIsAnswers: rows.length > 0 && m.message === rows.map((a) => `${a.label}: ${a.value}`).join("\n") };
}

export const restoredStatus = (m: ContactMessage): ContactMessage["status"] => (hasReplied(m) ? "replied" : "read");

// The catalog for a payment link, read once per session (public fields are enough).
let linkBooks: Promise<any[] | null> | null = null;
const loadLinkBooks = () => (linkBooks ||= adminApi.getAllBooks({ includePrivate: false }).catch(() => { linkBooks = null; return null; }));

/** Messages on each of the last seven days, today last. */
export function lastSevenDays(list: ContactMessage[], now = new Date()): Array<{ day: Date; count: number }> {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 6 + i);
    return { day, count: list.filter((m) => toDate(m.createdAt)?.toDateString() === day.toDateString()).length };
  });
}
/** The message to answer first: the one that has waited longest without a reply. */
export function waitingLongest(list: ContactMessage[]): ContactMessage | null {
  return list.filter((m) => m.status !== "archived" && !hasReplied(m) && isUnread(m))
    .sort((a, b) => (toDate(a.createdAt)?.getTime() || 0) - (toDate(b.createdAt)?.getTime() || 0))[0] || null;
}
/** "7:46 PM" today, "Dec 28" before that. */
const shortWhen = (d: Date, now = new Date()) => (d.toDateString() === now.toDateString() ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }));

function Inbox({ onOpenOrder }: { onOpenOrder?: (id: string) => void }) {
  const toast = useRisoToast();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [cursor, setCursor] = useState<MessagesCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totals, setTotals] = useState<{ all: number; unread: number; archived: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>("inbox");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ContactMessage[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const pane = useRef<HTMLElement>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  // A bulk-price request being turned into a payment link (code plan 21.4).
  const [linkFrom, setLinkFrom] = useState<QuoteRequest | null>(null);
  // Book from a message (plan 4, 3.6): the client being booked in, and the message it came from.
  const [bookFrom, setBookFrom] = useState<{ id: string; again: BookAgain } | null>(null);
  const bookingsOn = useBookingsOn(true);

  const loadTotals = async () => {
    try { setTotals(await messagesData.counts()); } catch { setTotals(null); }
  };

  async function load() {
    setLoading(true); setError(false); setSelected(new Set());
    try {
      const page = await messagesData.page(PAGE, null);
      setMessages(page.messages);
      setCursor(page.cursor);
      setHasMore(page.more);
    } catch { setError(true); } finally { setLoading(false); }
    loadTotals();
  }
  useEffect(() => { load(); }, []);

  const loadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await messagesData.page(PAGE, cursor);
      setMessages((cur) => [...cur, ...page.messages]);
      setCursor(page.cursor || cursor);
      setHasMore(page.more);
    } catch { toast("Could not load more messages.", { tone: "err" }); } finally { setLoadingMore(false); }
  };

  const setStatuses = async (list: ContactMessage[], status: ContactMessage["status"] | ((m: ContactMessage) => ContactMessage["status"])) => {
    const next = (m: ContactMessage) => (typeof status === "function" ? status(m) : status);
    const ids = new Map(list.map((m) => [m.id, next(m)]));
    setMessages((all) => all.map((x) => (ids.has(x.id) ? { ...x, status: ids.get(x.id) } : x)));
    const results = await Promise.allSettled(list.map((m) => messagesData.setStatus(m.id, next(m))));
    const failed = results.filter((r) => r.status === "rejected").length;
    if (failed) { toast(`Could not update ${failed} message${failed === 1 ? "" : "s"}.`, { tone: "err" }); load(); }
    else loadTotals();
    return failed === 0;
  };

  const archive = async (list: ContactMessage[]) => {
    const before = list.map((m) => ({ ...m }));
    if (!(await setStatuses(list, "archived"))) return;
    setSelected(new Set());
    if (list.some((m) => m.id === open)) setOpen(null);
    toast(list.length === 1 ? "Message archived" : `${list.length} messages archived`, {
      actionLabel: "Undo",
      onAction: () => { void setStatuses(before, (m) => before.find((b) => b.id === m.id)?.status || "read"); },
    });
  };

  const openMessage = (m: ContactMessage, move = window.matchMedia?.("(max-width: 900px)").matches) => {
    setOpen(m.id);
    if (isUnread(m)) void setStatuses([m], "read");
    // A phone swaps the list for the message, and "Next" swaps the message: go to its start, for the eye and for a screen reader.
    if (move) requestAnimationFrame(() => { pane.current?.focus({ preventScroll: true }); pane.current?.scrollIntoView?.({ block: "start" }); });
  };
  const backToList = () => {
    const id = open;
    setOpen(null);
    requestAnimationFrame(() => document.getElementById(`message-${id}`)?.focus());
  };

  const replied = (m: ContactMessage, reply: NonNullable<ContactMessage["replies"]>[number]) => {
    setMessages((all) => all.map((x) => (x.id === m.id ? { ...x, status: "replied", replies: [...(x.replies || []), reply] } : x)));
    loadTotals();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const list = deleting;
    setDeleting(null);
    const results = await Promise.allSettled(list.map((m) => messagesData.erase(m.id)));
    const failed = results.filter((r) => r.status === "rejected").length;
    toast(failed ? `Could not delete ${failed} message${failed === 1 ? "" : "s"}.` : list.length === 1 ? "Message deleted" : `${list.length} messages deleted`, { tone: failed ? "err" : undefined });
    load();
  };

  const loadedCounts = useMemo(() => ({
    inbox: messages.filter((m) => m.status !== "archived").length,
    unread: messages.filter(isUnread).length,
    replied: messages.filter((m) => m.status !== "archived" && hasReplied(m)).length,
    archived: messages.filter((m) => m.status === "archived").length,
  }), [messages]);
  const list = useMemo(() => inFolder(messages, filter, q, open).sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0)), [messages, filter, q, open]);
  const first = useMemo(() => waitingLongest(messages), [messages]);
  // Beside the list there is always one open: the one pressed, else the one that has waited longest (still New until it is pressed or answered).
  const current = messages.find((m) => m.id === open && list.includes(m)) || list.find((m) => m.id === first?.id) || list[0] || null;
  const form = current ? formAnswers(current) : null;
  const who = useOrdersOf(current?.email);
  const others = list.filter((m) => m.id !== current?.id && !hasReplied(m) && m.status !== "archived");
  const next = waitingLongest(others) || others[0];
  const unread = totals?.unread ?? loadedCounts.unread;
  const chosen = list.filter((m) => selected.has(m.id));
  const allChosen = list.length > 0 && chosen.length === list.length;
  const week = useMemo(() => lastSevenDays(messages), [messages]);
  const tabCounts: Record<Filter, number | undefined> = {
    inbox: totals ? totals.all - totals.archived : loadedCounts.inbox, unread, replied: hasMore ? undefined : loadedCounts.replied,
    archived: totals?.archived ?? loadedCounts.archived,
  };

  const board = !loading && !error && messages.length > 0 && (
        <Board label="Your messages">
          <BoardTile title="The last seven days" tone="lilac">
            {week.some((d) => d.count) ? <Bars tone="ink" label="Messages each day" bars={week.map((d, i) => ({ key: String(+d.day), value: d.count, strong: i === 6, tip: `${d.day.toLocaleDateString("en-US", { month: "short", day: "numeric" })}: ${d.count}`, axis: d.day.toLocaleDateString("en-US", { weekday: "narrow" }), label: d.count ? String(d.count) : undefined }))} />
              : <p className="rp-btile-empty">No messages this week.</p>}
          </BoardTile>
          <BoardTile title="Answered here" chart="sky"><Donut share={loadedCounts.inbox ? loadedCounts.replied / loadedCounts.inbox : 0} part="Replied" rest="Not yet" /></BoardTile>
        </Board>
      );

  return (
    <div className="rp-stack">
      <PageActions>
        <MoreMenu actions={[
          messages.some(isUnread) && { label: "Mark all read", icon: <MailOpen size={16} aria-hidden />, onSelect: () => void setStatuses(messages.filter(isUnread), (m) => (hasReplied(m) ? "replied" : "read")) },
          list.length > 0 && { label: picking ? "Stop picking" : "Pick several", icon: <ListChecks size={16} aria-hidden />, onSelect: () => { setPicking(!picking); setSelected(new Set()); } },
        ]} />
      </PageActions>
      <ListCard label="Messages" head={<>
        <FilterTabs<Filter> label="Message folder" value={filter} onChange={(f) => { setFilter(f); setOpen(null); setSelected(new Set()); }}
          tabs={([["inbox", "Inbox"], ["unread", "Unread"], ["replied", "Replied"], ["archived", "Archived"]] as const).map(([id, label]) => ({ id, label, count: tabCounts[id] }))} />
        <SearchField label="Search messages" placeholder="Name, email or words" value={q} onChange={(e) => setQ(e.target.value)} />
      </>}>
        <div className="mb" data-open={open && current?.id === open ? "" : undefined} data-one={current ? undefined : ""}><div className="mb-side">
        {loading ? <LoadingState label="Loading messages…" />
          : error ? <ErrorState description="Messages could not be loaded." onRetry={load} />
          : list.length === 0 ? (
            q.trim() ? (
              <EmptyState title="No messages match" description={`Nothing in this folder mentions “${q.trim()}”.`}
                action={<SecondaryButton onClick={() => setQ("")}>Clear search</SecondaryButton>} />
            ) : (
              <EmptyState sketch={filter === "inbox" ? "rows" : undefined} title={filter === "archived" ? "Nothing archived" : filter === "replied" ? "No replies yet" : filter === "unread" ? "All caught up" : "No messages yet"}
                description={filter === "unread" ? "Every message has been opened." : filter === "archived" ? "Archived messages land here. Nothing is deleted when you archive." : "Messages from your website's contact form land here, and in your email."} />
            )
          ) : (
            <>
              {picking && <div className="ms-pick">
                <Checkbox label={chosen.length ? `${chosen.length} selected` : "Select all"} checked={allChosen}
                  onChange={(e) => setSelected(e.target.checked ? new Set(list.map((m) => m.id)) : new Set())} />
                {chosen.length > 0 && <>
                  {filter !== "archived" && <SecondaryButton size="sm" onClick={async () => { if (await setStatuses(chosen, (m) => (hasReplied(m) ? "replied" : "read"))) setSelected(new Set()); }}>Mark read</SecondaryButton>}
                  {filter === "archived"
                    ? <SecondaryButton size="sm" onClick={async () => { if (await setStatuses(chosen, restoredStatus)) setSelected(new Set()); }}>Move to inbox</SecondaryButton>
                    : <SecondaryButton size="sm" onClick={() => archive(chosen)}>Archive</SecondaryButton>}
                  <GhostButton size="sm" onClick={() => setDeleting(chosen)}>Delete…</GhostButton>
                </>}
              </div>}
              <ul className="mb-list" aria-label="Messages">
                {list.map((m) => {
                  const when = toDate(m.createdAt);
                  return (
                    <li key={m.id} data-unread={isUnread(m) ? "true" : undefined}>
                      {picking ? <input type="checkbox" aria-label={`Select message from ${m.name}`}
                        checked={selected.has(m.id)} onChange={(e) => setSelected((s) => { const n = new Set(s); if (e.target.checked) n.add(m.id); else n.delete(m.id); return n; })} /> : null}
                      <button type="button" id={`message-${m.id}`} className="mb-item" aria-current={current?.id === m.id ? "true" : undefined} onClick={() => openMessage(m)}>
                        <Initials name={m.name || m.email} size={40} />
                        <span className="mb-item-words">
                          <span className="mb-item-top"><strong>{m.name || m.email}</strong>{when && <time dateTime={when.toISOString()}>{shortWhen(when)}</time>}</span>
                          <span className="mb-item-subject">{m.subject || m.form || "Message from your website"}</span>
                          <span className="mb-item-text">{m.message}</span>
                        </span>
                        {isUnread(m) ? <span className="mb-dot"><span className="rp-sr-only">New</span></span> : hasReplied(m) ? <Check size={16} className="mb-done" aria-label="Replied" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {hasMore && (
                <div style={{ padding: 16 }}>
                  <SecondaryButton onClick={loadMore} disabled={loadingMore}>{loadingMore ? "Loading…" : "Load older messages"}</SecondaryButton>
                </div>
              )}
            </>
          )}
        </div>
        {current && <section className="mb-pane" ref={pane} tabIndex={-1} key={current.id} aria-label={`Message from ${current.name || current.email}`}>
          <button type="button" className="mb-back rp-link" onClick={backToList}>← All messages</button>
          <header className="mb-head">
            <Initials name={current.name || current.email} size={48} />
            <div><h2>{current.name || current.email}</h2><p>{current.email}{current.phone ? `, ${current.phone}` : ""}</p></div>
            <div className="mb-head-acts">
              {current.status === "archived"
                ? <SecondaryButton size="sm" icon={<ArchiveRestore size={16} aria-hidden />} onClick={() => void setStatuses([current], restoredStatus(current))}>Move back to inbox</SecondaryButton>
                : <SecondaryButton size="sm" icon={<Archive size={16} aria-hidden />} onClick={() => void archive([current])}>Archive</SecondaryButton>}
              <ActionMenu label={`More for the message from ${current.name}`} actions={[
                ...(!isUnread(current) && current.status !== "archived" ? [{ label: "Mark unread", icon: <MailOpen size={16} aria-hidden />, onSelect: () => void setStatuses([current], "new") }] : []),
                { label: "Use my email app", icon: <Mail size={16} aria-hidden />, onSelect: () => { window.location.href = `mailto:${encodeURIComponent(current.email)}?subject=${encodeURIComponent(`Re: ${current.subject || "your message"}`)}`; } },
                { label: "Delete", tone: "danger" as const, icon: <Trash2 size={16} aria-hidden />, onSelect: () => setDeleting([current]) },
              ]} />
            </div>
          </header>
          <div className="mb-body">
            <div className="mb-talk">
              <div className="mb-said">
                <h3>{current.subject || current.form || "Message from your website"}</h3>
                {form!.rows.length > 0 && <dl className="rp-form-answers" aria-label={`Answers to ${current.form || "the form"}`}>{form!.rows.map((a, i) => <div key={i}><dt>{a.label}</dt><dd>{a.value}</dd></div>)}</dl>}
                {!form!.messageIsAnswers && <p>{current.message}</p>}
                <small>{toDate(current.createdAt) ? sentAt(toDate(current.createdAt)!) : ""}{current.form && current.subject ? `, from the form ${current.form}` : ""}{current.page ? `, sent from ${current.page}` : ""}</small>
              </div>
              {(current.replies || []).map((r, i) => <div key={i} className="mb-said" data-you=""><p>{r.body}</p><small>You, {sentAt(new Date(r.at))}</small></div>)}
              {hasReplied(current) && next && <div className="mb-next"><span>Answered.</span><SecondaryButton size="sm" onClick={() => openMessage(next, true)}>Next: {next.name || next.email}</SecondaryButton></div>}
              <ReplyBox message={current} order={who.orders?.[0]} draft={drafts[current.id] || ""} onDraft={(words) => { if (words) setOpen(current.id); setDrafts((d) => ({ ...d, [current.id]: words })); }} onSent={(reply) => replied(current, reply)} more={<>
                {bookingsOn && canBookFrom(current) && (
                  <SecondaryButton icon={<CalendarPlus size={16} aria-hidden />} onClick={() => setBookFrom({ id: current.id, again: {
                    serviceId: "", staffId: "", name: current.name || "", email: current.email, phone: current.phone || "",
                    note: noteFromMessage(current), title: `Book ${(current.name || "").trim().split(/\s+/)[0] || "them"} in`, serviceHint: `${current.subject || ""}\n${current.message || ""}`,
                  } })}>Make a booking</SecondaryButton>
                )}
                {quoteRequestOf(current) && <SecondaryButton icon={<Link2 size={16} aria-hidden />} onClick={() => setLinkFrom(quoteRequestOf(current))}>Make a payment link</SecondaryButton>}
              </>} />
            </div>
            <aside className="ms-who-card" aria-label={`About ${current.name || current.email}`}>
              <CustomerBrief email={current.email} name={current.name} orders={who.orders} full={who.full} onOpenOrder={onOpenOrder} />
            </aside>
          </div>
        </section>}
        </div>
      </ListCard>
      {board}

      {bookFrom && (
        <Suspense fallback={null}>
          <BookAgainDialog initial={bookFrom.again} onClose={() => setBookFrom(null)} onBooked={() => {
            const from = messages.find((x) => x.id === bookFrom.id);
            if (from && isUnread(from)) void setStatuses([from], "read");
          }} />
        </Suspense>
      )}

      <PaymentLinkDialog
        open={!!linkFrom}
        start={linkFrom}
        onClose={() => setLinkFrom(null)}
        loadBooks={loadLinkBooks}
        makeLink={adminApi.makePaymentLink}
        onMade={(orderId) => {
          setLinkFrom(null);
          toast("Payment link made. Copy it or email it from the order.", { tone: "ok" });
          if (onOpenOrder) onOpenOrder(orderId);
        }}
      />

      <ConfirmDialog open={!!deleting} title={deleting && deleting.length > 1 ? `Delete ${deleting.length} messages?` : "Delete this message?"}
        confirmLabel={deleting && deleting.length > 1 ? "Delete messages" : "Delete message"}
        message="This permanently removes them. Archive instead if you may need them later."
        onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </div>
  );
}

export default function Messages(props: { onOpenOrder?: (id: string) => void } = {}) {
  return <ToastProvider><Inbox {...props} /></ToastProvider>;
}
