import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, CalendarPlus, Link2, ListChecks, Mail, MailOpen, Send, Trash2 } from "lucide-react";
import { messagesData, type MessagesCursor } from "./messagesApi";
import { plainError } from "./plainError";
import { adminApi } from "./api";
import { PaymentLinkDialog } from "./PaymentLinkDialog";
import { quoteRequestOf, type QuoteRequest } from "./paymentLinks";
import { useBookingsOn } from "./bookingsApi";
import type { BookAgain } from "./BookingWindows";
import { canBookFrom, noteFromMessage } from "./bookFromMessage";
import {
  ActionMenu, Checkbox, ConfirmDialog, EmptyState, ErrorState, GhostButton, InkButton, LoadingState, PrimaryButton,
  PageActions, SearchField, SecondaryButton, StatusBadge, TextArea, ToastProvider, useRisoToast,
} from "./riso/components";
import { MoreMenu } from "./riso/calm";
import { Bars, Board, BoardTile, Donut, FilterTabs, Initials, ListCard } from "./riso/board";
import "./messages.css";

// Book from a message (plan 4, 3.6): the New booking window, read only when used.
const BookAgainDialog = lazy(() => import("./BookingWindows").then((m) => ({ default: m.BookAgainDialog })));

// Messages sent from the storefront Contact Form section (collection `contactMessages`).
/** "Dec 1, 2026, 8:39 AM", the way an order's date reads, instead of the browser's "12/1/2026, 8:39:32 AM". */
function sentAt(d: Date): string {
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  page?: string;
  /** Sent from a Studio form: its name and each question's answer (blank ones too, in order). */
  form?: string;
  answers?: Array<{ label: string; value: string }>;
  status?: "new" | "emailed" | "read" | "archived" | "replied";
  replies?: Array<{ at: string; body: string; by?: string }>;
  createdAt?: any;
};
export type Filter = "inbox" | "unread" | "replied" | "archived";

const PAGE = 100;
export const isUnread = (m: ContactMessage) => m.status === "new" || m.status === "emailed" || !m.status;
export const hasReplied = (m: ContactMessage) => m.status === "replied" || (Array.isArray(m.replies) && m.replies.length > 0);
const toDate = (v: any): Date | null => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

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

type OrderSummary = { count: number; latestId: string | null; more: boolean };

const DAY = 86_400_000;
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
/** "Today", "Yesterday", "3 days ago". */
function waited(d: Date, now = new Date()): string {
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / DAY);
  return days <= 0 ? "Came in today" : days === 1 ? "Came in yesterday" : `Waiting ${days} days`;
}

