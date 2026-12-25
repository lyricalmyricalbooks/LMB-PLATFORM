// Stock › Reorder list (combined admin, `#reorder`): what is about to run out, most urgent first; the maths is
// reorderList.ts. Order more, the orders on their way and ticking one off are stockroom/SupplierOrders.tsx. Stockroom items use the stockroom's count; products only the website keeps use website stock.
import { useCallback, useEffect, useState } from "react";

import { getBookCurrencyCode } from "@stockroom/money.js";

import { adminApi } from "./api";
import { useHandOver } from "./helper/handOver";
import { inventoryApi } from "./inventoryApi";
import { lowStockThreshold } from "./inventoryInsights";
import { getOrdersCached } from "./ordersCache";
import { buildReorder, COVER_WEEKS, reorderCsv, weeksText, type ReorderRow } from "./reorderList";
import { sellsBooks } from "../../shared/shopSells";
import { usePhotoFinder } from "./productPhotos";
import { Board, BoardTile, FilterTabs, ListCard, Meter, Photo, PhotoStack, TileList, TileRow, longWord } from "./riso/board";
import { ActionMenu, EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton } from "./riso/components";
import { useShopSells, useShopWords } from "./shopWords";
import { homeCurrency, SHOP_CURRENCY } from "./moneySign";
import { stockroomApi, type StockroomRecords } from "./stockroom/stockroomData";
import { OnTheWayTile, OrderArrived, OrderMore, PastOrders, type OrderStart } from "./stockroom/SupplierOrders.tsx";
import { findOrderable, onTheWay, openOrders, orderables, readDesk, stillToOrder, SUPPLIER_ORDERS_KEY, type Orderable, type SupplierDesk, type SupplierOrder } from "./stockroom/supplierOrders";
import { saveTable } from "./xlsxWriter";
import "./stockroom/sales.css";
import "./lists.css";

/** Out, or under two weeks left at the current pace: order it now. */
const urgent = (r: ReorderRow) => r.onHand <= 0 || (r.weeksLeft !== null && r.weeksLeft < 2);

type View = "all" | "now" | "soon";
const weeksLine = (weeks: number | null) => (weeks === null ? "No recent sales" : weeks < 1 ? "Under a week" : weeks >= 52 ? "A year or more" : `${weeksText(weeks)} ${Math.floor(weeks) === 1 ? "week" : "weeks"}`);

type Loaded = { low: ReorderRow[]; all: Orderable[]; stockroom: StockroomRecords | null };
/** What the page shows: the list, a new order, one being ticked off, or every order so far. */
type Open = { page: "list" } | { page: "order"; start?: OrderStart } | { page: "arrived"; order: SupplierOrder } | { page: "past" };

