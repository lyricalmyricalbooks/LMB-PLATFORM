import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, CalendarPlus, Link2, Mail, MailOpen, Send, Trash2 } from "lucide-react";
import { auth } from "../../lib/firebase";
import { messagesData, type MessagesCursor } from "./messagesApi";
import { functionFetch } from "../lib/functionsBase";
import { plainError } from "./plainError";
import { adminApi } from "./api";
import { PaymentLinkDialog } from "./PaymentLinkDialog";
import { quoteRequestOf, type QuoteRequest } from "./paymentLinks";
import { useBookingsOn } from "./bookingsApi";
import type { BookAgain } from "./Bookings";
import { canBookFrom, noteFromMessage } from "./bookFromMessage";
import {
  Checkbox, ConfirmDialog, EmptyState, ErrorState, FilterBar, GhostButton, IconButton, LoadingState, PrimaryButton,
  PageActions, SearchField, SecondaryButton, StatusBadge, Tabs, TextArea, ToastProvider, useRisoToast,
} from "./riso/components";

// Book from a message (plan 4, 3.6): the New booking window, read only when used.
const BookAgainDialog = lazy(() => import("./Bookings").then((m) => ({ default: m.BookAgainDialog })));

// Messages sent from the storefront Contact Form section (collection `contactMessages`).
/** "Dec 1, 2026, 8:39 a.m.", the way an order's date reads, instead of the browser's "12/1/2026, 8:39:32 AM". */
function sentAt(d: Date): string {
  return d.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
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

async function replyCall(messageId: string, body: string) {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  const response = await functionFetch("sendTestEmail", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "replyToMessage", messageId, body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The email service answered ${response.status}. Try again in a moment.`);
  return data.reply as { at: string; body: string; by?: string };
}

// The catalog for a payment link, read once per session (public fields are enough).
let linkBooks: Promise<any[] | null> | null = null;
const loadLinkBooks = () => (linkBooks ||= adminApi.getAllBooks({ includePrivate: false }).catch(() => { linkBooks = null; return null; }));

type OrderSummary = { count: number; latestId: string | null; more: boolean };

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
      const reply = await replyCall(m.id, body);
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
  const tabCounts: Record<Filter, number | undefined> = {
    inbox: totals ? totals.all - totals.archived : loadedCounts.inbox, unread, replied: hasMore ? undefined : loadedCounts.replied,
    archived: totals?.archived ?? loadedCounts.archived,
  };

  return (
    <div className="rp-stack">
      <Tabs<Filter> label="Message folder" value={filter} onChange={(f) => { setFilter(f); setSelected(new Set()); }}
        tabs={([["inbox", "Inbox"], ["unread", "Unread"], ["replied", "Replied"], ["archived", "Archived"]] as const).map(([id, label]) => ({ id, label, count: tabCounts[id] }))} />
      <FilterBar>
        <div className="rp-grow"><SearchField label="Search messages" placeholder="Search name, email or text…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </FilterBar>

      <PageActions>
        <SecondaryButton disabled={!messages.some(isUnread)} onClick={() => setStatuses(messages.filter(isUnread), (m) => (hasReplied(m) ? "replied" : "read"))}>Mark all read</SecondaryButton>
      </PageActions>
      <div className="rp-card rp-msg-card">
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
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "12px 16px", borderBottom: "1px solid var(--rp-border)" }}>
                <Checkbox label={chosen.length ? `${chosen.length} selected` : "Select all"} checked={allChosen}
                  onChange={(e) => setSelected(e.target.checked ? new Set(list.map((m) => m.id)) : new Set())} />
                {chosen.length > 0 && <>
                  {filter !== "archived" && <SecondaryButton size="sm" onClick={async () => { if (await setStatuses(chosen, (m) => (hasReplied(m) ? "replied" : "read"))) setSelected(new Set()); }}>Mark read</SecondaryButton>}
                  {filter === "archived"
                    ? <SecondaryButton size="sm" onClick={async () => { if (await setStatuses(chosen, restoredStatus)) setSelected(new Set()); }}>Move to inbox</SecondaryButton>
                    : <SecondaryButton size="sm" onClick={() => archive(chosen)}>Archive</SecondaryButton>}
                  <GhostButton size="sm" onClick={() => setDeleting(chosen)}>Delete…</GhostButton>
                </>}
              </div>
              <ul className="rp-list" aria-label="Messages">
                {list.map((m) => {
                  const when = toDate(m.createdAt);
                  const expanded = open === m.id;
                  const panelId = `msg-${m.id}`;
                  const form = formAnswers(m);
                  const ord = orders[m.email.trim().toLowerCase()];
                  return (
                    <li key={m.id} data-unread={isUnread(m) ? "true" : undefined}
                      style={isUnread(m) ? { boxShadow: "inset 3px 0 0 var(--rp-primary)" } : undefined}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start", justifyContent: "space-between" }}>
                        <div style={{ display: "flex", gap: 10, minWidth: 0, flex: "1 1 320px" }}>
                          <input type="checkbox" aria-label={`Select message from ${m.name}`} style={{ marginTop: 4 }}
                            checked={selected.has(m.id)} onChange={(e) => setSelected((s) => { const n = new Set(s); if (e.target.checked) n.add(m.id); else n.delete(m.id); return n; })} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="rp-row-meta" style={{ marginBottom: 6 }}>
                              {isUnread(m) && <StatusBadge tone="warning">New</StatusBadge>}
                              {hasReplied(m) && <StatusBadge tone="success">Replied</StatusBadge>}
                              {m.status === "archived" && <StatusBadge tone="neutral">Archived</StatusBadge>}
                              {m.form && <StatusBadge tone="neutral">{`Form: ${m.form}`}</StatusBadge>}
                              {when && <time dateTime={when.toISOString()}>{sentAt(when)}</time>}
                            </div>
                            <h3 style={{ margin: "0 0 4px", fontSize: "var(--rp-text-base)", fontWeight: isUnread(m) ? 700 : 600 }}>
                              <button type="button" className="rp-disclosure" onClick={() => toggleOpen(m)} aria-expanded={expanded} aria-controls={panelId}
                                style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>
                                {m.subject || m.name}
                              </button>
                            </h3>
                            {expanded && form.rows.length > 0 && (
                              <dl className="rp-form-answers" aria-label={`Answers to ${m.form || "the form"}`}>
                                {form.rows.map((a, i) => (
                                  <div key={i}><dt>{a.label}</dt><dd>{a.value}</dd></div>
                                ))}
                              </dl>
                            )}
                            {!(expanded && form.messageIsAnswers) && (
                              <p style={{ margin: "0 0 6px", lineHeight: 1.55, overflowWrap: "anywhere", whiteSpace: expanded ? "pre-wrap" : "normal" }}>
                                {expanded || m.message.length <= 180 ? m.message : `${m.message.slice(0, 180)}…`}
                              </p>
                            )}
                            <p className="rp-hint" style={{ margin: 0 }}>
                              {m.name} · {m.email}{m.phone ? ` · ${m.phone}` : ""}{expanded && m.page ? ` · sent from ${m.page}` : ""}
                            </p>
                          </div>
                        </div>
                        {/* Fixed slots, so every row's buttons line up down the list (a row with no "mark unread" keeps its gap). */}
                        <div style={{ display: "grid", gridTemplateColumns: "minmax(104px, auto) repeat(3, 40px)", gap: 4, alignItems: "center", justifyItems: "end" }}>
                          <SecondaryButton size="sm" aria-expanded={expanded} aria-controls={panelId} onClick={() => toggleOpen(m)} style={{ width: "100%" }}>
                            {expanded ? "Close" : hasReplied(m) ? "Open" : "Read & reply"}
                          </SecondaryButton>
                          {!isUnread(m) && m.status !== "archived"
                            ? <IconButton label={`Mark message from ${m.name} unread`} onClick={() => setStatuses([m], "new")}><MailOpen size={18} aria-hidden /></IconButton>
                            : <span aria-hidden />}
                          {m.status === "archived"
                            ? <IconButton label={`Move message from ${m.name} back to inbox`} onClick={() => setStatuses([m], restoredStatus(m))}><ArchiveRestore size={18} aria-hidden /></IconButton>
                            : <IconButton label={`Archive message from ${m.name}`} onClick={() => archive([m])}><Archive size={18} aria-hidden /></IconButton>}
                          <IconButton tone="danger" label={`Delete message from ${m.name}`} onClick={() => setDeleting([m])}><Trash2 size={18} aria-hidden /></IconButton>
                        </div>
                      </div>
                      {expanded && (
                        <div id={panelId} className="rp-stack" style={{ marginTop: 12, paddingLeft: 30 }}>
                          {ord && ord !== "loading" && ord !== "error" && ord.count > 0 && (
                            <p className="rp-hint" style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                              <span>{ord.count}{ord.more ? "+" : ""} order{ord.count === 1 ? "" : "s"} from this customer</span>
                              {ord.latestId && onOpenOrder && <GhostButton size="sm" onClick={() => onOpenOrder(ord.latestId!)}>Open latest order</GhostButton>}
                              {onOpenCustomers && <GhostButton size="sm" onClick={() => onOpenCustomers(m.email)}>Open Customers</GhostButton>}
                            </p>
                          )}
                          {(m.replies || []).map((r, i) => (
                            <div key={i} className="rp-card" style={{ padding: 12, boxShadow: "none", background: "var(--rp-surface-sunken)" }}>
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
      </div>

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
