// Stockroom › To-do, drawn by the admin itself (no frame): everything waiting for the owner, grouped, most urgent
// first. The list is the stockroom's own (todo.ts); a line's button opens the page where it gets sorted out.
import { useCallback, useEffect, useMemo, useState } from "react";
import { GROUP_LABELS, SIGNAL_GROUPS, type Signal } from "@stockroom/attention-signals.js";

import { Boxes, CircleDollarSign, Globe, Package, PenLine, Settings2, type LucideIcon } from "lucide-react";
import { usePhotoFinder } from "../productPhotos";
import { Board, BoardTile, FilterTabs, ListCard, Photo, PhotoStack, RankBars, type BoardTone } from "../riso/board";
import { EmptyState, ErrorState, GhostButton, InkButton, LoadingState, SecondaryButton, StatusBadge } from "../riso/components";
import { sellsBooks } from "../sells";
import { useShopSells, useShopWords } from "../shopWords";
import { isRefusal, stockroomApi, type StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./boards.css";
import { buildTodo, fixTarget, readDismissed, sameJobs, TODO_DISMISSED_KEY, type Dismissed } from "./todo";

const TONE = { blocked: "danger", warn: "warning", info: "neutral" } as const;
const TONE_WORD = { blocked: "Now", warn: "Soon", info: "When you can" } as const;
/** Each kind of job: its picture when it isn't about one product, its colour, and its short name beside a bar. */
const GROUP: Record<string, { icon: LucideIcon; tone: BoardTone; short: string }> = {
  orders: { icon: Package, tone: "lilac", short: "Orders" },
  website: { icon: Globe, tone: "lilac", short: "Website" },
  stock: { icon: Boxes, tone: "sky", short: "Stock" },
  money: { icon: CircleDollarSign, tone: "mint", short: "Money" },
  catalogue: { icon: PenLine, tone: "apricot", short: "Missing details" },
  setup: { icon: Settings2, tone: "apricot", short: "Setup" },
};
function JobPicture({ group, size = 48 }: { group: string; size?: number }) {
  const { icon: Icon, tone } = GROUP[group] || GROUP.setup;
  return <span className="sb-jobpic" data-tone={tone} style={{ width: size, height: size }} aria-hidden="true"><Icon size={Math.round(size * 0.44)} /></span>;
}

export function TodoList({ records, dismissed, onDismiss, onRestore, onOpen, isPage }: {
  records: StockroomRecords; dismissed: Dismissed; onDismiss: (...ids: string[]) => void; onRestore: () => void;
  onOpen: (page: string, opts?: { bookId?: string }) => void; isPage: (id: string) => boolean;
}) {
  const w = useShopWords();
  const sells = useShopSells();
  const todo = useMemo(() => buildTodo(records, { words: w, booksShop: sellsBooks(sells), dismissed }), [records, w, sells, dismissed]);
  const [when, setWhen] = useState<"all" | "blocked" | "warn" | "info">("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const photoOf = usePhotoFinder();
  const restore = todo.hidden > 0 && (
    <p className="rp-todo-hidden">{todo.hidden} {todo.hidden === 1 ? "item is" : "items are"} dismissed. <GhostButton onClick={onRestore}>Show again</GhostButton></p>
  );
  if (!todo.total) {
    return <><EmptyState sketch="rows" tone="mint" icon="✅" title="You're all caught up" description={w("Nothing in the stockroom needs you. Anything new shows up here on its own.")} />{restore}</>;
  }
  const titleOf = (signal: Signal) => String(records.books.find((b) => b.id === signal.fix?.bookId)?.title || signal.detail);
  const badge = (signal: Signal) => <StatusBadge glyph={false} tone={TONE[signal.status as keyof typeof TONE] || "neutral"}>{TONE_WORD[signal.status as keyof typeof TONE_WORD] || "To do"}</StatusBadge>;
  const bookOf = (signal: Signal) => signal.fix?.bookId || signal.bookId;
  const picture = (signal: Signal) => (bookOf(signal) ? <Photo src={photoOf({ id: bookOf(signal), title: titleOf(signal) })} name={titleOf(signal)} size={48} /> : <JobPicture group={signal.group} />);
  const go = (signal: Signal) => {
    const target = fixTarget(signal, isPage);
    return target && target.page !== "todo" ? () => onOpen(target.page, target.bookId ? { bookId: target.bookId } : undefined) : null;
  };
  const actions = (signal: Signal, name: string) => {
    const open = go(signal);
    return (
      <div className="rp-todo-actions">
        {open && <SecondaryButton size="sm" onClick={open}>{signal.fix?.label || "Open"}</SecondaryButton>}
        <GhostButton size="sm" onClick={() => onDismiss(signal.id)} aria-label={`Dismiss: ${name}`}>Dismiss</GhostButton>
      </div>
    );
  };
  const row = (signal: Signal) => (
    <li key={signal.id} className="rp-todo-row" data-status={signal.status}>
      {picture(signal)}
      <div className="rp-todo-text">
        <span className="rp-todo-label"><strong>{signal.label}</strong>{badge(signal)}</span>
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
          <PhotoStack size={40} items={signals.map((s) => ({ src: photoOf({ id: bookOf(s), title: titleOf(s) }), name: titleOf(s) }))} />
          <div className="rp-todo-text">
            <span className="rp-todo-label"><strong>{first.label}</strong><span className="rp-todo-count">{w(`${signals.length} books`)}</span>{badge(first)}</span>
            <span className="rp-todo-detail">{names.slice(0, 3).join(", ")}{names.length > 3 ? ` and ${names.length - 3} more` : ""}</span>
          </div>
          <div className="rp-todo-actions">
            <SecondaryButton size="sm" aria-expanded={!!open[key]} aria-label={`${open[key] ? "Hide" : "Show"}: ${first.label}`} onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}>{open[key] ? "Hide" : "Show all"}</SecondaryButton>
            <GhostButton size="sm" onClick={() => onDismiss(...signals.map((s) => s.id))} aria-label={`Dismiss all: ${first.label}`}>Dismiss all</GhostButton>
          </div>
        </div>
        {open[key] && (
          <ul className="rp-todo-sub" aria-label={first.label}>
            {signals.map((signal) => (
              <li key={signal.id} className="rp-todo-row">
                {picture(signal)}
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
  const rank = { blocked: 0, warn: 1 } as Record<string, number>;
  const first = [...todo.signals].sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2))[0];
  const firstGo = go(first);
  const firstBook = bookOf(first);
  const firstPhoto = firstBook ? photoOf({ id: firstBook, title: titleOf(first) }) : "";
  const kinds = SIGNAL_GROUPS.map((group) => ({ group, n: (todo.byGroup[group] || []).length })).filter((g) => g.n).sort((a, b) => b.n - a.n);
  const shown = SIGNAL_GROUPS.map((group) => ({ group, items: (todo.byGroup[group] || []).filter((s) => when === "all" || s.status === when) })).filter((g) => g.items.length);
  return (
    <div className="rp-todo">
      <Board label="What to do first">
        <BoardTile title="Do this first" tone="apricot" media={firstBook ? <Photo src={firstPhoto} name={titleOf(first)} /> : undefined}>
          <p className="rp-btile-big" data-size="words">{first.label}</p>
          <p className="rp-btile-line">{firstBook && !first.detail.includes(titleOf(first)) ? `${titleOf(first)}. ` : ""}{first.detail}</p>
          {firstGo && <div className="rp-btile-foot"><InkButton onClick={firstGo}>{first.fix?.label || "Open"}</InkButton></div>}
        </BoardTile>
        <BoardTile title="What it's about">
          <RankBars label="Jobs of each kind" rows={kinds.slice(0, 5).map(({ group, n }) => ({ key: group, name: GROUP[group]?.short || group, value: n, text: String(n), tone: GROUP[group]?.tone }))} />
        </BoardTile>
      </Board>
      <ListCard label="Everything to do" head={
        <FilterTabs label="How soon" value={when} onChange={setWhen} tabs={[
          { id: "all", label: "All", count: todo.total },
          { id: "blocked", label: "Now", count: count("blocked") },
          { id: "warn", label: "Soon", count: count("warn") },
          { id: "info", label: "When you can", count: count("info") },
        ]} />}>
        {shown.map(({ group, items }) => (
          <section key={group} className="sb-group" aria-labelledby={`todo-${group}`}>
            <h2 id={`todo-${group}`}>{w(GROUP_LABELS[group] || group)}</h2>
            <ul className="rp-todo-list">{sameJobs(items).map(job)}</ul>
          </section>
        ))}
        {!shown.length && <EmptyState inline icon="✅" title="Nothing here" description="Pick another filter to see the rest of your list." />}
      </ListCard>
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