export function ReorderList() {
  const w = useShopWords();
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  // null: the orders to suppliers couldn't be read, so nothing is ordered twice without the owner knowing.
  const [desk, setDesk] = useState<SupplierDesk | null>(null);
  const [open, setOpen] = useState<Open>({ page: "list" });
  const read = useCallback((quiet: boolean) => {
    if (!quiet) { setFailed(false); setData(null); }
    Promise.allSettled([stockroomApi.load(), adminApi.getAllBooks(), getOrdersCached(), inventoryApi.lowStockSetting(), stockroomApi.setting(SUPPLIER_ORDERS_KEY)]).then(([s, b, o, t, d]) => {
      if (s.status === "rejected" && b.status === "rejected") { if (!quiet) setFailed(true); return; }
      if (!quiet) setDesk(d.status === "fulfilled" ? readDesk(d.value) : null);
      const stockroom: StockroomRecords | null = s.status === "fulfilled" ? s.value : null;
      const orders = o.status === "fulfilled" ? (o.value as any[]).filter((x) => x.paymentStatus === "paid" && x.isTest !== true) : [];
      const shopBooks = b.status === "fulfilled" ? (b.value as any[]) : [];
      const low = buildReorder({
        stockroom, shopBooks, paidOrders: orders,
        shopThreshold: lowStockThreshold(t.status === "fulfilled" ? t.value : null),
      });
      setData({ low, all: orderables(stockroom, shopBooks, (currency) => homeCurrency(getBookCurrencyCode({ currency })) === SHOP_CURRENCY), stockroom });
    });
  }, []);
  const load = useCallback(() => read(false), [read]);
  useEffect(load, [load]);

  // "Order more" on the Count page: that product, ready in a new order once the page has read everything.
  const [asked, setAsked] = useState<{ title: string; edition?: string } | null>(null);
  useHandOver<{ title: string; edition?: string }>("reorder", setAsked);
  useEffect(() => {
    if (!asked || !data || !desk) return;
    setAsked(null);
    const found = findOrderable(data.all, asked);
    if (!found) return;
    const suggested = data.low.find((r) => r.key === found.key)?.suggested || 0;
    setOpen({ page: "order", start: { lines: [{ key: found.key, title: found.title, qty: suggested ? String(suggested) : "", cost: found.cost == null ? "" : String(found.cost) }] } });
  }, [asked, data, desk]);

  const [view, setView] = useState<View>("all");
  const photoOf = usePhotoFinder();
  const books = sellsBooks(useShopSells());

  if (failed) return <ErrorState title="The reorder list didn't load" description="Check your connection, then try again." onRetry={load} />;
  if (!data) return <LoadingState label="Working out what's running low…" />;
  const low = stillToOrder(data.low, desk ? onTheWay(desk) : new Map());
  const list = () => setOpen({ page: "list" });
  const arrived = (order: SupplierOrder) => setOpen({ page: "arrived", order });
  if (desk && open.page === "order") return <OrderMore desk={desk} low={low} all={data.all} records={data.stockroom} photoOf={photoOf} start={open.start} onDesk={setDesk} onArrived={arrived} onBack={list} />;
  if (desk && open.page === "arrived") return <OrderArrived key={open.order.id} order={open.order} records={data.stockroom} photoOf={photoOf} onDesk={setDesk} onStock={() => read(true)} onBack={list} />;
  if (desk && open.page === "past") return <PastOrders desk={desk} records={data.stockroom} onArrived={arrived} onBack={list}
    onAgain={(o) => setOpen({ page: "order", start: { supplierId: o.supplierId, lines: o.lines.map((l) => ({ key: l.key, title: l.title, qty: String(l.qty), cost: l.cost == null ? "" : String(l.cost) })) } })} />;
  // Enough is already on its way: off this list until it runs low again.
  const rows = low.filter((r) => r.suggested > 0);
  const coming = desk ? openOrders(desk) : [];
  const first = rows[0];
  const total = rows.reduce((n, r) => n + r.suggested, 0);
  const fastest = [...rows].filter((r) => r.sold30 > 0).sort((a, b) => b.sold30 - a.sold30).slice(0, 3);
  const shown = rows.filter((r) => view === "all" || (view === "now") === urgent(r));
  const day = new Date().toISOString().slice(0, 10);
  const save = (format: "xlsx" | "csv") => saveTable(`reorder-${day}`, reorderCsv(rows, w), format, "Reorder");
  return (
    <div className="rp-sr">
      {(rows.length > 0 || (desk && data.all.length > 0)) && (
        <PageActions>
          <ActionMenu label="More for this page" text="More" actions={[
            ...(desk?.orders.length ? [{ label: "Your orders", onSelect: () => setOpen({ page: "past" }) }] : []),
            ...(rows.length ? [{ label: "Download for Excel", onSelect: () => save("xlsx") }, { label: "Download as CSV", onSelect: () => save("csv") }] : []),
          ]} />
          {desk && data.all.length > 0 && <PrimaryButton onClick={() => setOpen({ page: "order" })}>Order more</PrimaryButton>}
        </PageActions>
      )}
      {!desk && <p className="rp-sr-status" role="status">Your orders to suppliers didn't load, so what's on its way isn't counted here.</p>}
      {!data.stockroom && <p className="rp-sr-status" role="status">Stockroom counts didn't load; showing website stock.</p>}
      {rows.length ? (<>
        <Board label="What to order">
          <BoardTile title={books ? "Reprint first" : "Order first"} tone="apricot" media={photoOf(first) ? <Photo src={photoOf(first)} name={first.title} /> : undefined}>
            <p className="rp-btile-big" data-size="name" data-long={longWord(first.title)}>{first.title}</p>
            <p className="rp-btile-line">{[first.onHand <= 0 ? "Sold out" : `${first.onHand} left`, first.sold30 ? `${first.sold30} sold in the last 30 days` : ""].filter(Boolean).join(", ")}</p>
            <div className="rp-btile-foot"><strong>{first.suggested} to {books ? "reprint" : "order"}</strong></div>
          </BoardTile>
          <BoardTile title="The whole order" art="parcel" tone="sky">
            <p className="rp-btile-big">{total}</p>
            <p className="rp-btile-note">{rows.length === 1 ? w("copies of 1 book") : w(`copies of ${rows.length} books`)}, enough for about {COVER_WEEKS} weeks</p>
            <PhotoStack items={rows.slice(0, 3).map((r) => ({ src: photoOf(r), name: r.title }))} />
          </BoardTile>
          {desk && coming.length > 0 ? <OnTheWayTile desk={desk} photoOf={photoOf} onOpen={arrived} /> : <BoardTile title="Selling fastest">
            {fastest.length ? <TileList label="Selling fastest">{fastest.map((r) => <TileRow key={r.key} media={<Photo src={photoOf(r)} name={r.title} size={48} />} name={r.title} note={`${r.sold30} sold in 30 days`} />)}</TileList>
              : <p className="rp-btile-empty">Nothing here sold in the last 30 days.</p>}
          </BoardTile>}
        </Board>
        <ListCard label={books ? "Reprint suggestions" : "What to order"} head={
          <FilterTabs<View> label="Show" value={view} onChange={setView} tabs={[
            { id: "all", label: "All", count: rows.length },
            { id: "now", label: books ? "Reprint now" : "Order now", count: rows.filter(urgent).length },
            { id: "soon", label: books ? "Reprint soon" : "Order soon", count: rows.filter((r) => !urgent(r)).length },
          ]} />}>
          {shown.length ? (
            <table className="rp-listtable">
              <caption className="rp-sr-only">What to order, most urgent first</caption>
              <thead><tr>
                <th scope="col" colSpan={2}>{w("Book")}</th><th scope="col">Weeks left</th>
                <th scope="col" className="rp-num rp-wide">Sells a month</th><th scope="col" className="rp-num">To order</th>
              </tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.key}>
                    <td className="ls-pic"><Photo src={photoOf(r)} name={r.title} size={48} /></td>
                    <td><span className="rp-row-name">{r.title}</span><span className="rp-row-sub">{r.onHand <= 0 ? "None left" : `${r.onHand} on hand`}{r.coming ? `, ${r.coming} on the way` : ""}</span></td>
                    <td className="ls-weeks" data-tone={urgent(r) ? "danger" : undefined}>
                      <Meter value={Math.min(COVER_WEEKS, Math.max(0, r.weeksLeft ?? COVER_WEEKS))} of={COVER_WEEKS} label={`${r.title}: weeks of stock left`} />
                      <b>{r.onHand <= 0 ? "Sold out" : weeksLine(r.weeksLeft)}</b>
                    </td>
                    <td className="rp-num rp-wide">{r.sold30}</td>
                    <td className="rp-num"><span className="ls-order">{r.suggested}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <EmptyState inline title={view === "now" ? "Nothing urgent" : "Nothing else running low"} description="Everything on this list is under the other filter." />}
        </ListCard>
      </>
      ) : (<>
        {desk && coming.length > 0 && <OnTheWayTile desk={desk} photoOf={photoOf} onOpen={arrived} />}
        <EmptyState icon="✓" title="Nothing running low" description={coming.length ? "What you ordered covers it." : w("Every book is above its low-stock line.")} />
      </>)}
    </div>
  );
}