function Inbox({ onOpenOrder, onOpenCustomers }: { onOpenOrder?: (id: string) => void; onOpenCustomers?: (email: string) => void }) {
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
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sending, setSending] = useState<string | null>(null);
  const [orders, setOrders] = useState<Record<string, OrderSummary | "loading" | "error">>({});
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
    toast(list.length === 1 ? "Message archived" : `${list.length} messages archived`, {
      actionLabel: "Undo",
      onAction: () => { void setStatuses(before, (m) => before.find((b) => b.id === m.id)?.status || "read"); },
    });
  };

  const lookUpOrders = async (email: string) => {
    const key = email.trim().toLowerCase();
    if (!key || orders[key]) return;
    setOrders((o) => ({ ...o, [key]: "loading" }));
    try {
      const found = await messagesData.ordersFor(key);
      const docs = found.docs.filter((o) => o.isTest !== true);
      const latest = docs.sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))[0];
      setOrders((o) => ({ ...o, [key]: { count: docs.length, latestId: latest?.id || null, more: found.full } }));
    } catch { setOrders((o) => ({ ...o, [key]: "error" })); }
  };

  const toggleOpen = (m: ContactMessage) => {
    const opening = open !== m.id;
    setOpen(opening ? m.id : null);
    if (opening) { lookUpOrders(m.email); if (isUnread(m)) setStatuses([m], "read"); }
  };

  const sendReply = async (m: ContactMessage) => {
    const body = (drafts[m.id] || "").trim();
    if (!body) { toast("Write a reply first.", { tone: "err" }); return; }
    setSending(m.id);
    try {
      const reply = await messagesData.reply(m.id, body);
      setMessages((all) => all.map((x) => (x.id === m.id ? { ...x, status: "replied", replies: [...(x.replies || []), reply] } : x)));
      setDrafts((d) => { const { [m.id]: _, ...rest } = d; return rest; });
      toast(`Reply sent to ${m.email}`, { tone: "ok" });
      loadTotals();
    } catch (e: any) {
      // The server may have sent it before the answer was lost: keep the draft and say so, so it isn't sent twice blindly.
      toast(`${plainError(e, "The reply may not have been sent")} Open the message and check its replies before sending again.`, { tone: "err" });
    }
    finally { setSending(null); }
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
  const list = useMemo(() => filterMessages(messages, filter, q), [messages, filter, q]);
  const unread = totals?.unread ?? loadedCounts.unread;
  const chosen = list.filter((m) => selected.has(m.id));
  const allChosen = list.length > 0 && chosen.length === list.length;
  const first = useMemo(() => waitingLongest(messages), [messages]);
  const week = useMemo(() => lastSevenDays(messages), [messages]);
  const tabCounts: Record<Filter, number | undefined> = {
    inbox: totals ? totals.all - totals.archived : loadedCounts.inbox, unread, replied: hasMore ? undefined : loadedCounts.replied,
    archived: totals?.archived ?? loadedCounts.archived,
  };

  return (
    <div className="rp-stack">
      <PageActions>
        <MoreMenu actions={[
          messages.some(isUnread) && { label: "Mark all read", icon: <MailOpen size={16} aria-hidden />, onSelect: () => void setStatuses(messages.filter(isUnread), (m) => (hasReplied(m) ? "replied" : "read")) },
          list.length > 0 && { label: picking ? "Stop picking" : "Pick several", icon: <ListChecks size={16} aria-hidden />, onSelect: () => { setPicking(!picking); setSelected(new Set()); } },
        ]} />
      </PageActions>
      {!loading && !error && messages.length > 0 && (
        <Board label="Your messages">
          {first ? (
            <BoardTile title="Answer first" aside={toDate(first.createdAt) ? waited(toDate(first.createdAt)!) : undefined} tone="apricot">
              <p className="ms-quote">{first.message}</p>
              <div className="rp-btile-foot ms-first">
                <Initials name={first.name || first.email} plain size={44} />
                <span className="ms-who"><strong>{first.name}</strong>{first.subject || first.form || first.email}</span>
                <InkButton onClick={() => { setFilter("inbox"); setQ(""); if (open !== first.id) toggleOpen(first); window.setTimeout(() => document.getElementById(`message-${first.id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 60); }}>Read & reply</InkButton>
              </div>
            </BoardTile>
          ) : (
            <BoardTile title="Answer first" tone="mint"><p className="rp-btile-big" data-size="words">Every message has been read</p><p className="rp-btile-note">New ones from your website show up here.</p></BoardTile>
          )}
          <BoardTile title="The last seven days" tone="lilac">
            {week.some((d) => d.count) ? <Bars tone="ink" label="Messages each day" bars={week.map((d, i) => ({ key: String(+d.day), value: d.count, strong: i === 6, tip: `${d.day.toLocaleDateString("en-US", { month: "short", day: "numeric" })}: ${d.count}`, axis: d.day.toLocaleDateString("en-US", { weekday: "narrow" }), label: d.count ? String(d.count) : undefined }))} />
              : <p className="rp-btile-empty">No messages this week.</p>}
          </BoardTile>
          <BoardTile title="Answered here" chart="sky"><Donut share={loadedCounts.inbox ? loadedCounts.replied / loadedCounts.inbox : 0} part="Replied" rest="Not yet" /></BoardTile>
        </Board>
      )}
      <ListCard label="Messages" head={<>
        <FilterTabs<Filter> label="Message folder" value={filter} onChange={(f) => { setFilter(f); setSelected(new Set()); }}
          tabs={([["inbox", "Inbox"], ["unread", "Unread"], ["replied", "Replied"], ["archived", "Archived"]] as const).map(([id, label]) => ({ id, label, count: tabCounts[id] }))} />
        <SearchField label="Search messages" placeholder="Name, email or words" value={q} onChange={(e) => setQ(e.target.value)} />
      </>}>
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
              <ul className="ms-list" aria-label="Messages">
                {list.map((m) => {
                  const when = toDate(m.createdAt);
                  const expanded = open === m.id;
                  const panelId = `msg-${m.id}`;
                  const form = formAnswers(m);
                  const ord = orders[m.email.trim().toLowerCase()];
                  return (
                    <li key={m.id} id={`message-${m.id}`} data-unread={isUnread(m) ? "true" : undefined}>
                      <div className="ms-row">
                        {picking ? <input type="checkbox" aria-label={`Select message from ${m.name}`}
                          checked={selected.has(m.id)} onChange={(e) => setSelected((s) => { const n = new Set(s); if (e.target.checked) n.add(m.id); else n.delete(m.id); return n; })} /> : null}
                        <Initials name={m.name || m.email} size={44} />
                        <div className="ms-words">
                          <div className="ms-top">
                            <strong>{m.name || m.email}</strong>
                            {isUnread(m) && <StatusBadge glyph={false} tone="warning">New</StatusBadge>}
                            {hasReplied(m) && <StatusBadge glyph={false} tone="success">Replied</StatusBadge>}
                            {m.status === "archived" && <StatusBadge glyph={false} tone="neutral">Archived</StatusBadge>}
                            {when && <time dateTime={when.toISOString()}>{sentAt(when)}</time>}
                          </div>
                          <h3><button type="button" onClick={() => toggleOpen(m)} aria-expanded={expanded} aria-controls={panelId}>{m.subject || m.form || "Message from your website"}</button></h3>
                          {expanded && form.rows.length > 0 && (
                            <dl className="rp-form-answers" aria-label={`Answers to ${m.form || "the form"}`}>
                              {form.rows.map((a, i) => (
                                <div key={i}><dt>{a.label}</dt><dd>{a.value}</dd></div>
                              ))}
                            </dl>
                          )}
                          {!(expanded && form.messageIsAnswers) && <p className="ms-text" data-open={expanded || undefined}>{m.message}</p>}
                          {expanded && <p className="ms-from">{m.email}{m.phone ? `, ${m.phone}` : ""}{m.form && m.subject ? `, from the form ${m.form}` : ""}{m.page ? `, sent from ${m.page}` : ""}</p>}
                        </div>
                        {/* Calmer admin plan, part 2: Read & reply is the row's one button; the rest sit behind its ⋯. */}
                        <div className="ms-acts">
                          <SecondaryButton size="sm" aria-expanded={expanded} aria-controls={panelId} onClick={() => toggleOpen(m)}>
                            {expanded ? "Close" : hasReplied(m) ? "Open" : "Read & reply"}
                          </SecondaryButton>
                          <ActionMenu label={`More for the message from ${m.name}`} actions={[
                            ...(!isUnread(m) && m.status !== "archived" ? [{ label: "Mark unread", icon: <MailOpen size={16} aria-hidden />, onSelect: () => void setStatuses([m], "new") }] : []),
                            m.status === "archived"
                              ? { label: "Move back to inbox", icon: <ArchiveRestore size={16} aria-hidden />, onSelect: () => void setStatuses([m], restoredStatus(m)) }
                              : { label: "Archive", icon: <Archive size={16} aria-hidden />, onSelect: () => void archive([m]) },
                            { label: "Delete", tone: "danger" as const, icon: <Trash2 size={16} aria-hidden />, onSelect: () => setDeleting([m]) },
                          ]} />
                        </div>
                      </div>
                      {expanded && (
                        <div id={panelId} className="rp-stack ms-panel">
                          {ord && ord !== "loading" && ord !== "error" && ord.count > 0 && (
                            <p className="rp-hint" style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                              <span>{ord.count}{ord.more ? "+" : ""} order{ord.count === 1 ? "" : "s"} from this customer</span>
                              {ord.latestId && onOpenOrder && <GhostButton size="sm" onClick={() => onOpenOrder(ord.latestId!)}>Open latest order</GhostButton>}
                              {onOpenCustomers && <GhostButton size="sm" onClick={() => onOpenCustomers(m.email)}>Open Customers</GhostButton>}
                            </p>
                          )}
                          {(m.replies || []).map((r, i) => (
                            <div key={i} className="ms-reply">
                              <div className="rp-hint">You replied · {sentAt(new Date(r.at))}</div>
                              <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.body}</p>
                            </div>
                          ))}
                          <TextArea label={`Reply to ${m.name}`} rows={4} maxLength={5000} value={drafts[m.id] || ""} disabled={sending === m.id}
                            hint="Sent from the shop's email to the address above; it's saved here with the message. Press Ctrl/⌘ + Enter to send."
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && sending !== m.id && (drafts[m.id] || "").trim()) { e.preventDefault(); void sendReply(m); }
                            }}
                            onChange={(e) => setDrafts((d) => ({ ...d, [m.id]: e.target.value }))} />
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                            <PrimaryButton icon={<Send size={16} aria-hidden />} disabled={sending === m.id || !(drafts[m.id] || "").trim()} onClick={() => sendReply(m)}>
                              {sending === m.id ? "Sending…" : "Send reply"}
                            </PrimaryButton>
                            {bookingsOn && canBookFrom(m) && (
                              <SecondaryButton icon={<CalendarPlus size={16} aria-hidden />} onClick={() => setBookFrom({ id: m.id, again: {
                                serviceId: "", staffId: "", name: m.name || "", email: m.email, phone: m.phone || "",
                                note: noteFromMessage(m), title: `Book ${(m.name || "").trim().split(/\s+/)[0] || "them"} in`, serviceHint: `${m.subject || ""}\n${m.message || ""}`,
                              } })}>
                                Make a booking
                              </SecondaryButton>
                            )}
                            {quoteRequestOf(m) && (
                              <SecondaryButton icon={<Link2 size={16} aria-hidden />} onClick={() => setLinkFrom(quoteRequestOf(m))}>
                                Make a payment link
                              </SecondaryButton>
                            )}
                            <a className="rp-btn rp-btn-secondary" aria-label={`Reply to ${m.name} in your email app`}
                              href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject || "your message"}`)}`}>
                              <Mail size={16} aria-hidden /> Use my email app
                            </a>
                          </div>
                        </div>
                      )}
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
      </ListCard>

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

export default function Messages(props: { onOpenOrder?: (id: string) => void; onOpenCustomers?: (email: string) => void } = {}) {
  return <ToastProvider><Inbox {...props} /></ToastProvider>;
}
