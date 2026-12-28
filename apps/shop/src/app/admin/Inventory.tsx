import { saveCsv } from "./xlsxWriter";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { handOver, useHandOver } from "./helper/handOver";
import { Download, History, Minus, PackagePlus, Pencil, Plus } from "lucide-react";
import { combinedAdmin } from "./combined";
import { adminApi } from "./api";
import { copyWord, useShopWords } from "./shopWords";
import { wholeShares } from "./wholeShares";
import { getOrdersCached } from "./ordersCache";
import { inventoryApi, type InventoryLogEntry } from "./inventoryApi";
import { CountStock, type CountItem } from "./CountStock";
import { inventoryLinkApi } from "./inventoryLinkApi";
import { isStockLinked, type InventoryLinks } from "./inventoryLink";
import { smallPhotoUrl } from "../features/site/photoSources";
import { hasStockroom } from "../../lib/shopProfile";
import {
  buildInventory, inventoryToCsv, isSitting, lastsWords, lowStockThreshold, parseCost, parseReceive, parseStock,
  waitingReaders, wakesRestockEmails, ADJUST_REASONS, STATUS_LABELS,
  type AdjustReason, type InventoryRow, type StockChange, type StockStatus,
} from "./inventoryInsights";
import {
  ActionMenu, Checkbox, DataTable, Dialog, Drawer, EmptyState, ErrorState, GhostButton, IconButton, LoadingState,
  PageActions, Pagination, PrimaryButton, SearchField, SecondaryButton, SelectField, StatusBadge, TextField,
  ToastProvider, useRisoToast, type BadgeTone, type Column,
} from "./riso/components";
import { MONEY_SIGN } from "./moneySign";
import { MoreMenu, NotesLine } from "./riso/calm";
import { Board, BoardTile, FilterTabs, ListCard, PartBar, Photo, RankBars, TileList, TileRow } from "./riso/board";
import "./stockroom/boards.css";
import { shopMoment } from "./shopMoments";
import { GoToProducts } from "./GoToProducts";
import { AmountInput } from "./riso/AmountInput";

const TONE: Record<StockStatus, BadgeTone> = {
  out: "danger", low: "warning", reprint: "info", ok: "success", digital: "neutral", untracked: "neutral", bundle: "primary", giftCard: "neutral",
};
/** Phone rows say a status as glyph + word, like the badges do. */
const GLYPH: Partial<Record<BadgeTone, string>> = { danger: "✕", warning: "⚠", success: "✓", info: "◷" };
const PAGE_SIZE = 25;
type Tab = "all" | "sitting" | "out" | "low" | "reprint" | "ok" | "digital" | "untracked" | "other";
const TAB_LABELS: [Tab, string][] = [
  ["all", "Everything"], ["out", "Out of stock"], ["low", "Low stock"], ["reprint", "Reprint soon"], ["ok", "In stock"], ["sitting", "Not selling"],
  ["digital", "Digital"], ["untracked", "Not tracked"], ["other", "Box sets & gift cards"],
];
const inTab = (r: InventoryRow, t: Tab) => t === "all" || (t === "sitting" ? isSitting(r) : t === "other" ? r.status === "bundle" || r.status === "giftCard" : r.status === t);
const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** In a tile, where cents say nothing. */
const round = (n: number) => `${MONEY_SIGN}${Math.round(n).toLocaleString("en-US")}`;

