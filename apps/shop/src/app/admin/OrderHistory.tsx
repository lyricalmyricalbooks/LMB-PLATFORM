// What happened to an order: every step, the emails that went out and the shop's own notes, in one list with the newest
// first, open on the order's page (it was folded away until 24 December 2026). Notes are written here.
import { useMemo, useState } from "react";
import { Mail, Package, StickyNote } from "lucide-react";
import { FilterTabs, RowPic } from "./riso/board";
import { SecondaryButton, StatusBadge, TextArea } from "./riso/components";
import { orderHistory, type HistoryKind } from "./orderHistoryRules";
import "./orderHistory.css";

const FIRST = 6;
const PIC = { event: { icon: Package, tone: "sky" }, note: { icon: StickyNote, tone: "lilac" }, email: { icon: Mail, tone: "mint" } } as const;
const at = (ms: number) => (ms ? new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");

export function OrderHistory({ order, emails, emailsFailed, onRetryEmails, noEmails, note, onNote, onAddNote, busy }: {
  order: any; emails: any[] | null; emailsFailed: boolean; onRetryEmails: () => void; /** Why no email is listed. */ noEmails: string;
  note: string; onNote: (words: string) => void; onAddNote: () => void; busy: boolean;
}) {
  const [kind, setKind] = useState<HistoryKind | "all">("all");
  const [all, setAll] = useState(false);
  const story = useMemo(() => orderHistory(order, emails || []), [order, emails]);
  const list = story.filter((h) => kind === "all" || h.kind === kind);
  const count = (k: HistoryKind) => story.filter((h) => h.kind === k).length;
  return (
    <section className="oh" data-print="hide" aria-label="What happened">
      <header>
        <h2>What happened</h2>
        <FilterTabs<HistoryKind | "all"> label="What to show" value={kind} onChange={(k) => { setKind(k); setAll(false); }} tabs={[
          { id: "all", label: "Everything" }, { id: "event", label: "Steps", count: count("event") }, { id: "email", label: "Emails", count: emails ? count("email") : undefined }, { id: "note", label: "Notes", count: count("note") },
        ]} />
      </header>
      <div className="oh-cols">
        <div>
          {emailsFailed && kind !== "note" && kind !== "event" && <p className="oh-soft" role="alert">The emails couldn't be read. <SecondaryButton size="sm" onClick={onRetryEmails}>Try again</SecondaryButton></p>}
          {list.length ? (
            <ol className="oh-list" aria-label="Order history">
              {(all ? list : list.slice(0, FIRST)).map((h) => (
                <li key={h.key}>
                  <RowPic {...PIC[h.kind]} />
                  <div>
                    <p>{h.words}{h.trouble && <> <StatusBadge tone={h.trouble === "Failed" ? "danger" : "warning"}>{h.trouble}</StatusBadge></>}</p>
                    <time dateTime={h.at ? new Date(h.at).toISOString() : undefined}>{at(h.at)}{h.kind === "email" && h.to ? `, to ${h.to}` : ""}</time>
                    {h.why && <p className="oh-soft">{h.why}</p>}
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="oh-soft">{kind === "email" ? (emails === null ? "Looking for the emails…" : noEmails) : kind === "note" ? "No notes yet." : "Nothing recorded yet."}</p>}
          {!all && list.length > FIRST && <SecondaryButton size="sm" onClick={() => setAll(true)}>Show all {list.length}</SecondaryButton>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (note.trim() && !busy) onAddNote(); }}>
          <TextArea rows={3} label="Note for your team" value={note} maxLength={2000} placeholder="Customers never see it" onChange={(e) => onNote(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && note.trim() && !busy) { e.preventDefault(); onAddNote(); } }} />
          <SecondaryButton type="submit" disabled={busy || !note.trim()}>Add note</SecondaryButton>
        </form>
      </div>
    </section>
  );
}
