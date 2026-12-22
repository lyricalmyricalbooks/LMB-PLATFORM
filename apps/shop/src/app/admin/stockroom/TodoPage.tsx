// Stockroom › To-do, drawn by the admin itself (no frame): everything waiting for the owner, grouped, most urgent
// first. The list is the stockroom's own (todo.ts); a line's button opens the page where it gets sorted out.
import { useCallback, useEffect, useMemo, useState } from "react";
import { GROUP_LABELS, SIGNAL_GROUPS, type Signal } from "@stockroom/attention-signals.js";

import { FilterTiles } from "../riso/calm";
import { EmptyState, ErrorState, GhostButton, LoadingState, SectionCard, SecondaryButton, StatusBadge } from "../riso/components";
import { sellsBooks } from "../sells";
import { useShopSells, useShopWords } from "../shopWords";
import { isRefusal, stockroomApi, type StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import { buildTodo, fixTarget, readDismissed, sameJobs, TODO_DISMISSED_KEY, type Dismissed } from "./todo";

const TONE = { blocked: "danger", warn: "warning", info: "neutral" } as const;
const TONE_WORD = { blocked: "Now", warn: "Soon", info: "When you can" } as const;

export function TodoList({ records, dismissed, onDismiss, onRestore, onOpen, isPage }: {
  records: StockroomRecords; dismissed: Dismissed; onDismiss: (...ids: string[]) => void; onRestore: () => void;
  onOpen: (page: string, opts?: { bookId?: string }) => void; isPage: (id: string) => boolean;
}) {
  const w = useShopWords();
  const sells = useShopSells();
  const todo = useMemo(() => buildTodo(records, { words: w, booksShop: sellsBooks(sells), dismissed }), [records, w, sells, dismissed]);
  const [when, setWhen] = useState<"all" | "blocked" | "warn" | "info">("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const restore = todo.hidden > 0 && (
    <p className="rp-todo-hidden">{todo.hidden} {todo.hidden === 1 ? "item is" : "items are"} dismissed. <GhostButton onClick={onRestore}>Show again</GhostButton></p>
  );
  if (!todo.total) {
    return <><EmptyState icon="✅" title="You're all caught up" description={w("Nothing in the stockroom needs you. Anything new shows up here on its own.")} />{restore}</>;
  }
  const titleOf = (signal: Signal) => String(records.books.find((b) => b.id === signal.fix?.bookId)?.title || signal.detail);
  const badge = (signal: Signal) => <StatusBadge glyph={false} tone={TONE[signal.status as keyof typeof TONE] || "neutral"}>{TONE_WORD[signal.status as keyof typeof TONE_WORD] || "To do"}</StatusBadge>;
  const actions = (signal: Signal, name: string) => {
    const target = fixTarget(signal, isPage);
    const page = target?.page ?? null;
    return (
      <div className="rp-todo-actions">
        {page && page !== "todo" && <SecondaryButton onClick={() => onOpen(page, target?.bookId ? { bookId: target.bookId } : undefined)}>{signal.fix?.label || "Open"}</SecondaryButton>}
        <GhostButton onClick={() => onDismiss(signal.id)} aria-label={`Dismiss: ${name}`}>Dismiss</GhostButton>
      </div>
    );
  };
  const row = (signal: Signal) => (
    <li key={signal.id} className="rp-todo-row" data-status={signal.status}>
      <div className="rp-todo-text">
        <span className="rp-todo-label">{badge(signal)}<strong>{signal.label}</strong></span>
        <span className="rp-todo-detail">{signal.detail}</span>
        {!!signal.items?.length && (
          <ul className="rp-todo-items" aria-label={`Details: ${signal.label}`}>
            {signal.items.map((item, i) => <li key={`${i}-${item.label}`}>{item.label}</li>)}
          </ul>
        )}
      </div>
      {actions(signal, signal.label)}
    </li>
  );
  // The same job on several books is one line that opens into its books, not the same sentence over and over.
  const job = (signals: Signal[]) => {
    if (signals.length === 1) return row(signals[0]);
    const [first] = signals;
    const key = `${first.status}|${first.label}`;
    const names = signals.map(titleOf);
    return (
      <li key={key} className="rp-todo-job" data-status={first.status}>
        <div className="rp-todo-row">
          <div className="rp-todo-text">
            <span className="rp-todo-label">{badge(first)}<strong>{first.label}</strong><span className="rp-todo-count">{w(`${signals.length} books`)}</span></span>
            <span className="rp-todo-detail">{names.slice(0, 3).join(", ")}{names.length > 3 ? ` and ${names.length - 3} more` : ""}</span>
          </div>
          <div className="rp-todo-actions">
            <SecondaryButton aria-expanded={!!open[key]} aria-label={`${open[key] ? "Hide" : "Show"}: ${first.label}`} onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}>{open[key] ? "Hide" : "Show all"}</SecondaryButton>
            <GhostButton onClick={() => onDismiss(...signals.map((s) => s.id))} aria-label={`Dismiss all: ${first.label}`}>Dismiss all</GhostButton>
          </div>
        </div>
        {open[key] && (
          <ul className="rp-todo-sub" aria-label={first.label}>
            {signals.map((signal) => (
              <li key={signal.id} className="rp-todo-row">
                <div className="rp-todo-text"><strong>{titleOf(signal)}</strong><span className="rp-todo-detail">{signal.detail}</span></div>
                {actions(signal, `${signal.label}: ${titleOf(signal)}`)}
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };
  const count = (status: string) => todo.signals.filter((s) => s.status === status).length;
  return (
    <div className="rp-todo">
      <FilterTiles label="How soon" value={when} onChange={setWhen} tiles={[
        { id: "all", label: "To do", count: todo.total },
        { id: "blocked", label: "Now", count: count("blocked"), tone: count("blocked") ? "apricot" : undefined },
        { id: "warn", label: "Soon", count: count("warn") },
        { id: "info", label: "When you can", count: count("info") },
      ]} />
      {SIGNAL_GROUPS.map((group) => {
        const items = (todo.byGroup[group] || []).filter((s) => when === "all" || s.status === when);
        if (!items.length) return null;
        return (
          <SectionCard key={group} title={w(GROUP_LABELS[group] || group)} flush>
            <ul className="rp-todo-list">{sameJobs(items).map(job)}</ul>
          </SectionCard>
        );
      })}
      {when !== "all" && !count(when) && <EmptyState icon="✅" title="Nothing here" description="Tap another tile to see the rest of your list." />}
      {restore}
    </div>
  );
}

export function TodoPage({ onOpen, isPage, load = stockroomApi.load }: { onOpen: (page: string, opts?: { bookId?: string }) => void; isPage: (id: string) => boolean; load?: () => Promise<StockroomRecords> }) {
  const [records, setRecords] = useState<StockroomRecords | null>(null);
  const [failed, setFailed] = useState<"" | "refused" | "failed">("");
  const [dismissed, setDismissed] = useState<Dismissed>(readDismissed);
  const read = useCallback(() => {
    setFailed("");
    Promise.resolve().then(load).then(setRecords, (error) => { console.error("Stockroom records could not be read", error); setFailed(isRefusal(error) ? "refused" : "failed"); });
  }, [load]);
  useEffect(read, [read]);
  const save = (next: Dismissed) => {
    setDismissed(next);
    try { if (Object.keys(next).length) localStorage.setItem(TODO_DISMISSED_KEY, JSON.stringify(next)); else localStorage.removeItem(TODO_DISMISSED_KEY); } catch { /* private window: kept for this visit */ }
  };
  // The stockroom's records are open to the shop's owner only: a team member is told so, with nothing to retry.
  if (failed === "refused") return <EmptyState icon="🔒" title="Only the owner can see the to-do list" description="The stockroom's records are kept for the shop's owner. Ask them if you need something from here." />;
  if (failed) return <ErrorState title="The to-do list didn't load" description="Check your connection, then try again." onRetry={read} />;
  if (!records) return <LoadingState label="Loading your to-do list…" />;
  return <TodoList records={records} dismissed={dismissed} onDismiss={(...ids) => save({ ...dismissed, ...Object.fromEntries(ids.map((id) => [id, true])) })} onRestore={() => save({})} onOpen={onOpen} isPage={isPage} />;
}