/** Non-destructive yes/no question (the Riso ConfirmDialog is styled for deleting). */
function useAsk() {
  const [state, setState] = useState<null | { title: string; message: string; confirmLabel: string; resolve: (v: boolean) => void }>(null);
  const ask = useCallback((o: { title: string; message: string; confirmLabel: string }) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const done = (v: boolean) => { state?.resolve(v); setState(null); };
  const node = (
    <Dialog open={!!state} onClose={() => done(false)} title={state?.title || ""}
      footer={<><SecondaryButton data-autofocus onClick={() => done(false)}>Cancel</SecondaryButton><PrimaryButton onClick={() => done(true)}>{state?.confirmLabel}</PrimaryButton></>}>
      <p className="rp-card-desc" style={{ margin: 0, fontSize: "var(--rp-text-base)" }}>{state?.message}</p>
    </Dialog>
  );
  return [ask, node] as const;
}

const rowName = (r: InventoryRow) => (r.edition ? `${r.title} (${r.edition})` : r.title);
const PHONE_MQ = "(max-width: 767px)";
/** A small cover for a phone row: the book's first photo (its smallest good copy), else its cover image. */
const rowCoverUrl = (r: InventoryRow): string => {
  const first = r.book?.photos?.[0];
  return (typeof first === "string" ? first : smallPhotoUrl(first, 80)) || (typeof r.book?.coverImage === "string" ? r.book.coverImage : "");
};

function InventoryPage({ onEditBook }: InventoryProps) {
  const toast = useRisoToast();
  const w = useShopWords();
  const [ask, askNode] = useAsk();
  const [books, setBooks] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [costs, setCosts] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // Parts of the page that fell back to defaults because they couldn't be read (low-stock line, cost prices, stockroom links).
  const [partial, setPartial] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  // Phones (concept A): the table becomes a sheet of rows with a − / count / + stepper.
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(PHONE_MQ).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_MQ);
    const on = () => setPhone(!!mq?.matches);
    mq?.addEventListener?.("change", on);
    return () => mq?.removeEventListener?.("change", on);
  }, []);
  // With a stockroom, matched books are counted there and their stock history names it.
  const stockroom = hasStockroom();
  const [q, setQ] = useState("");
  const [threshold, setThreshold] = useState(5);
  const [thresholdDraft, setThresholdDraft] = useState("5");
  const [showHidden, setShowHidden] = useState(false);
  const [reason, setReason] = useState<AdjustReason>("Count correction");
  // Other asks what happened (Julian, 26 November 2026: "always have the other option"); it goes in the stock history.
  const [reasonNote, setReasonNote] = useState("");
  const noteFor = (why: AdjustReason) => (why === "Other" && reasonNote.trim() ? { note: reasonNote.trim().slice(0, 200) } : {});
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [receiving, setReceiving] = useState(false);
  // v4 Count stock: its own page (expected / counted / difference), opened from the header.
  const [counting, setCounting] = useState(false);
  useHandOver("count", () => setCounting(true));
  const [receive, setReceive] = useState<Record<string, string>>({});
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [bulkSaving, setBulkSaving] = useState(false);
  const [historyFor, setHistoryFor] = useState<InventoryRow | null>(null);
  const [history, setHistory] = useState<InventoryLogEntry[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  // Books matched to the stockroom are counted there; their stock is read-only here.
  const [links, setLinks] = useState<InventoryLinks>({});
  // Rows (and the bulk save) already being saved: a fast second click must not apply the change twice.
  const inFlight = useRef<Set<string>>(new Set());
  const bulkInFlight = useRef(false);
  const linked = (r: InventoryRow) => r.kind === "stock" && isStockLinked(links, r.bookId, r.variantId);

  const load = async () => {
    setFailed(false); setLoading(true);
    const missed: string[] = [];
    const orEmpty = (label: string) => (e: unknown) => { console.error(e); missed.push(label); return {} as any; };
    try {
      const [b, o, s, c, l] = await Promise.all([
        adminApi.getAllBooks(), getOrdersCached(),
        inventoryApi.lowStockSetting().catch(orEmpty("the saved low-stock line")), inventoryApi.costs().catch(orEmpty("cost prices")),
        inventoryLinkApi.links().catch(orEmpty("which books the stockroom counts")),
      ]);
      setPartial(missed);
      setBooks(b); setLinks(l); setOrders(o.filter((x: any) => x.paymentStatus === "paid" && x.isTest !== true));
      setSettings(s); setCosts(c);
      const t = lowStockThreshold(s); setThreshold(t); setThresholdDraft(String(t));
    } catch (e) { console.error(e); setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const everything = useMemo(() => buildInventory(books, orders, threshold), [books, orders, threshold]);
  const all = useMemo(() => everything.filter((r) => showHidden || (!r.archived && !r.draft)), [everything, showHidden]);
  const hiddenCount = everything.length - everything.filter((r) => !r.archived && !r.draft).length;
  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: all.length, sitting: 0, out: 0, low: 0, reprint: 0, ok: 0, digital: 0, untracked: 0, other: 0 };
    all.forEach((r) => (["sitting", "out", "low", "reprint", "ok", "digital", "untracked", "other"] as Tab[]).forEach((t) => { if (inTab(r, t)) c[t]++; }));
    return c;
  }, [all]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const order = (r: InventoryRow) => (r.editable ? 0 : 1);
    return all.filter((r) => inTab(r, tab) && (!s || `${r.title} ${r.edition} ${r.shelfLocation} ${r.sku}`.toLowerCase().includes(s)))
      .sort((a, b) => order(a) - order(b) || a.stock - b.stock || a.title.localeCompare(b.title));
  }, [all, tab, q]);
  // The top of the page counts what stands on the shelf: the rows with a number of their own.
  const shelf = useMemo(() => all.filter((r) => r.kind === "stock"), [all]);
  const onShelf = useMemo(() => shelf.reduce((t, r) => ({ copies: t.copies + Math.max(0, r.stock), value: t.value + (Number(r.value) || 0) }), { copies: 0, value: 0 }), [shelf]);
  const lowest = useMemo(() => shelf.filter((r) => r.status === "out" || r.status === "low" || r.status === "reprint").sort((a, b) => a.stock - b.stock || b.sold30 - a.sold30).slice(0, 3), [shelf]);
  const richest = useMemo(() => shelf.filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 4), [shelf]);
  const levels = useMemo(() => {
    const n = (...of: StockStatus[]) => shelf.filter((r) => of.includes(r.status)).length;
    return [{ name: "In stock", n: n("ok"), look: "ink" as const }, { name: "Running low", n: n("low", "reprint"), look: "accent" as const }, { name: "None left", n: n("out"), look: "soft" as const }];
  }, [shelf]);
  useEffect(() => setPage(1), [tab, q, threshold, showHidden]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = receiving ? rows : rows.slice((Math.min(page, pageCount) - 1) * PAGE_SIZE, Math.min(page, pageCount) * PAGE_SIZE);

  const clearDraft = (id: string) => setDrafts((d) => { const { [id]: _, ...rest } = d; return rest; });
  const applyLocal = (r: InventoryRow, to: number) => setBooks((bs) => bs.map((b) => {
    if (b.id !== r.bookId) return b;
    if (!r.variantId) return { ...b, stockLevel: to };
    return { ...b, variants: (b.variants || []).map((v: any) => (v?.id === r.variantId ? { ...v, stock: to, stockLevel: to } : v)) };
  }));

  /** Readers who will be emailed if this row goes 0 → >0; asks first. false = the owner cancelled. */
  const confirmRestockEmails = async (items: Array<{ row: InventoryRow; from: number; to: number }>) => {
    const waking = items.filter((i) => wakesRestockEmails(i.row.book, i.from, i.to));
    if (!waking.length) return true;
    let readers = 0;
    try {
      for (const bookId of [...new Set(waking.map((item) => item.row.bookId))]) {
        const alerts = await inventoryApi.stockAlerts(bookId);
        waking.filter((item) => item.row.bookId === bookId).forEach((item) => { readers += waitingReaders(alerts, item.row.variantId); });
      }
    } catch { return ask({ title: "Back in stock", confirmLabel: "Save anyway", message: w("Readers who asked to hear when this is back in stock may be emailed. Their sign-ups couldn't be checked just now.") }); }
    if (!readers) return true;
    return ask({
      title: w("Readers will be emailed"), confirmLabel: "Save and email them",
      message: `${readers} ${w(readers === 1 ? "reader is" : "readers are")} waiting for ${waking.length === 1 ? rowName(waking[0].row) : w("these books")} and will be emailed that ${waking.length === 1 ? "it's" : "they're"} back in stock.`,
    });
  };

  /** One change through the safe path. Returns the change made, or null. */
  const change = async (r: InventoryRow, ch: StockChange, why: AdjustReason, opts: { quiet?: boolean } = {}): Promise<{ from: number; to: number } | null> => {
    if (inFlight.current.has(r.id)) return null;
    inFlight.current.add(r.id);
    setSaving((s) => new Set(s).add(r.id));
    let confirmed = false;
    try {
      const preview = ch.kind === "delta" ? Math.max(0, r.stock + ch.delta) : ch.to;
      if (!(await confirmRestockEmails([{ row: r, from: r.stock, to: preview }]))) return null;
      confirmed = true;
      const meta = { reason: why, title: r.title, edition: r.edition, ...noteFor(why) };
      let res = await inventoryApi.adjustStock(r.bookId, r.variantId, ch, meta);
      if (!res.ok && res.reason === "conflict" && ch.kind === "set") {
        const go = await ask({
          title: "Stock changed since you opened the page", confirmLabel: `Set to ${ch.to}`,
          message: `This changed to ${res.live} since you opened the page (a sale?) — set it to ${ch.to} anyway?`,
        });
        if (!go) { applyLocal(r, res.live ?? r.stock); return null; }
        res = await inventoryApi.adjustStock(r.bookId, r.variantId, ch, { ...meta, force: true });
      }
      if (!res.ok) {
        toast(res.reason === "missing" ? `${rowName(r)} no longer exists. Reload the page.`
          : res.reason === "linked" ? `${rowName(r)} is counted in the stockroom. Change it there; the website follows.`
          : `${rowName(r)} isn't counted, so its stock can't be changed here.`, { tone: "err" });
        return null;
      }
      applyLocal(r, res.to);
      if (!opts.quiet && res.from !== res.to) {
        toast(`${rowName(r)}: ${res.from} → ${res.to}`, {
          actionLabel: "Undo",
          onAction: () => { void undo(r, res as any); },
        });
      }
      return { from: res.from, to: res.to };
    } catch (e) { console.error(e); toast(`Could not update ${rowName(r)}`, { tone: "err" }); return null; }
    finally {
      inFlight.current.delete(r.id);
      setSaving((s) => { const n = new Set(s); n.delete(r.id); return n; });
      if (confirmed) clearDraft(r.id);
    }
  };

  // − / +: with a typed count still in the box, step from that number (one change), else from the saved count.
  const step = (r: InventoryRow, delta: 1 | -1) => {
    const raw = drafts[r.id];
    const typed = raw === undefined ? null : parseStock(raw);
    if (typed !== null) return change(r, { kind: "set", to: Math.max(0, typed + delta), expected: r.stock }, reason);
    return change(r, { kind: "delta", delta }, reason);
  };

  // Undo puts back the difference (not the old absolute number), so a sale since is kept.
  const undo = async (r: InventoryRow, done: { from: number; to: number }) => {
    const res = await inventoryApi.adjustStock(r.bookId, r.variantId, { kind: "delta", delta: done.from - done.to }, { reason: "Undo", title: r.title, edition: r.edition })
      .catch(() => null);
    if (res?.ok) { applyLocal(r, res.to); toast(`${rowName(r)} back to ${res.to}`); } else toast(`Could not undo ${rowName(r)}`, { tone: "err" });
  };

  const commit = (r: InventoryRow) => {
    const raw = drafts[r.id];
    if (raw === undefined) return;
    const n = parseStock(raw);
    if (n === null) { toast("Enter a whole number", { tone: "err" }); clearDraft(r.id); return; }
    if (n === r.stock) { clearDraft(r.id); return; }
    void change(r, { kind: "set", to: n, expected: r.stock }, reason);
  };

  const saveThreshold = async () => {
    const n = parseStock(thresholdDraft);
    if (n === null) { setThresholdDraft(String(threshold)); return; }
    setThreshold(n); setThresholdDraft(String(n));
    if (n === lowStockThreshold(settings)) return;
    try { await inventoryApi.setLowStockThreshold(n); setSettings((s: any) => ({ ...s, inventory: { ...(s.inventory || {}), lowStockThreshold: n } })); toast(`Low-stock line saved: ${n}`); }
    catch { toast("Could not save the low-stock line", { tone: "err" }); }
  };

  const openHistory = async (r: InventoryRow) => {
    setHistoryFor(r); setHistory(null); setHistoryError(false);
    try { setHistory(await inventoryApi.history(r.bookId)); } catch { setHistoryError(true); }
  };

  // Everything typed counts, also for rows a search or a tab is hiding just now.
  const pendingReceive = everything.filter((r) => r.editable && !linked(r) && receive[r.id]?.trim());
  const pendingCosts = Object.entries(costDrafts).filter(([id, v]) => parseCost(v) !== undefined && (parseCost(v) ?? 0) !== (costs[id] ?? 0));
  const saveReceiving = async () => {
    const plans = pendingReceive.map((r) => ({ r, ch: parseReceive(receive[r.id]) }));
    const bad = plans.filter((p) => !p.ch);
    if (bad.length) { toast(`Check ${bad.length === 1 ? rowName(bad[0].r) : `${bad.length} entries`}: type +12, -3 or =40`, { tone: "err" }); return; }
    const badCost = Object.values(costDrafts).filter((v) => parseCost(v) === undefined).length;
    if (badCost) { toast("A cost price isn't a number", { tone: "err" }); return; }
    const items = plans.map(({ r, ch }) => {
      const c = ch!.kind === "set" ? { ...ch!, expected: r.stock } : ch!;
      return { row: r, ch: c, from: r.stock, to: c.kind === "delta" ? Math.max(0, r.stock + c.delta) : c.to };
    });
    if (bulkInFlight.current) return;
    bulkInFlight.current = true;
    setBulkSaving(true);
    try {
      if (!(await confirmRestockEmails(items))) return;
      const out: Record<string, { ok: boolean; text: string }> = {};
      const settled = await Promise.allSettled(items.map(async ({ row, ch }) => {
        const res = await inventoryApi.adjustStock(row.bookId, row.variantId, ch, { reason, title: row.title, edition: row.edition, ...noteFor(reason) });
        if (res.ok) { applyLocal(row, res.to); out[row.id] = { ok: true, text: `${res.from} → ${res.to}` }; }
        else out[row.id] = { ok: false, text: res.reason === "conflict" ? `Changed to ${res.live} meanwhile — not saved` : "Not saved" };
        return res;
      }));
      settled.forEach((s, i) => { if (s.status === "rejected") out[items[i].row.id] = { ok: false, text: "Could not save — try again" }; });
      const costResults = await Promise.allSettled(pendingCosts.map(([id, v]) => inventoryApi.setCost(id, parseCost(v) as number | null).then(() => [id, parseCost(v)] as const)));
      const nextCosts = { ...costs };
      costResults.forEach((c) => { if (c.status === "fulfilled") { const [id, v] = c.value; if (v) nextCosts[id] = v; else delete nextCosts[id]; } });
      setCosts(nextCosts);
      const failedCosts = costResults.filter((c) => c.status === "rejected").length;
      setResults(out);
      setReceive((d) => Object.fromEntries(Object.entries(d).filter(([id]) => !out[id]?.ok)));
      const lostCosts = new Set(pendingCosts.filter((_, i) => costResults[i].status === "rejected").map(([id]) => id));
      setCostDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => lostCosts.has(id))));
      const okCount = Object.values(out).filter((x) => x.ok).length;
      const failCount = Object.values(out).length - okCount;
      toast(`${okCount} saved${failCount ? `, ${failCount} not saved (still filled in)` : ""}${failedCosts ? `, ${failedCosts} cost price(s) not saved` : ""}`, { tone: failCount || failedCosts ? "warn" : "ok" });
    } finally { bulkInFlight.current = false; setBulkSaving(false); }
  };

  const exportCsv = () => {
    if (!rows.length) return toast("Nothing to export", { tone: "err" });
    saveCsv(`inventory-${new Date().toISOString().slice(0, 10)}.csv`, inventoryToCsv(rows));
  };

  const firstRowOfBook = new Set<string>();
  const seen = new Set<string>();
  rows.forEach((r) => { if (!seen.has(r.bookId)) { seen.add(r.bookId); firstRowOfBook.add(r.id); } });

  const stockCell = (r: InventoryRow) => {
    if (r.kind === "bundle") return <span className="rp-hint">Box set: {r.bundleSets === null ? "unlimited" : r.bundleSets} available from parts</span>;
    if (r.kind === "giftCard") return <span className="rp-hint">Gift card — no stock</span>;
    if (r.kind === "digital") return <span className="rp-hint">Digital</span>;
    if (r.kind === "untracked") return <span className="rp-hint" aria-label="Not tracked">—</span>;
    if (linked(r)) return (
      <div>
        <span className="rp-mono" aria-label={`Stock for ${rowName(r)}: ${r.stock}`}>{r.stock}</span>
        <div className="rp-hint">Counted in the stockroom</div>
      </div>
    );
    const busy = saving.has(r.id) || bulkSaving;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <IconButton label={`Decrease stock of ${rowName(r)}`} disabled={busy || r.stock <= 0} onMouseDown={(e) => e.preventDefault()} onClick={() => step(r, -1)}><Minus size={14} aria-hidden /></IconButton>
        <input className="rp-input" style={{ width: 72, textAlign: "right" }} inputMode="numeric" aria-label={`Stock for ${rowName(r)}`}
          value={drafts[r.id] ?? String(r.stock)} disabled={busy}
          onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
          onBlur={() => commit(r)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") clearDraft(r.id); }} />
        <IconButton label={`Increase stock of ${rowName(r)}`} disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => step(r, 1)}><Plus size={14} aria-hidden /></IconButton>
      </div>
    );
  };

  const columns: Column<InventoryRow>[] = [
    { key: "title", header: w("book") === "book" ? "Title" : "Product", lead: true, render: (r) => (
      <div className="iv-name"><Photo src={rowCoverUrl(r)} name={r.title} size={44} /><div style={{ overflowWrap: "anywhere", minWidth: 130 }}>
        {onEditBook
          ? <button type="button" className="rp-row-link"
              onClick={() => onEditBook(r.book)} aria-label={`Edit ${r.title} in ${w("Books")}`}>{r.title}</button>
          : <div className="rp-row-link" style={{ cursor: "default", textDecoration: "none" }}>{r.title}</div>}
        {/* Only the parts the item has, joined by dots; nothing at all (not a lone dash) when it has none. */}
        {(() => {
          const parts: ReactNode[] = [
            [r.edition, r.format].filter(Boolean).join(" · "),
            r.sku && <>Item code <span className="rp-mono">{r.sku}</span></>,
            r.shelfLocation && <>Shelf <span className="rp-mono">{r.shelfLocation}</span></>,
            r.archived && "Archived", r.draft && "Draft", r.backorder && r.editable && "Backorders on",
          ].filter(Boolean);
          return parts.length ? <div className="rp-hint">{parts.map((p, i) => <Fragment key={i}>{i ? " · " : ""}{p}</Fragment>)}</div> : null;
        })()}
      </div></div>
    ) },
    { key: "stock", header: "On hand", render: stockCell },
    { key: "status", header: "Status", render: (r) => <span style={{ whiteSpace: "nowrap" }}><StatusBadge tone={TONE[r.status]}>{STATUS_LABELS[r.status]}</StatusBadge></span> },
    ...(receiving ? [
      { key: "receive", header: "Receive", render: (r: InventoryRow) => linked(r) ? <span className="rp-hint">Receive it in the stockroom</span> : r.editable ? (
        <div>
          <input className="rp-input rp-mono" style={{ width: 84 }} placeholder="+12" aria-label={`Copies received for ${rowName(r)} (+12 adds, -3 removes, =40 sets)`}
            value={receive[r.id] ?? ""} disabled={bulkSaving} onChange={(e) => setReceive((d) => ({ ...d, [r.id]: e.target.value }))} />
          {results[r.id] && <div className="rp-hint" role="status" style={{ color: results[r.id].ok ? "var(--rp-success)" : "var(--rp-danger)" }}>{results[r.id].ok ? "✓ " : "✕ "}{results[r.id].text}</div>}
        </div>) : "—" } as Column<InventoryRow>,
      { key: "cost", header: `Cost / copy (${MONEY_SIGN})`, render: (r: InventoryRow) => firstRowOfBook.has(r.id) && r.kind !== "giftCard" ? (
        <AmountInput className="rp-input rp-mono" style={{ width: 84 }} aria-label={`Cost price per copy for ${r.title}`}
          value={costDrafts[r.bookId] ?? (costs[r.bookId] ? String(costs[r.bookId]) : "")} disabled={bulkSaving}
          onChange={(e) => setCostDrafts((d) => ({ ...d, [r.bookId]: e.target.value }))} />) : "" } as Column<InventoryRow>,
    ] : [
      { key: "sold", header: "Sold in 30 days", numeric: true, render: (r: InventoryRow) => r.sold30 } as Column<InventoryRow>,
      { key: "cover", header: "Should last", render: (r: InventoryRow) => <span className="iv-lasts">{lastsWords(r)}</span> } as Column<InventoryRow>,
      { key: "value", header: "Stock value", numeric: true, render: (r: InventoryRow) => r.kind === "stock" ? (
        <div>{money(r.value)}{costs[r.bookId] ? <div className="rp-hint">{money(r.stock * costs[r.bookId])} at cost</div> : null}</div>) : "—" } as Column<InventoryRow>,
      { key: "history", header: "", render: (r: InventoryRow) => (
        <ActionMenu label={`More for ${rowName(r)}`} actions={[
          { label: "Stock history", icon: <History size={16} aria-hidden />, onSelect: () => openHistory(r) },
          ...(r.kind === "stock" && combinedAdmin() ? [{ label: "Order more", icon: <PackagePlus size={16} aria-hidden />, onSelect: () => { handOver("reorder", { title: r.title, edition: r.edition }); window.location.hash = "#reorder"; } }] : []),
          ...(onEditBook ? [{ label: w("Open the book"), icon: <Pencil size={16} aria-hidden />, onSelect: () => onEditBook(r.book) }] : []),
        ]} />) } as Column<InventoryRow>,
    ]),
  ];

  const emptyList = !all.length ? <EmptyState sketch="rows" title="Nothing to count yet" description={w("Add a book and its stock shows here, with what is running low.")} action={<GoToProducts />} /> : <EmptyState title="No titles match" description={q.trim() ? `Nothing in this tab matches “${q.trim()}”.` : "Nothing is in this tab right now."}
    action={tab !== "all" || q.trim() ? <SecondaryButton onClick={() => { setTab("all"); setQ(""); }}>Show every title</SecondaryButton> : undefined} />;
  const phoneSheet = pageRows.length === 0 ? emptyList : (
    <ul className="inv-sheet" aria-label="Inventory">
      {pageRows.map((r) => {
        const cover = rowCoverUrl(r);
        const meta = [r.edition || r.format, r.sku ? `Item ${r.sku}` : "", r.shelfLocation ? `Shelf ${r.shelfLocation}` : "", r.draft ? "Draft" : "", r.archived ? "Archived" : ""].filter(Boolean).join(" · ");
        const counted = r.kind === "stock";
        return (
          <li key={r.id} className="inv-sheet-row">
            <Photo src={cover} name={r.title} size={48} />
            <span className="inv-sheet-body">
              {onEditBook
                ? <button type="button" className="inv-sheet-title" onClick={() => onEditBook(r.book)} aria-label={`Edit ${r.title} in ${w("Books")}`}>{r.title}</button>
                : <span className="inv-sheet-title">{r.title}</span>}
              <span className="inv-sheet-meta"><span className="inv-sheet-status" data-tone={TONE[r.status]}>{GLYPH[TONE[r.status]] ? <span aria-hidden="true">{GLYPH[TONE[r.status]]} </span> : null}{STATUS_LABELS[r.status]}</span>{meta ? <span className="rp-mono">· {meta}</span> : null}</span>
              {counted && linked(r) ? <span className="inv-sheet-note">Counted in the stockroom</span> : null}
            </span>
            <span className="inv-sheet-stock">{counted && !linked(r) ? stockCell(r) : counted ? <span className="rp-mono inv-sheet-count" aria-label={`Stock for ${rowName(r)}: ${r.stock}`}>{r.stock}</span> : null}</span>
          </li>
        );
      })}
    </ul>
  );

  if (loading) return <LoadingState label="Loading inventory…" />;
  if (failed) return <ErrorState title="Inventory could not be loaded" onRetry={load} />;

  if (counting) {
    const countable = all.filter((r) => r.kind === "stock" && r.editable && !linked(r));
    const byId = new Map(countable.map((r) => [r.id, r]));
    const items: CountItem[] = countable.map((r) => ({ id: r.id, title: r.title, cover: rowCoverUrl(r), expected: r.stock, cost: costs[r.bookId] || undefined,
      codes: r.variantId ? [r.sku, ...["isbn", "barcode"].map((k) => r.book.variants?.find((v: any) => v?.id === r.variantId)?.[k])] : [r.sku, r.book.isbn, r.book.isbn13, r.book.barcode, r.book.upc],
      sub: [r.edition || r.format, r.sku ? `Item ${r.sku}` : "", r.shelfLocation ? `Shelf ${r.shelfLocation}` : ""].filter(Boolean).join(" · ") }));
    const finishCount = async (changes: { id: string; to: number }[]) => {
      const plan = changes.flatMap((c) => { const row = byId.get(c.id); return row ? [{ row, ch: { kind: "set" as const, to: c.to, expected: row.stock }, from: row.stock, to: c.to }] : []; });
      if (!(await confirmRestockEmails(plan))) return null;
      const failedIds: string[] = [];
      const settled = await Promise.allSettled(plan.map(async ({ row, ch }) => {
        const res = await inventoryApi.adjustStock(row.bookId, row.variantId, ch, { reason: "Count correction", title: row.title, edition: row.edition });
        if (res.ok) applyLocal(row, res.to); else failedIds.push(row.id);
      }));
      settled.forEach((r, i) => { if (r.status === "rejected") failedIds.push(plan[i].row.id); });
      const done = plan.length - failedIds.length;
      if (!failedIds.length) toast(done ? `Count finished: ${done} corrected` : "Count finished: everything matched");
      return failedIds;
    };
    return <CountStock items={items} onFinish={finishCount} onClose={() => setCounting(false)} money={money} />;
  }

  return (
    <div className="rp-stack">
      <NotesLine notes={[partial.length > 0 && <span key="partial" role="status">Couldn't load {partial.join(", ")}, so the page uses the usual setting until it loads. <button type="button" onClick={load}>Try again</button></span>]} />
      <div className="rp-stack">
      <PageActions>
          {receiving ? (
            <>
              <GhostButton disabled={bulkSaving} onClick={() => { setReceiving(false); setReceive({}); setCostDrafts({}); setResults({}); }}>Leave receive mode</GhostButton>
              <PrimaryButton disabled={bulkSaving || (!pendingReceive.length && !pendingCosts.length)} onClick={saveReceiving}>
                {bulkSaving ? "Saving…" : `Save all (${pendingReceive.length + pendingCosts.length})`}</PrimaryButton>
            </>
          ) : (
            <>
              <MoreMenu actions={[
                { label: "Receive stock", icon: <PackagePlus size={16} aria-hidden />, onSelect: () => { setReceiving(true); setResults({}); } },
                { label: "Export CSV", icon: <Download size={16} aria-hidden />, onSelect: exportCsv },
              ]} />
              <PrimaryButton onClick={() => setCounting(true)}>Count stock</PrimaryButton>
            </>
          )}
      </PageActions>
      {!receiving && shelf.length > 0 && (
        <Board label="The shelf at a glance">
          <BoardTile title="On your shelf" tone="sky" aside={onShelf.value ? `${round(onShelf.value)} at full price` : undefined}>
            <p className="rp-btile-big">{onShelf.copies.toLocaleString("en-US")} <small>{onShelf.copies === 1 ? (w("book") === "book" ? "copy" : "item") : w("copies")}</small></p>
            <div className="iv-levels">
              <PartBar tall parts={levels.map((l) => ({ key: l.name, name: l.name, value: l.n, look: l.look }))} />
              <dl>{wholeShares(levels.map((l) => l.n), shelf.length).map((pct, i) => levels[i].n ? <div key={levels[i].name} data-look={levels[i].look}><dt>{levels[i].name}</dt><dd>{pct}%</dd></div> : null)}</dl>
            </div>
          </BoardTile>
          {lowest.length ? (
            <BoardTile title="Check these first" tone="apricot">
              <TileList label="Running out">{lowest.map((r) => <TileRow key={r.id} media={<Photo src={rowCoverUrl(r)} name={r.title} size={48} />} name={rowName(r)} note={r.stock <= 0 ? "None left" : `${r.stock} left`} onOpen={() => setQ(r.title)} />)}</TileList>
            </BoardTile>
          ) : (
            <BoardTile title="Check these first" tone="mint"><p className="rp-btile-big" data-size="words">Nothing is running out</p></BoardTile>
          )}
          <BoardTile title="Where your money sits" chart="sky">
            {richest.length ? <RankBars label="Value on the shelf" rows={richest.map((r) => ({ key: r.id, name: rowName(r), value: r.value, text: round(r.value), tone: "sky" }))} /> : <p className="rp-btile-empty">Add prices to see what your shelf is worth.</p>}
          </BoardTile>
        </Board>
      )}
      <ListCard label="Inventory" head={<>
        <FilterTabs<Tab> label="Show" value={tab} onChange={setTab} tabs={TAB_LABELS.filter(([id]) => id === "all" || counts[id] > 0 || id === tab).map(([id, label]) => ({ id, label, count: counts[id] }))} />
        <SearchField label={w("Search titles")} placeholder={w("Title, item code or shelf")} value={q} onChange={(e) => setQ(e.target.value)} />
      </>}>
        {receiving && <p className="rp-hint inv-receive-help">+12 adds, -3 removes, =40 sets. Then Save all.</p>}
        {phone && !receiving ? phoneSheet : <DataTable caption="Inventory" stackOnPhone="fields" columns={columns} rows={pageRows} rowKey={(r) => r.id} empty={emptyList} />}
        {!receiving && rows.length > PAGE_SIZE && <Pagination page={Math.min(page, pageCount)} pageCount={pageCount} onPage={setPage} />}
      </ListCard>
      <div className="rp-hint inv-threshold">
        <SelectField label="Reason for changes" value={reason} onChange={(e) => setReason(e.target.value as AdjustReason)}>
          {ADJUST_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </SelectField>
        {reason === "Other" && (
          <TextField label="What happened?" placeholder="e.g. Given away at an event" maxLength={200} value={reasonNote}
            data-reason-note="" onChange={(e) => setReasonNote(e.target.value)} />
        )}
        <label htmlFor="inv-low-stock-line">Low stock at</label>
        <input id="inv-low-stock-line" className="rp-input" type="number" min={0} inputMode="numeric" style={{ width: 64, textAlign: "right" }}
          value={thresholdDraft} aria-describedby="inv-low-stock-help"
          onChange={(e) => setThresholdDraft(e.target.value)} onBlur={saveThreshold} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
        <span id="inv-low-stock-help">{copyWord(w, Number(thresholdDraft))}, for the whole shop.</span>
        <Checkbox label={`Show drafts & archived (${hiddenCount})`} checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
      </div>
      </div>

      <Drawer open={!!historyFor} onClose={() => setHistoryFor(null)} title={historyFor ? `Stock history · ${historyFor.title}` : "Stock history"}
        description={`Every count change made on this page${stockroom ? " or by the stockroom" : ""}, newest first. Sales and refunds change stock automatically and are listed on their orders.`}>
        {historyError ? <ErrorState description="History could not be loaded." onRetry={() => historyFor && openHistory(historyFor)} />
          : !history ? <LoadingState label="Loading history…" />
          : !history.length ? <EmptyState title="No changes recorded yet" description="Changes made from now on appear here." />
          : (
            <ul className="rp-list" aria-label="Stock changes">
              {history.map((h) => (
                <li key={h.id}>
                  <div style={{ fontWeight: 600 }}>{h.edition ? `${h.edition}: ` : ""}{h.from} → {h.to} <span className="rp-mono">({h.delta > 0 ? "+" : ""}{h.delta})</span></div>
                  <div className="rp-hint">{h.reason}{h.note ? ` — ${h.note}` : ""} · {shopMoment(h.at)}{h.by ? ` · ${h.by}` : ""}</div>
                </li>
              ))}
            </ul>
          )}
      </Drawer>
      {askNode}
    </div>
  );
}

type InventoryProps = {
  onEditBook?: (book: any) => void;
};

export function Inventory(props: InventoryProps = {}) {
  return <ToastProvider><InventoryPage {...props} /></ToastProvider>;
}
