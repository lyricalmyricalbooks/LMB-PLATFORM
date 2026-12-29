import { useAdminFeatures } from "./featuresApi";
import { PaymentReview } from "./PaymentReview";
import { LinkedOrders } from "./LinkedOrders";
import { ReturnsQueue } from "./ReturnsQueue";
import { useEffect, useMemo, useRef, useState } from "react";
import { useHandOver } from "./helper/handOver";
import { US_SHOP } from "./moneySign";
import { OrderDetail } from "./OrderDetail";
import { PastOrdersDialog } from "./PastOrdersDialog";
import { PaymentLinkDialog } from "./PaymentLinkDialog";
import { exportOrdersCsv, keptOrders } from "./orderCsv";
import { orderApi } from "../lib/commerce";
import { adminApi } from "./api";
import toast from "react-hot-toast";
import { loadOrderBooks, loadOrderSearchCatalog, patchOrdersCache, refreshOrdersCache } from "./ordersStore";
import { ActionMenu, EmptyState, LoadingState, MetricCard, PageActions, PrimaryButton, SearchField, SecondaryButton, StatusBadge, Toggle, useConfirm } from "./riso/components";
import { guideMarks, NEEDS_ME_QUEUES, rowBooks, rowCover, rowStatus, refundState, stepOrder, deskQueue } from "./ordersDesk";
import { LIST_FILTERS, badgeText, gridCounts, batchOf, printableOf, type BatchKind, gridOrders, itemCount, listOrders, outsideQueue, shipsTo, stationQueue, stationStats, stationStep, type GridSort, type GridTab, type ListFilter } from "./shipStation";
import { batchDispatchFields, listDate, orderMoney, waitedText } from "./orderListHelpers";
import { printPackingBatch, type SlipShop } from "./orderPrint";
import { getCopy } from "../features/site/storeCopy";
import { packingKey, queueOf } from "./fulfillment";
import { labelBatchOf } from "./batchLabels";
import { BatchLabelsDialog } from "./BatchLabelsDialog";
import { orderMatches, type CatalogSearchIndex } from "./orderSearch";
import { MoreMenu } from "./riso/calm";
import { Bars, Board, BoardTile, FilterTabs, ListCard, Photo, PhotoStack, StepTrack, TileList, TileRow, longWord } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import { nextUp, onTheWay, orderContents, orderProgress, rowAct, type RowAct, ordersByDay } from "./orderBoard";
import { useShopSells, useShopWords } from "./shopWords";
import { sellsBooks } from "../../shared/shopSells";
import { foreignOrder } from "./orderLanguage";

const REFRESH_MS = 60 * 1000;
const PAGE = 40;
type Layout = "desk" | "grid";
/** Phones (≤767px) get one list with four tabs: the ship queue, then the covers page's three lists. */
type PhoneTab = "ship" | GridTab;
const PHONE_MQ = "(max-width: 767px)";
/** Covers page, narrowed from the station's "Not in this queue" links. */
type Only = "" | "Awaiting release" | "Unpaid" | "In transit";
const ONLY_LABEL: Record<Exclude<Only, "">, string> = { "Awaiting release": "Pre-orders waiting for release", Unpaid: "Waiting on payment", "In transit": "On the way" };
// Keys typed into a field or inside a dialog are never desk shortcuts.
const typingIn = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el || !el.closest) return false;
  return !!el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role='dialog']");
};

// Orders, design A: the Ship station (the numbered queue on the left, the selected order on the right,
// one order at a time) and the All orders covers page (Open / Completed / All orders). The right side of
// the station IS the full order page (OrderDetail), so payment sync with Stripe, refunds, disputes,
// labels and dispatch all work exactly as before, and finishing an order moves straight to the next one.
const plural = (n: number) => (n === 1 ? "" : "s");
/** Words for the list's bulk steps. */
export const BATCH_WORDS: Record<BatchKind, { button: string; busy: string; none: string; title: (n: number) => string; ask: string; done: (n: number) => string; skipped: (n: number) => string }> = {
  pack: {
    button: "Mark packed", busy: "Packing…", none: "Nothing to pack in the selection", title: (n) => `Pack ${n} order${plural(n)}?`, ask: "",
    done: (n) => `Packed ${n} order${plural(n)}`, skipped: (n) => `${n} not ready to pack (check the address first)`,
  },
  ship: {
    button: "Mark shipped", busy: "Shipping…", none: "Nothing to ship in the selection: only packed orders with a bought label can be marked shipped here",
    title: (n) => `Mark ${n} parcel${plural(n)} shipped?`,
    ask: "Do this once the parcels are with the carrier. Each customer gets their shipping email with tracking. Orders without a label are skipped: open them to add tracking.",
    done: (n) => `Shipped ${n} order${plural(n)}, customers emailed`, skipped: (n) => `${n} skipped (not packed, or no label yet)`,
  },
  deliver: {
    button: "Mark delivered", busy: "Saving…", none: "Nothing on its way in the selection", title: (n) => `Mark ${n} parcel${plural(n)} delivered?`,
    ask: "Do this once the carrier shows them as delivered.",
    done: (n) => `Marked ${n} order${plural(n)} delivered`, skipped: (n) => `${n} not on their way yet`,
  },
};

export function OrdersDesk({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string | null) => void }) {
  const w = useShopWords();
  const goods = !sellsBooks(useShopSells());
  const [orders, setOrders] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Orders always opens on All orders › Open, newest first, as covers (owner's choice, 18 October 2026);
  // a link to one order (/admin#orders/<id>) opens it in the Ship station.
  const [layout, setLayout] = useState<Layout>(() => (selectedId ? "desk" : "grid"));
  const [query, setQuery] = useState("");
  const [gridQuery, setGridQuery] = useState("");
  const [tab, setTab] = useState<GridTab>("open");
  const [only, setOnly] = useState<Only>("");
  const sort: GridSort = "newest";
  const [filter, setFilter] = useState<ListFilter>("all");
  const [makingLink, setMakingLink] = useState(false);
  const linksOff = useAdminFeatures().off.includes("paylinks");
  // "Create order" on Home or in the search box opens the form, not only this list.
  useHandOver("newOrder", () => { if (linksOff) return; setLayout("grid"); setMakingLink(true); });
  // Bring past orders over (plan 23.7), on the page a press lands on, not only in the Table layout (plan 23.22).
  const [bringingPast, setBringingPast] = useState(false);
  const [shown, setShown] = useState(PAGE);
  /** Rows ticked on the list (v4 bulk bar). */
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [packing, setPacking] = useState<BatchKind | null>(null);
  const [labelling, setLabelling] = useState<{ act: any[]; skipped: number } | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const [showTest, setShowTest] = useState(false);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(max-width: 900px)").matches);
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(PHONE_MQ).matches);
  const [phoneTab, setPhoneTab] = useState<PhoneTab>("ship");
  const refreshing = useRef<Promise<void> | null>(null);
  const lastRefresh = useRef(0);
  const [catalog, setCatalog] = useState<CatalogSearchIndex | null>(null);
  // Book covers for the queue and the covers page; until (or unless) the catalog loads, they use the photo saved on the order.
  const [booksById, setBooksById] = useState<Map<string, any> | null>(null);
  useEffect(() => {
    let alive = true;
    loadOrderBooks().then((books) => { if (alive && books) setBooksById(new Map(books.map((b: any) => [String(b.id), b]))); });
    return () => { alive = false; };
  }, []);

  const refresh = () => {
    if (refreshing.current) return refreshing.current;
    lastRefresh.current = Date.now();
    refreshing.current = refreshOrdersCache({ incremental: true })
      .then((data) => { setOrders(data); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => { refreshing.current = null; });
    return refreshing.current;
  };

  useEffect(() => {
    refresh();
    // Every minute while the tab is visible; a hidden tab reads nothing and catches up on return.
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden && Date.now() - lastRefresh.current > REFRESH_MS / 2) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const mq = window.matchMedia?.("(max-width: 900px)");
    const onMq = () => setNarrow(!!mq?.matches);
    mq?.addEventListener?.("change", onMq);
    const pq = window.matchMedia?.(PHONE_MQ);
    const onPq = () => setPhone(!!pq?.matches);
    pq?.addEventListener?.("change", onPq);
    return () => {
      window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible);
      mq?.removeEventListener?.("change", onMq); pq?.removeEventListener?.("change", onPq);
    };
  }, []);

  // ISBNs / SKUs live on the catalog: read it once, the first time someone searches.
  useEffect(() => {
    if (!(query.trim() || gridQuery.trim()) || catalog) return;
    let alive = true;
    loadOrderSearchCatalog().then((c) => { if (alive && c) setCatalog(c); });
    return () => { alive = false; };
  }, [query, gridQuery, catalog]);

  const list = useMemo(() => stationQueue(orders || [], query, showTest, catalog), [orders, query, showTest, catalog]);
  const stats = useMemo(() => stationStats(orders || [], Date.now(), showTest), [orders, showTest]);
  const outside = useMemo(() => outsideQueue(orders || [], showTest), [orders, showTest]);
  const ids = useMemo(() => list.map((o) => o.id), [list]);
  const grid = useMemo(() => {
    const rows = gridOrders(orders || [], only ? "open" : phone && phoneTab !== "ship" ? phoneTab : tab, gridQuery, sort, showTest, catalog);
    return only ? rows.filter((o) => (only === "Unpaid" ? deskQueue(o) === "Unpaid" : queueOf(o) === only)) : rows;
  }, [orders, tab, phone, phoneTab, only, gridQuery, sort, showTest, catalog]);
  // The laptop list: the picked tile, the search box and the Filter menu's choice together (calmer admin, 4 Dec 2026).
  const listed = useMemo(() => {
    const rows = listOrders(orders || [], filter, showTest).filter((o) => orderMatches(o, gridQuery, catalog));
    return only ? rows.filter((o) => (only === "Unpaid" ? deskQueue(o) === "Unpaid" : queueOf(o) === only)) : rows;
  }, [orders, filter, showTest, only, gridQuery, catalog]);
  const listCounts = useMemo(() => Object.fromEntries(LIST_FILTERS.map((f) => [f.id, listOrders(orders || [], f.id, showTest).length])) as Record<ListFilter, number>,
    [orders, showTest]);
  useEffect(() => setShown(PAGE), [tab, phoneTab, only, gridQuery, sort, showTest, filter]);
  // Export CSV: the paid and refunded orders under the pill, test orders never.
  const exportCsv = () => {
    const rows = keptOrders(listed, true);
    if (!rows.length) { toast.error("Nothing to export"); return; }
    orderApi.downloadCsv(`orders-${new Date().toISOString().split("T")[0]}.csv`, exportOrdersCsv(rows, { paidOnly: true }));
    toast.success(`Exported ${rows.length} order${rows.length === 1 ? "" : "s"}`);
  };


  const open = (id: string | null) => onSelect(id);
  // Phones: an order opened from elsewhere (top-bar search, an alert) opens full screen in the station.
  useEffect(() => { if (phone && selectedId && layout !== "desk") setLayout("desk"); }, [phone, selectedId, layout]);

  // Keyboard: j / k next / previous order, "/" search, Escape clears the search.
  const keys = useRef({ ids, selectedId, query });
  keys.current = { ids, selectedId, query };
  useEffect(() => {
    if (layout !== "desk") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const search = document.querySelector<HTMLInputElement>(".od-list-head input[type=search]");
      if (e.key === "Escape" && e.target === search && keys.current.query) { setQuery(""); search?.blur(); return; }
      if (typingIn(e.target) || document.querySelector("[role='dialog']")) return;
      if (e.key === "/") { e.preventDefault(); search?.focus(); return; }
      if (e.key === "Escape" && keys.current.query) { setQuery(""); return; }
      const key = String(e.key || "").toLowerCase();
      if (key === "j" || key === "k") {
        const next = stepOrder(keys.current.ids, keys.current.selectedId, key === "j" ? 1 : -1);
        if (next && next !== keys.current.selectedId) { e.preventDefault(); open(next); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [layout]);

  const pickLayout = (l: Layout) => setLayout(l);
  const showOnly = (o: Exclude<Only, "">) => {
    setOnly(o); setGridQuery("");
    setFilter(o === "Unpaid" ? "unpaid" : o === "In transit" ? "transit" : "unfulfilled");
    if (o !== "Awaiting release" && !phone) setOnly("");
    pickLayout("grid");
  };
  // From the covers page: open the order in the station (it stays open even when it isn't in the queue).
  const openInStation = (id: string) => { pickLayout("desk"); open(id); };
  // The pick list covers every order still to pack, whatever the search box holds.
  const toPack = useMemo(() => stationQueue(orders || [], "", showTest).filter((o) => !o.shipsWith && deskQueue(o) === "Ready to pack"), [orders, showTest]);
  const printPickList = () => { if (toPack.length) void printPackingBatch(toPack, true, { goods }, adminApi.getPackingAdditions, toast.error); };

  // A new owner's first sales are test ones, which the list leaves out: say so instead of "No orders yet".
  const hiddenTests = showTest ? 0 : (orders || []).filter((o) => o?.isTest === true).length;
  const onlyTests = hiddenTests > 0 && hiddenTests === orders?.length;
  const hiddenTestsWords = `${hiddenTests} test ${hiddenTests === 1 ? "order is" : "orders are"} hidden. Real ones show here as soon as customers check out.`;
  // Before opening, an owner clears their rehearsals in one go. The server finds them all, so nothing real is named here.
  const [clearing, setClearing] = useState(false);
  const clearTests = async () => {
    if (!(await confirm({ title: "Delete every test order?", message: "Practice and test orders are removed for good, and any copies they took go back into stock. Real orders are not touched.", confirmLabel: "Delete test orders", tone: "danger" }))) return;
    setClearing(true);
    try {
      const out = await adminApi.clearTestOrders();
      toast.success(`${out.deleted} test ${out.deleted === 1 ? "order" : "orders"} deleted.${out.restocked ? ` ${out.restocked} ${out.restocked === 1 ? "copy" : "copies"} back in stock.` : ""}${out.more ? " There are more: press it again." : ""}`);
      setPicked(new Set());
      setOrders(await refreshOrdersCache());
    } catch (err: any) {
      toast.error(err?.message || "The test orders couldn't be deleted. Try again.");
    } finally {
      setClearing(false);
    }
  };
  const testToggle = <>
    <Toggle label="Show test orders" checked={showTest} onChange={setShowTest} />
    {showTest && (orders || []).some((o) => o?.isTest === true) ? <button type="button" className="od-link" disabled={clearing} onClick={() => void clearTests()}>{clearing ? "Deleting…" : "Delete test orders"}</button> : null}
  </>;
  const loadProblem = failed && orders ? (
    <p className="rp-hint" role="status" style={{ margin: 0, padding: "10px 14px", borderBottom: "1px solid var(--rp-border)" }}>
      Couldn't refresh orders. Showing the last loaded list.{" "}
      <button type="button" className="od-link" onClick={() => refresh()}>Try again</button>
    </p>
  ) : null;
  const notLoaded = failed && !orders ? (
    <div style={{ padding: 20 }}><EmptyState title="Orders didn't load" description="Check the connection and try again." action={<SecondaryButton size="sm" onClick={refresh}>Try again</SecondaryButton>} /></div>
  ) : !orders ? <LoadingState label="Loading orders…" /> : null;


  const header = (
    <header className="rp-stack" style={{ gap: 12 }}>
      <div className="rp-kpi-grid od-figures" aria-label="Ship station today">
        <MetricCard label="To ship" value={orders ? stats.toShip : "–"} footer="Paid, not sent yet" />
        <MetricCard label="Labels today" value={orders ? stats.labelsToday : "–"} footer="Bought since midnight" />
        <MetricCard label="Oldest" value={orders && stats.toShip ? `${stats.oldestDays}d` : "–"} tone={orders && stats.oldestDays > 3 ? "warn" : undefined} footer="Waiting longest" />
      </div>
    </header>
  );

  // The top of the page (23 December 2026): the next order with its photos, the last seven days, the parcels out.
  const photosOf = (o: any) => {
    const lines = (o?.items || []).filter((i: any) => i && !i.promoGift);
    return lines.map((i: any) => ({ src: rowCover({ items: [i] }, booksById), name: String(i.title || i.name || "") }));
  };
  const next = orders ? nextUp(orders, showTest) : null;
  const week = ordersByDay(orders || [], showTest);
  const away = onTheWay(orders || [], showTest);
  const board = (openOrder: (id: string) => void, tools?: React.ReactNode) => !orders || !listCounts.all ? null : (
    <Board label="Orders today">
      {next ? (
        <BoardTile title={next.title} aside={next.waited} tone="apricot"
          media={<>{photosOf(next.order).slice(0, 2).map((p: any, i: number) => <Photo key={i} {...p} />)}</>}>
          <p className="rp-btile-big" data-size="name" data-long={longWord(next.order.customer?.name || "")}>{next.order.customer?.name || "No name"}</p>
          <p className="rp-btile-line">{[orderContents(next.order), shipsTo(next.order)].filter(Boolean).join(", to ").replace(", to Pickup", ", to pick up")}</p>
          <div className="rp-btile-foot">
            <PrimaryButton onClick={() => openOrder(next.order.id)}>{next.button}</PrimaryButton>{tools}
          </div>
        </BoardTile>
      ) : (
        <BoardTile title="Nothing to send" media={<TileArt name="bag" />} tone="mint">
          <p className="rp-btile-big" data-size="words">Every order is packed and on its way</p>
          <p className="rp-btile-foot">New paid orders show up here first.</p>
        </BoardTile>
      )}
      <BoardTile title="Orders this week" chart="mint">
        {week.some((d) => d.count) ? <Bars label="Orders on each of the last seven days" bars={week.map((d, i) => {
          const at = new Date(`${d.day}T12:00:00Z`);
          const say = i === 6 ? "Today" : at.toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" });
          return { key: d.day, value: d.count, label: d.count ? String(d.count) : undefined, strong: i === 6, axis: at.toLocaleDateString(undefined, { weekday: "narrow", timeZone: "UTC" }), tip: `${say}: ${d.count} order${plural(d.count)}` };
        })} /> : <p className="rp-btile-empty">No orders in the last seven days.</p>}
      </BoardTile>
      <BoardTile title="On the way" chart="sky">
        {away.length ? <TileList label="Parcels on their way">{away.slice(0, 3).map(({ order: o, note, late }) => (
          <TileRow key={o.id} media={<Photo {...(photosOf(o)[0] || {})} size={44} />} name={o.customer?.name || "No name"} note={note} warn={late} onOpen={() => openOrder(o.id)} />
        ))}</TileList> : <p className="rp-btile-empty">No parcels out right now. They show here until they arrive.</p>}
      </BoardTile>
    </Board>
  );

  const makeOrder = (
    <PaymentLinkDialog open={makingLink} onClose={() => setMakingLink(false)} loadBooks={loadOrderBooks} makeLink={adminApi.makePaymentLink}
      onMade={async (orderId) => {
        setMakingLink(false);
        toast.success("Payment link made. Copy it or email it from the order.");
        const made = await adminApi.getOrderById(orderId).catch(() => null);
        if (!made) { toast.error("The link was made, but the order didn't open. Find it under Unpaid."); return; }
        setOrders(patchOrdersCache(made) || [made]);
        openInStation(made.id);
      }} />
  );

  // Phones, concept A "Pocket Pressroom": four tabs, the three figures, one search, a flat sheet of rows, and
  // Start shipping / Pick list pinned to the bottom. An open order fills the screen (its own Back returns here).
  if (phone && !selectedId) {
    const shipping = phoneTab === "ship" && !only;
    const rows = shipping ? list : grid.slice(0, shown);
    const total = shipping ? list.length : grid.length;
    const search = shipping ? query : gridQuery;
    // The station draws an open order full screen on phones (and its Back returns to this list).
    const openOnPhone = (id: string) => { pickLayout("desk"); open(id); };
    const phoneCounts = gridCounts(orders || [], showTest);
    const pickPhoneTab = (t: PhoneTab) => { setPhoneTab(t); setOnly(""); if (t !== "ship") setTab(t); };
    return (
      <div className="rp-stack od-phone" style={{ gap: 16 }}>
        <style>{DESK_CSS}</style>
        {confirmNode}
        {!linksOff && <PageActions><SecondaryButton onClick={() => setMakingLink(true)}>Create order</SecondaryButton></PageActions>}
        {makeOrder}
        {shipping && !search ? board(openOnPhone, toPack.length > 1 ? <SecondaryButton onClick={printPickList}>Pick list</SecondaryButton> : null) : null}
        <FilterTabs<PhoneTab> label="Order lists" value={only ? "open" : phoneTab} onChange={pickPhoneTab} tabs={[
          { id: "ship", label: "To ship", count: orders ? stats.toShip : "–" },
          { id: "open", label: "Open", count: orders ? phoneCounts.open : "–" },
          { id: "completed", label: "Done", count: orders ? phoneCounts.completed : "–" },
          { id: "all", label: "All", count: orders ? phoneCounts.all : "–" },
        ]} />
        <PaymentReview orders={orders || []} showTest={showTest} catalog={catalog} onOpen={openOnPhone} />
        <ReturnsQueue orders={orders || []} showTest={showTest} catalog={catalog} onOpen={openOnPhone} />
        <LinkedOrders orders={orders || []} showTest={showTest} catalog={catalog} onOpen={openOnPhone} />
        <SearchField label="Find an order" placeholder={w("Name, order or book")} value={search}
          onChange={(e) => (shipping ? setQuery(e.target.value) : setGridQuery(e.target.value))} />
        {only ? (
          <p className="od-only" role="status">
            Showing: <strong>{ONLY_LABEL[only]}</strong> <button type="button" className="od-link" onClick={() => setOnly("")}>Show every open order</button>
          </p>
        ) : null}
        {loadProblem}
        {notLoaded || (rows.length === 0 ? (
          <EmptyState sketch={search || shipping ? undefined : "rows"}
            title={search ? "No orders match" : shipping ? "All caught up" : onlyTests ? "No real orders yet" : "No orders yet"}
            description={search ? "Try a name, email or order number." : shipping ? "Nothing to pack or ship." : onlyTests ? hiddenTestsWords : "Orders show up here once customers check out."}
          />
        ) : (
          <ul className="od-sheet" aria-label="Orders">
            {rows.map((o) => {
              const badge = shipping || NEEDS_ME_QUEUES.includes(deskQueue(o)) ? stationStep(o) : rowStatus(o);
              const m = orderMoney(o);
              const cover = rowCover(o, booksById);
              const refund = refundState(o);
              const when = shipping ? waitedText(o.paidAt || o.createdAt) : listDate(o.paidAt || o.createdAt);
              const meta = [o.orderId || o.id, itemCount(o), when].filter(Boolean).join(" · ");
              return (
                <li key={o.id}>
                  <button type="button" {...guideMarks(o)} className={`od-sheet-row${refund ? ` is-refunded is-refunded-${refund}` : ""}`} onClick={() => openOnPhone(o.id)}
                    aria-label={`${o.customer?.name || "No name"}, order ${o.orderId || o.id}, ${m.text}, ${badgeText(badge.text)}`}>
                    <Photo src={cover} name={String(o.items?.[0]?.title || "")} size={52} />
                    <span className="od-sheet-body">
                      <span className="od-sheet-name">{o.customer?.name || "—"}{o.isTest ? <span className="rp-hint"> · test</span> : null}{o.operations?.marks?.[0] ? <span className="rp-hint"> · {o.operations.marks[0]}</span> : null}</span>
                      <span className="od-sheet-meta">{meta}</span>
                    </span>
                    <span className="od-sheet-end">
                      <span className="od-sheet-amount">{m.text}</span>
                      <StatusBadge tone={badge.tone}>{badgeText(badge.text)}</StatusBadge>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
        {orders && (
          <div className="od-phone-foot">
            {!shipping && shown < total && <SecondaryButton onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, total - shown)} more</SecondaryButton>}
            {shipping && ([
              ["Awaiting release", outside.preorders, `pre-order${outside.preorders === 1 ? "" : "s"} waiting`],
              ["Unpaid", outside.waitingPayment, "waiting on payment"],
              ["In transit", outside.inTransit, "on the way"],
            ] as const).filter(([, n]) => n > 0).map(([key, n, words]) => (
              <button key={key} type="button" className="od-link" onClick={() => { setPhoneTab("open"); setTab("open"); showOnly(key); }}>{n} {words}</button>
            ))}
            {testToggle}
          </div>
        )}
      </div>
    );
  }

  // All orders, to the mockup (redesign, 11 November 2026): pills, then one table; a row opens the order in the Ship
  // station, where packing, labels and refunds happen. Export CSV and Create order sit beside the page title.
  // v4: with no order open, a computer shows this list (the open order is a page of its own, mockup 1b).
  if (layout !== "desk" || (!selectedId && !narrow)) {
    const page = listed.slice(0, shown);
    const tickedHere = page.filter((o) => picked.has(o.id)).length;
    const allTicked = page.length > 0 && tickedHere === page.length;
    const tick = (id: string, on: boolean) => setPicked((p) => { const next = new Set(p); if (on) next.add(id); else next.delete(id); return next; });
    // Bulk steps on the Orders table: pack, ship (orders with a bought label) and delivered.
    // Each order goes through the same server action as its own page, one by one; failures stay ticked.
    // `just`: the one order whose own row button was pressed; what is ticked stays ticked.
    const runBatch = async (kind: BatchKind, just?: string) => {
      const { act, skipped } = batchOf(orders || [], just ? new Set([just]) : picked, kind);
      const words = BATCH_WORDS[kind];
      if (!act.length) { toast(words.none); return; }
      if (kind !== "pack" && !(await confirm({ title: words.title(act.length), message: words.ask, confirmLabel: words.button }))) return;
      setPacking(kind);
      let done = 0;
      const failedIds: string[] = [];
      for (const o of act) {
        try {
          if (kind === "pack") await adminApi.fulfillmentAction(o.id, "pack", { packingKey: packingKey(o) });
          else if (kind === "ship") {
            const fields = batchDispatchFields(o);
            if ("problem" in fields) throw new Error(fields.problem);
            await adminApi.fulfillmentAction(o.id, "dispatch", fields);
          } else await adminApi.fulfillmentAction(o.id, "delivery_status", { status: "delivered" });
          done += 1;
        } catch { failedIds.push(o.orderId || o.id); }
      }
      setPacking(null);
      if (!just) setPicked(new Set(failedIds.length ? act.filter((o) => failedIds.includes(o.orderId || o.id)).map((o) => o.id) : []));
      void refreshOrdersCache().then((data) => { setOrders(data); setFailed(false); }).catch(() => setFailed(true));
      const parts = [done ? words.done(done) : "", skipped ? words.skipped(skipped) : ""].filter(Boolean);
      if (failedIds.length) toast.error(`${parts.join(". ")}${parts.length ? ". " : ""}Couldn't save ${failedIds.join(", ")}: open ${failedIds.length === 1 ? "it" : "them"} to see why.`);
      else toast.success(parts.join(". ") + ".");
    };
    const doRow = (o: any, act: RowAct["act"]) => {
      const batch = act === "label" ? labelBatchOf(orders || [], new Set([o.id])) : null;
      if (batch?.act.length) setLabelling(batch);
      else if (act === "open" || act === "label") openInStation(o.id);
      else void runBatch(act, o.id);
    };
    const printTicked = async (pickList: boolean) => {
      const list = printableOf(orders || [], picked);
      if (!list.length) { toast("Nothing to print in the selection"); return; }
      if (pickList) { await printPackingBatch(list, true, { goods }, adminApi.getPackingAdditions, toast.error); return; }
      let shop: SlipShop = {};
      try {
        const s: any = await adminApi.getPublicSettings();
        shop = { name: getCopy(s?.design || {}, "siteName"), location: s?.location };
      } catch { /* print without the shop block */ }
      await printPackingBatch(list, false, { ...shop, goods }, adminApi.getPackingAdditions, toast.error);
    };
    const pickList = (f: ListFilter) => { setPicked(new Set()); setOnly(""); setFilter(f); };
    const menuPick = only === "Awaiting release" ? "Pre-orders" : filter === "refunded" && !only ? "Refunded" : "";
    return (
      <div className="rp-stack od-list-page" style={{ gap: 16 }}>
        <style>{DESK_CSS}</style>
        {confirmNode}
        {labelling && <BatchLabelsDialog orders={labelling.act} skipped={labelling.skipped} onClose={(bought) => {
          setLabelling(null);
          // Ticks are kept, so "Mark shipped" is one more press.
          if (bought) void refreshOrdersCache().then((data) => { setOrders(data); setFailed(false); }).catch(() => setFailed(true));
        }} />}
        {/* Calmer admin (4 Dec 2026): one main button with More beside it, tiles that are the filters, then one toolbar. */}
        <PageActions>
          <MoreMenu actions={[
            { label: "Export CSV", onSelect: exportCsv },
            toPack.length > 0 && { label: "Print pick list", hint: String(toPack.length), onSelect: printPickList },
            { label: "Bring past orders over", onSelect: () => setBringingPast(true) },
          ]} />
          {/* The black button is the next order's, in the wide tile; with nothing to send, making an order is the main step. */}
          {linksOff ? null : next ? <SecondaryButton onClick={() => setMakingLink(true)}>Create order</SecondaryButton> : <PrimaryButton onClick={() => setMakingLink(true)}>Create order</PrimaryButton>}
        </PageActions>
        {board(openInStation)}
        <PaymentReview orders={orders || []} showTest={showTest} catalog={catalog} onOpen={openInStation} />
        <ReturnsQueue orders={orders || []} showTest={showTest} catalog={catalog} onOpen={openInStation} />
        <LinkedOrders orders={orders || []} showTest={showTest} catalog={catalog} onOpen={openInStation} />
        {bringingPast && <PastOrdersDialog onClose={() => setBringingPast(false)} onDone={() => void refreshOrdersCache().then((data) => { setOrders(data); setFailed(false); }).catch(() => setFailed(true))} />}
        {makeOrder}
        {showTest ? <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>{testToggle}</div> : null}
        <ListCard label="Orders" head={<>
          <FilterTabs<ListFilter> label="Which orders to show" value={only || filter === "refunded" ? "" : filter} onChange={pickList} tabs={[
            { id: "all", label: "All", count: orders ? listCounts.all : "–" },
            { id: "unfulfilled", label: "To ship", count: orders ? listCounts.unfulfilled : "–" },
            { id: "unpaid", label: "Unpaid", count: orders ? listCounts.unpaid : "–" },
            { id: "transit", label: "On the way", count: orders ? listCounts.transit : "–" },
            { id: "done", label: "Done", count: orders ? listCounts.done : "–" },
          ]} />
          <SearchField label="Find an order" placeholder={goods ? w("Order, name or product") : "Order, name, book or ISBN"} value={gridQuery}
            onChange={(e) => { setGridQuery(e.target.value); setPicked(new Set()); }} />
          <ActionMenu label={menuPick ? `Filter: ${menuPick}` : "More filters"} text={menuPick || "Filter"} pressed={!!menuPick} actions={[
            { label: "Refunded", hint: orders ? String(listCounts.refunded) : "…", checked: filter === "refunded" && !only, onSelect: () => pickList("refunded") },
            { label: "Pre-orders waiting", hint: orders ? String(outside.preorders) : "…", checked: only === "Awaiting release", onSelect: () => { pickList("all"); setOnly("Awaiting release"); } },
            { label: showTest ? "Hide test orders" : "Show test orders", onSelect: () => setShowTest(!showTest) },
            ...(menuPick ? [{ label: "Show every order", onSelect: () => pickList("all") }] : []),
          ]} />
        </>}>
        {loadProblem}
        {notLoaded || (listed.length === 0 ? (
          <EmptyState sketch={gridQuery.trim() || filter !== "all" || only || onlyTests ? undefined : "rows"}
            title={gridQuery.trim() ? "No orders match" : filter === "all" && !only ? (onlyTests ? "No real orders yet" : "No orders yet") : "Nothing here"}
            description={gridQuery.trim() ? "Try a name, email or order number." : filter === "all" && !only ? (onlyTests ? hiddenTestsWords : "Orders show up here as soon as customers check out.") : "No orders under this filter right now."}
            action={gridQuery.trim() ? <SecondaryButton size="sm" onClick={() => setGridQuery("")}>Clear search</SecondaryButton>
              : filter === "all" && !only && onlyTests ? <SecondaryButton size="sm" onClick={() => setShowTest(true)}>Show test orders</SecondaryButton>
              : filter === "all" && !only ? <SecondaryButton size="sm" onClick={() => setBringingPast(true)}>Bring past orders over</SecondaryButton> : undefined}
          />
        ) : (
          <>
            {picked.size > 0 && (
              <div className="od-bulk" role="region" aria-label="Selected orders">
                <strong>{picked.size} selected</strong>
                {(["pack"] as BatchKind[]).map((k) => (
                  <button key={k} type="button" className="od-bulk-btn" onClick={() => void runBatch(k)} disabled={!!packing}>{packing === k ? BATCH_WORDS[k].busy : BATCH_WORDS[k].button}</button>
                ))}
                <button type="button" className="od-bulk-btn" disabled={!!packing} onClick={() => {
                  const batch = labelBatchOf(orders || [], picked);
                  if (batch.act.length) setLabelling(batch);
                  else toast("No ticked order is ready for a label. Pack it first, or it already has one.");
                }}>Buy labels</button>
                {(["ship", "deliver"] as BatchKind[]).map((k) => (
                  <button key={k} type="button" className="od-bulk-btn" onClick={() => void runBatch(k)} disabled={!!packing}>{packing === k ? BATCH_WORDS[k].busy : BATCH_WORDS[k].button}</button>
                ))}
                <button type="button" className="od-bulk-btn od-bulk-quiet" onClick={() => void printTicked(false)} disabled={!!packing}>Packing slips</button>
                <button type="button" className="od-bulk-btn od-bulk-quiet" onClick={() => void printTicked(true)} disabled={!!packing}>Pick list</button>
                <button type="button" className="od-link" onClick={() => setPicked(new Set())}>Clear</button>
              </div>
            )}
            <table className="rp-listtable od-table">
              <thead className="rp-sr-only">
                <tr><th scope="col">Select</th><th scope="col">Photo</th><th scope="col">Customer</th><th scope="col">Items</th><th scope="col">Progress</th><th scope="col">Next step</th><th scope="col">Total</th></tr>
              </thead>
              <tbody>
                {page.map((o) => {
                  const at = orderProgress(o);
                  const where = shipsTo(o);
                  const refund = refundState(o);
                  const todo = rowAct(o);
                  return (
                    <tr key={o.id} {...guideMarks(o)} data-open="" onClick={() => openInStation(o.id)} data-picked={picked.has(o.id) || undefined}>
                      <td className="od-check-col" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${o.orderId || o.id}`} checked={picked.has(o.id)} onChange={(e) => tick(o.id, e.target.checked)} /></td>
                      <td className="od-photo-col"><PhotoStack items={photosOf(o)} /></td>
                      <td><button type="button" className="rp-row-name" aria-label={`Open order ${o.orderId || o.id}, ${o.customer?.name || o.customer?.email || "no name"}`} onClick={(e) => { e.stopPropagation(); openInStation(o.id); }}>{o.customer?.name || o.customer?.email || "No name"}</button>
                        <span className="rp-row-sub">{o.orderId || o.id}, {listDate(o.paidAt || o.createdAt)}{foreignOrder(o) ? <> <span title={foreignOrder(o)!.hint}><StatusBadge tone="neutral" glyph={false}>{foreignOrder(o)!.code}</StatusBadge></span></> : null}{o.operations?.marks?.[0] ? <> <StatusBadge tone="warning" glyph={false}>{o.operations.marks[0]}</StatusBadge></> : null}{o.isTest ? <> <StatusBadge tone="danger" glyph={false}>Test</StatusBadge></> : null}</span></td>
                      <td>{orderContents(o) || itemCount(o)}{where ? <span className="rp-row-sub">{where}</span> : null}</td>
                      <td className="od-steps-col"><StepTrack step={at.step} text={at.text} warn={at.warn} strong={at.strong} /></td>
                      <td className="od-todo-col">{todo && <SecondaryButton size="sm" disabled={!!packing} aria-label={`${todo.label}, order ${o.orderId || o.id}`} onClick={(e) => { e.stopPropagation(); doRow(o, todo.act); }}>{todo.label}</SecondaryButton>}</td>
                      <td className="rp-num" data-refunded={refund === "full" || undefined}>{orderMoney(o).text}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {page.length > 1 && <label className="od-tickall"><input type="checkbox" aria-label="Select every order shown" checked={allTicked}
              ref={(el) => { if (el) el.indeterminate = tickedHere > 0 && !allTicked; }}
              onChange={(e) => setPicked((p) => { const all = new Set(p); page.forEach((o) => (e.target.checked ? all.add(o.id) : all.delete(o.id))); return all; })} /> Select all shown</label>}
          </>
        ))}
        </ListCard>
        {orders && (
          <div className="od-grid-foot">
            {listed.length > 0 && <span className="rp-hint">{page.length} of {listed.length}</span>}
            {shown < listed.length && <SecondaryButton onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, listed.length - shown)} more</SecondaryButton>}
          </div>
        )}
      </div>
    );
  }

  const listPane = (
    <aside aria-label="Ship queue" className="od-list">
      <div className="od-list-head">
        <SearchField label="Find an order" placeholder={goods ? w("Order, name, email, phone, postcode or product") : "Order, name, email, phone, postcode, book or ISBN"} value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="od-head-actions" style={{ gap: 8 }}>
          <SecondaryButton size="sm" disabled={!toPack.length} onClick={printPickList} title={toPack.length ? `Every book for the ${toPack.length} order${toPack.length === 1 ? "" : "s"} still to pack` : "Nothing to pack right now"}>
            Print pick list
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={() => pickLayout("grid")}>All orders</SecondaryButton>
        </div>
        <p className="rp-label" style={{ margin: 0 }}>Up next · problems, packing, then labels</p>
      </div>
      {loadProblem}
      {notLoaded || (list.length === 0 ? (
        <div style={{ padding: 20 }}>
          <EmptyState
            title={query ? "No orders match" : "All caught up"}
            description={query ? "Try a different name, email or order number, or search All orders." : "Nothing to pack or ship right now. New paid orders appear here first."}
          />
        </div>
      ) : (
        <ol className="od-rows">
          {list.map((o, i) => {
            const step = stationStep(o);
            const books = (o.items || []).reduce((n: number, it: any) => n + (Number(it.quantity) || 0), 0);
            const where = shipsTo(o);
            const titles = rowBooks(o);
            const cover = rowCover(o, booksById);
            return (
              <li key={o.id}>
                <button type="button" className={`od-row${o.id === selectedId ? " is-on" : ""}`} aria-current={o.id === selectedId ? "true" : undefined} onClick={() => open(o.id)}>
                  <span className="od-num rp-mono" aria-hidden="true">{i + 1}</span>
                  <span className="od-cover" aria-hidden="true">{cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : null}</span>
                  <span className="od-row-body">
                    <span className="od-row-top"><strong>{o.customer?.name || "—"}</strong><StatusBadge tone={step.tone}>{step.text}</StatusBadge></span>
                    <span className="od-row-mid">{titles || w(`${books} book${books === 1 ? "" : "s"}`)}{where ? ` · ${where}` : ""}</span>
                    <span className="od-row-bot"><span className="rp-mono rp-hint">{o.orderId || o.id}</span><span className="rp-hint">{listDate(o.paidAt || o.createdAt)}{o.isTest ? " · test" : ""}</span></span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ))}
      <div className="od-list-foot">
        <p className="rp-label" style={{ margin: 0 }}>Not in this queue</p>
        {/* A list with nothing in it isn't a link: it reads as plain text so the ones with orders stand out. */}
        {([
          ["Awaiting release", outside.preorders, `pre-order${outside.preorders === 1 ? "" : "s"} waiting for release`],
          ["Unpaid", outside.waitingPayment, US_SHOP ? "waiting on a bank transfer or cash payment" : "waiting on an e-Transfer or cash payment"],
          ["In transit", outside.inTransit, "on the way"],
        ] as const).map(([key, n, words]) => n > 0
          ? <button key={key} type="button" className="od-link" onClick={() => showOnly(key)}>{n} {words}</button>
          : <span key={key} className="rp-hint">{n} {words}</span>)}
        {testToggle}
        {narrow ? null : <p className="rp-hint" style={{ margin: 0 }} aria-label="Keyboard shortcuts">
          Shortcuts: <kbd>J</kbd> / <kbd>K</kbd> next · previous order, <kbd>/</kbd> search, <kbd>Esc</kbd> clear search
        </p>}
      </div>
    </aside>
  );

  // onChanged: the order page just read this order, so drop it into the list instead of reloading every order.
  const detailPane = selectedId ? (
    <section aria-label="Selected order" className="od-detail">
      <OrderDetail
        key={selectedId}
        orderId={selectedId}
        onClose={() => { pickLayout("grid"); onSelect(null); }}
        queueIds={ids.includes(selectedId) ? ids : [selectedId, ...ids]}
        nextToSend={orders ? nextUp(orders.filter((o) => o.id !== selectedId), showTest) : null}
        onNavigate={(id) => open(id)}
        onChanged={(order) => { if (order?.id) setOrders(patchOrdersCache(order)); }}
      />
    </section>
  ) : (
    <section className="od-detail od-empty"><EmptyState title="All caught up" description="Pick an order in the queue, or open All orders." /></section>
  );


  return (
    <div className="rp-stack" style={{ gap: 18 }}>
      <style>{DESK_CSS}</style>
      {confirmNode}
      {/* v4 (mockup 1b): an open order is its own page on every width; its Back returns to the list. */}
      {selectedId ? null : header}
      <div className="od-desk" data-open={selectedId ? "" : undefined}>
        {selectedId ? detailPane : listPane}
      </div>
    </div>
  );
}

const DESK_CSS = `
.od-head{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between}
.od-head-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.od-desk{display:grid;grid-template-columns:minmax(300px,360px) minmax(0,1fr);gap:24px;align-items:start}
.od-desk[data-open]{grid-template-columns:minmax(0,1fr)}
@media (max-width:900px){.od-desk{grid-template-columns:minmax(0,1fr)}}
.od-list{position:sticky;top:16px;display:flex;flex-direction:column;border:var(--rp-hair) solid var(--rp-border);box-shadow:var(--rp-shadow);background:var(--rp-surface);max-height:calc(100vh - 140px);min-height:420px}
@media (max-width:900px){.od-list{position:static;max-height:none}}
.od-list-head{display:flex;flex-direction:column;gap:12px;padding:14px;border-bottom:1px solid var(--rp-border)}
.od-row:focus-visible{outline:2px solid var(--rp-focus);outline-offset:2px}
.od-rows{list-style:none;margin:0;padding:0;overflow:auto;flex:1}
.od-row{display:flex;flex-direction:row;align-items:flex-start;gap:10px;width:100%;text-align:left;padding:12px 14px;border:0;border-bottom:1px solid var(--rp-border);border-left:6px solid transparent;background:transparent;color:var(--rp-text);cursor:pointer;font:inherit}
.od-row:hover{background:var(--rp-surface-sunken)}
.od-row.is-on{background:var(--rp-surface-sunken);border-left-color:var(--rp-primary)}
.od-num{flex:none;width:22px;padding-top:2px;color:var(--rp-text-subtle);font-size:13px;text-align:right}
.od-row.is-on .od-num{color:var(--rp-text);font-weight:700}
.od-row-body{display:flex;flex-direction:column;gap:5px;flex:1;min-width:0}
.od-cover{flex:none;width:36px;aspect-ratio:2/3;border:1px solid var(--rp-border-strong);background:var(--rp-surface-sunken);overflow:hidden}
.od-cover img{display:block;width:100%;height:100%;object-fit:cover}
.od-row-top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px}
.od-row-mid{font-size:13px;color:var(--rp-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.od-row-bot{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px}
.od-list-foot{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px 14px;border-top:1px solid var(--rp-border)}
.od-link{border:0;background:none;padding:0;color:var(--rp-primary-text);text-decoration:underline;cursor:pointer;font:inherit;text-align:left}
.od-detail{min-width:0}
/* Colophon look: the queue is one white rounded card, the open order a rounded tint (no edge bar). */
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-list{border:0;box-shadow:none;border-radius:var(--rp-radius-lg);overflow:hidden}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-list-head{border-bottom:0;padding:16px 16px 8px}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-rows{padding:0 8px 8px}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-row{border:0;border-radius:var(--rp-radius);padding:12px 10px}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-rows > li + li{border-top:1px solid var(--rp-divider)}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-row.is-on{background:var(--rp-surface-2)}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-list-foot{border-top:1px solid var(--rp-divider);padding:14px 16px}
:root[data-admin-look="colophon"] .rp:not(.studio-editor) .od-list p.rp-label{font:600 var(--rp-text-sm)/1.4 var(--rp-font-body);letter-spacing:0;text-transform:none;color:var(--rp-text)}
.od-empty{padding:40px 0}
.od-only{margin:0;font-size:14px}
.rp .od-phone .od-figures.rp-kpi-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.rp .od-phone .od-figures .rp-metric-foot{display:none}
.rp .od-phone .od-figures.rp-kpi-grid>.rp-metric:nth-child(n+2){padding-left:12px}
.od-sheet{list-style:none;margin:0;padding:4px 0;border:0;border-radius:var(--rp-radius-lg);overflow:hidden;background:var(--rp-surface)}
.od-sheet li+li{border-top:1px solid var(--rp-divider)}
.od-phone .rp-search .rp-input{background-color:var(--rp-surface);border-color:transparent;border-radius:999px}
.od-sheet-row{display:flex;align-items:center;gap:12px;width:100%;min-height:72px;padding:12px 16px;border:0;background:transparent;color:var(--rp-text);text-align:left;font:inherit;cursor:pointer}
.od-sheet-row:active{background:var(--rp-surface-sunken)}
.od-sheet-row:focus-visible{outline:2px solid var(--rp-focus);outline-offset:-2px}
.od-sheet-row.is-refunded{background:var(--rp-danger-tint)}
.od-sheet-row.is-refunded-full .od-sheet-amount{text-decoration:line-through;color:var(--rp-danger)}
.od-sheet-body{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}
.od-sheet-name{font-size:15px;font-weight:600;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.od-sheet-meta{font-size:12px;line-height:1.3;color:var(--rp-text-subtle);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.od-sheet-end{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.od-sheet-amount{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.od-phone-foot{display:flex;flex-direction:column;align-items:flex-start;gap:12px}
.od-grid-foot{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;border-top:1px solid var(--rp-border);padding-top:14px}
/* The page count and Show more sit left; Bring past orders over and the test switch sit together on the right. */
.od-grid-foot>.od-link,.od-grid-foot>:last-child:not(.od-link ~ *){margin-left:auto}
.od-list-page .od-photo-col{width:132px}
.od-list-page .od-steps-col{width:230px}
.od-list-page .od-todo-col{width:138px;text-align:right;white-space:nowrap}
.rp:not(.studio-editor) .od-todo-col .rp-btn-secondary{border-color:transparent;background:var(--rp-surface-2)}
.rp:not(.studio-editor) .od-table tr[data-picked] .od-todo-col .rp-btn-secondary,.rp:not(.studio-editor) .od-table tr:hover .od-todo-col .rp-btn-secondary{background:var(--rp-surface-inset)}
@media (max-width:1500px){.od-list-page .od-photo-col{width:112px}.od-list-page .od-steps-col{width:172px}.od-list-page .od-todo-col{width:128px}}
@media (max-width:1180px){.od-list-page .od-todo-col{display:none}}
.od-list-page .od-table .od-check-col{width:52px;padding-right:0!important}
.od-list-page td[data-refunded]{color:var(--rp-text-muted);text-decoration:line-through}
.od-tickall{display:flex;align-items:center;gap:12px;padding:12px 24px 6px;border-top:1px solid var(--rp-divider);font-size:var(--rp-text-sm);color:var(--rp-text-muted);cursor:pointer}
.od-tickall input{width:18px;height:18px;accent-color:var(--rp-text)}
.od-list-page .od-bulk{margin:10px 16px 6px}
.od-check-col{width:36px;padding-right:6px!important}
.od-check-col input{width:18px;height:18px;accent-color:var(--rp-text);cursor:pointer}
.od-table tbody tr[data-picked] td{background:var(--rp-surface-2)}
.od-bulk{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:10px 0 4px;padding:10px 14px;border-radius:var(--rp-radius);background:var(--rp-surface-2);font-size:var(--rp-text-sm)}
.od-bulk-btn{min-height:34px;padding:0 16px;border:0;border-radius:999px;background:var(--rp-text);color:var(--rp-canvas);font:600 var(--rp-text-sm)/1 var(--rp-font-body);cursor:pointer}
.od-bulk-btn:disabled{opacity:.6;cursor:default}
.od-bulk-quiet{background:transparent;color:var(--rp-text);box-shadow:inset 0 0 0 1.5px var(--rp-text)}
.od-bulk-btn:focus-visible,.od-check-col input:focus-visible{outline:2px solid var(--rp-focus);outline-offset:2px}
.od-list-page .od-grid-foot{border-top:0;padding-top:0}
`;
