// Stockroom › Stock and sales, drawn by the admin itself (no frame): each item's copies on hand, what sold where, and where
// the rest are. Read-only. Every figure is worked out by the stockroom's own rules (stock.ts); this file only draws it.
import React, { useCallback, useEffect, useMemo, useState } from "react";

import { Bars, Board, BoardTile, FilterTabs, ListCard, PartBar, Photo, RankBars, TileList, TileRow } from "../riso/board";
import { ActionMenu, Column, DataTable, EmptyState, ErrorState, GhostButton, LoadingState, SearchField, SecondaryButton, SectionCard, StatusBadge } from "../riso/components";
import { usePhotoFinder } from "../productPhotos";
import { REORDER_TAB } from "../combined";
import { dayOf } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { useShopSells, useShopWords } from "../shopWords";
import { isRefusal, stockroomApi, type StockroomRecords } from "./stockroomData";
import "./stock.css";
import { WebsiteOrdersCard } from "./WebsiteOrders";
import { PlacesCard } from "./PlacesCard";
import { EditDetailsButton } from "./EditDetailsButton";
import { AuthorCopiesCard } from "./AuthorCopiesCard";
import { AuthorMoneyCard } from "./AuthorMoneyCard";
import { BreakEvenCard } from "./BreakEvenCard";
import { hasPublisherTools } from "../../../shared/shopSells";
import { catalogueStock, money, searchItems, totalsOf, type ChannelRow, type ItemStock, type StoreRow } from "./stock";
import { byUrgency, inView, lastsUntil, paceOf, restockFirst, soldByMonth, stockWords, type StockView } from "./stockBoard";
import { buildSalesRows, type SaleRow } from "./sales";
import { SHOP_CURRENCY } from "../moneySign";
import { fmt } from "@stockroom/money.js";
import { Heads } from "../riso/popup";
import { PlaceTag } from "../SalesBoard";
import { StockroomWelcomeCard } from "./StockroomWelcomeCard";

const count = (n: number) => n.toLocaleString("en-US");
const monthName = (month: string, how: "short" | "long") => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: how });
const shopToday = () => dayOf(Date.now(), shopTimeZone());

const dayName = (day: string) => (/^\d{4}-\d\d-\d\d/.test(day) ? new Date(`${day.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }) : "No date");
const buyerOf = (r: SaleRow) => String(r.raw.shipName || r.raw.customer || "");

type Words = (text: string) => string;
const unit = (w: Words, n: number) => (n === 1 ? (w("book") === "book" ? "copy" : "item") : w("copies"));
const made = (w: Words) => (w("book") === "book" ? "printed" : "made");

/** Where every one is, as one bar, with its words under it. */
function ShelfBar({ onHand, away, sold }: { onHand: number; away: number; sold: number }) {
  const rows = ([["On hand", onHand, "ink"], ["At stockists", away, "accent"], ["Sold so far", sold, "soft"]] as const).filter(([, n]) => n > 0);
  return (
    <div className="rp-shelf">
      <PartBar tall parts={rows.map(([name, value, look]) => ({ key: name, name, value, look }))} />
      <dl>{rows.map(([name, value, look]) => <div key={name} data-look={look}><dt>{name}</dt><dd>{count(value)}</dd></div>)}</dl>
    </div>
  );
}

/** One item: its shelf, where every copy is, sales by channel and each store. */
export function StockDetail({ item, onBack, places, edit, onReorder, onCountStock, onRecord, sales = [], photo = "" }: { item: ItemStock; onBack?: () => void; places?: React.ReactNode; edit?: React.ReactNode; onReorder?: () => void; onCountStock?: () => void; onRecord?: () => void; sales?: SaleRow[]; photo?: string }) {
  const w = useShopWords();
  const today = shopToday();
  const months = soldByMonth(sales, item.id, today);
  const monthly = paceOf(sales, today).get(item.id) || 0;
  const words = stockWords(item, monthly);
  const until = lastsUntil(item.onHand, monthly, today);
  const newest = sales.filter((r) => r.bookId === item.id && r.kind === "sale" && !r.voided).slice(0, 6);
  const away = item.stores.filter((r) => r.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding);
  const channels: Column<ChannelRow>[] = [
    { key: "chan", header: "Channel", lead: true, render: (r) => r.chan || "Other" },
    { key: "txns", header: "Orders", numeric: true, render: (r) => count(r.txns) },
    { key: "units", header: w("Copies"), numeric: true, render: (r) => count(r.units) },
    { key: "rev", header: "Revenue", numeric: true, render: (r) => money(r.revenue, item.currency) },
  ];
  const stores: Column<StoreRow>[] = [
    { key: "name", header: "Stockist", lead: true, render: (r) => r.name },
    { key: "sent", header: "Sent", numeric: true, render: (r) => count(r.sent) },
    { key: "sold", header: "Sold", numeric: true, render: (r) => count(r.sold) },
    { key: "ret", header: "Returned", numeric: true, render: (r) => count(r.returned) },
    { key: "out", header: "Still there", numeric: true, render: (r) => count(r.outstanding) },
  ];
  const where: Array<[string, number]> = [
    [w("book") === "book" ? "Printed" : "Made", item.printed], ["On hand", item.onHand], ["Sold directly", item.directSold], ["Sold through stockists", item.consignSold],
    ["At stockists", item.onConsignment], ["Given away", item.gratuities], ["Written off", item.writtenOff],
  ];
  return (
    <div className="rp-stock" data-item={item.id}>
      {onBack && <div><GhostButton onClick={onBack}>← All {w("books")}</GhostButton></div>}
      <div className="rp-stock-head">
        <h2 className="rp-stock-name">{item.title}</h2>
        {item.author && <span className="rp-stock-by">{item.author}</span>}
        <StatusBadge glyph={false} tone={words.tone}>{words.text}</StatusBadge>
        {edit}
        {(onRecord || onCountStock) && <ActionMenu label={`More for ${item.title}`} text="More" size="sm" actions={[
          ...(onRecord ? [{ label: "Record a sale", onSelect: onRecord }] : []),
          ...(onCountStock ? [{ label: "Count it", onSelect: onCountStock }] : []),
        ]} />}
      </div>
      {onReorder && words.tone !== "success" && (
        <Heads title={item.onHand <= 0 ? "None left to sell" : until ? `Gone by about ${dayName(until)}` : `Only ${count(item.onHand)} left`} action={<SecondaryButton size="sm" onClick={onReorder}>Order more</SecondaryButton>}>
          {monthly ? `${count(monthly)} sold in the last 30 days` : "Nothing sold in the last 30 days"}
        </Heads>
      )}
      <Board label={`${item.title} at a glance`}>
        <BoardTile title="On your shelf" chart="sky" aside={item.hasPrintRun ? `of ${count(item.printed)} ${made(w)}` : w("No print run set")} tone="sky" media={photo ? <Photo src={photo} name={item.title} /> : undefined}>
          <p className="rp-btile-big">{count(item.onHand)} <small>{unit(w, item.onHand)}</small></p>
          <ShelfBar onHand={item.onHand} away={item.onConsignment} sold={item.sold} />
        </BoardTile>
        <BoardTile title="Sold each month" tone="mint" aside={money(item.revenue, item.currency)}>
          {months.some((m) => m.qty) ? <Bars tone="ink" label="Sold each month" bars={months.map((m, i) => ({ key: m.month, value: m.qty, tip: `${monthName(m.month, "long")}: ${count(m.qty)}`, axis: monthName(m.month, "short"), label: m.qty ? count(m.qty) : undefined, strong: i === months.length - 1 }))} />
            : <p className="rp-btile-empty">Nothing sold in the last six months.</p>}
        </BoardTile>
        <BoardTile title="At stockists" chart="lilac" tone={undefined}>
          {away.length ? <RankBars label="Still at each stockist" rows={away.slice(0, 4).map((r) => ({ key: r.id, name: r.name, value: r.outstanding, text: count(r.outstanding), tone: "lilac" }))} />
            : <p className="rp-btile-empty">{w("No copies are out at a stockist.")}</p>}
        </BoardTile>
      </Board>
      <p className="rp-stock-note">{item.threshold > 0 ? `Marked as running low at ${count(item.threshold)} or fewer.` : "No low-stock level set for this item."}{item.authorHeld > 0 ? ` ${count(item.authorHeld)} held by the ${w("author")}, ${count(item.publisherOnHand)} with you.` : ""}</p>
      {item.hasPrintRun && item.unaccounted !== 0 && (
        <p className="rp-stock-warn" role="status">{count(Math.abs(item.unaccounted))} {unit(w, Math.abs(item.unaccounted))} can't be explained by the records ({item.unaccounted > 0 ? "missing" : "extra"}). The {w("book") === "book" ? "print run" : "number made"} may have been changed after sales began.</p>
      )}
      {newest.length > 0 && (
        <ListCard label="Newest sales" head={<h3 className="rp-stock-new">Newest sales</h3>}>
          <table className="rp-listtable">
            <caption className="rp-sr-only">The newest sales of {item.title}</caption>
            <thead className="rp-sr-only"><tr><th scope="col">Who</th><th scope="col">Where</th><th scope="col">When</th><th scope="col">Total</th></tr></thead>
            <tbody>{newest.map((r) => (
              <tr key={r.key}>
                <td><span className="rp-row-name">{buyerOf(r) || r.channel}</span><span className="rp-row-sub">{count(r.qty)} {unit(w, r.qty)}<span className="rp-narrow">, {dayName(r.date)}</span></span></td>
                <td className="rp-wide">{buyerOf(r) && <PlaceTag channel={r.channel} />}</td>
                <td className="rp-wide">{dayName(r.date)}</td>
                <td className="rp-num">{r.refunded ? "Refunded" : r.gift ? "Gift" : fmt(r.total || 0, r.currency)}</td>
              </tr>
            ))}</tbody>
          </table>
        </ListCard>
      )}
      <SectionCard title={w("Where the copies are")} flush>
        <dl className="rp-stock-where">
          {where.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{count(n)}</dd></div>)}
        </dl>
      </SectionCard>
      {places}
      <SectionCard title="Sold by channel" flush>
        <DataTable columns={channels} rows={item.channels} rowKey={(r) => r.chan} caption={`${item.title}: sales by channel`} stackOnPhone
          empty={<EmptyState inline icon="🛒" title="Nothing sold yet" description="Sales show up here by channel as they are recorded." />} />
      </SectionCard>
      <SectionCard title={"Stockists"} flush>
        <DataTable columns={stores} rows={item.stores} rowKey={(r) => r.id} caption={`${item.title}: at stockists`} stackOnPhone
          empty={<EmptyState inline icon="🏬" title={w("No copies out at stockists")} description="Shipments to stockists show up here." />} />
      </SectionCard>
    </div>
  );
}

/** The shelf at a glance, what to restock first and what leaves fastest; then every item with where its copies are. */
export function StockList({ records, onPick, initialQuery = "", onCountStock, onReorder }: { records: StockroomRecords; onPick: (id: string) => void; initialQuery?: string; onCountStock?: () => void; onReorder?: () => void }) {
  const w = useShopWords();
  const [query, setQuery] = useState(initialQuery);
  const [view, setView] = useState<StockView>("all");
  const photoOf = usePhotoFinder();
  const pace = useMemo(() => paceOf(buildSalesRows(records), shopToday()), [records]);
  const items = useMemo(() => byUrgency(catalogueStock(records), pace), [records, pace]);
  const totals = useMemo(() => totalsOf(items), [items]);
  const found = useMemo(() => searchItems(items, query), [items, query]);
  const shown = useMemo(() => found.filter((i) => inView(i, view, pace.get(i.id))), [found, view, pace]);
  const first = useMemo(() => restockFirst(items, pace), [items, pace]);
  const fastest = useMemo(() => items.filter((i) => pace.get(i.id)).sort((a, b) => (pace.get(b.id) || 0) - (pace.get(a.id) || 0) || a.title.localeCompare(b.title)).slice(0, 3), [items, pace]);
  if (!items.length) return <EmptyState sketch="rows" icon="📦" title={w("No books yet")} description={w("Books you add to the stockroom show up here with their copies and sales.")} action={onCountStock ? <GhostButton onClick={onCountStock}>{w("Count stock")}</GhostButton> : undefined} />;
  const tab = (id: StockView, label: string) => ({ id, label, count: count(found.filter((i) => inView(i, id, pace.get(i.id))).length) });
  const clear = () => { setQuery(""); setView("all"); };
  const firstPace = first ? pace.get(first.id) || 0 : 0;
  return (
    <div className="rp-stock">
      <Board label="Your stock at a glance">
        <BoardTile title="On your shelf" chart="sky" aside={totals.revenue.length ? `${totals.revenue.map((r) => money(r.amount, r.currency)).join(" + ")} sold all time` : undefined} tone="sky">
          <p className="rp-btile-big">{count(totals.onHand)} <small>{unit(w, totals.onHand)}, {count(totals.items)} {totals.items === 1 ? w("book") : w("books")}</small></p>
          <ShelfBar onHand={totals.onHand} away={totals.atStores} sold={totals.sold} />
        </BoardTile>
        {first ? (
          <BoardTile title="Restock first" tone="apricot">
            <button type="button" className="rp-stock-first" onClick={() => onPick(first.id)}>
              <Photo src={photoOf(first)} name={first.title} size={96} />
              <span className="rp-stock-first-name">{first.title}</span>
              <span className="rp-btile-note">{[first.level === "soldout" ? "Sold out" : `${count(first.onHand)} left`, firstPace ? `${count(firstPace)} sold in 30 days` : ""].filter(Boolean).join(", ")}</span>
            </button>
            {onReorder ? <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={onReorder}>What to reorder</SecondaryButton></div> : null}
          </BoardTile>
        ) : (
          <BoardTile title="Restock first" tone="mint"><p className="rp-btile-big" data-size="words">Everything is in stock</p><p className="rp-btile-note">{w("Books show up here when they run low.")}</p></BoardTile>
        )}
        <BoardTile title="Leaving fastest" chart="sky">
          {fastest.length ? <TileList label="Sold the most in 30 days">{fastest.map((i) => <TileRow key={i.id} media={<Photo src={photoOf(i)} name={i.title} size={48} />} name={i.title} note={`${count(pace.get(i.id) || 0)} sold in 30 days`} onOpen={() => onPick(i.id)} />)}</TileList>
            : <p className="rp-btile-empty">Nothing sold in the last 30 days.</p>}
        </BoardTile>
      </Board>
      <ListCard label={w("Books in the stockroom")} head={<>
        <FilterTabs<StockView> label="Show" value={view} onChange={setView} tabs={[tab("all", "All"), tab("low", "Running low"), tab("soldout", "Sold out"), ...(items.some((i) => i.onConsignment > 0) ? [tab("stockists", "At stockists")] : [])]} />
        <SearchField label={w("Search books by title or author")} placeholder={w("Title or author")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </>}>
        {shown.length ? (
          <table className="rp-listtable rp-stock-table">
            <caption className="rp-sr-only">{w("Stock and sales for every book")}</caption>
            <thead><tr>
              <th scope="col" colSpan={2}>{w("Book")}</th>
              <th scope="col" className="rp-wide"><span className="rp-stock-legend"><span data-look="ink">On hand</span><span data-look="accent">At stockists</span><span data-look="soft">Sold</span></span></th>
              <th scope="col">Stock</th>
              <th scope="col" className="rp-num rp-wide">Revenue</th>
            </tr></thead>
            <tbody>
              {shown.map((r) => {
                const words = stockWords(r, pace.get(r.id) || 0);
                return (
                  <tr key={r.id} data-open="" onClick={() => onPick(r.id)}>
                    <td className="rp-stock-photo"><Photo src={photoOf(r)} name={r.title} size={48} /></td>
                    <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); onPick(r.id); }} aria-label={`Open ${r.title}`}>{r.title}</button>
                      <span className="rp-row-sub">{count(r.onHand)} on hand</span></td>
                    <td className="rp-wide rp-stock-parts"><PartBar parts={[
                      { key: "hand", value: r.onHand, name: "On hand", look: "ink" }, { key: "away", value: r.onConsignment, name: "At stockists", look: "accent" }, { key: "sold", value: r.sold, name: "Sold", look: "soft" }]} />
                      <span className="rp-row-sub">{[r.onConsignment ? `${count(r.onConsignment)} at stockists` : "", `${count(r.sold)} sold${r.hasPrintRun ? ` of ${count(r.printed)}` : ""}`, r.writtenOff ? `${count(r.writtenOff)} written off` : ""].filter(Boolean).join(", ")}</span></td>
                    <td>{words.tone === "success" ? <span className="rp-allgood">{words.text}</span> : <StatusBadge glyph={false} tone={words.tone}>{words.text}</StatusBadge>}</td>
                    <td className="rp-num rp-wide">{money(r.revenue, r.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <EmptyState inline icon="🔎" title="Nothing matches" description={w("Try a different title or author.")} action={<GhostButton onClick={clear}>{w("Show every book")}</GhostButton>} />}
      </ListCard>
    </div>
  );
}

export function StockPage({ bookId, load = stockroomApi.load, onOpen, isPage }: { bookId?: string; load?: () => Promise<StockroomRecords>; onOpen?: (page: string) => void; isPage?: (id: string) => boolean }) {
  const w = useShopWords();
  const [records, setRecords] = useState<StockroomRecords | null>(null);
  const [failed, setFailed] = useState<"" | "refused" | "failed">("");
  const [picked, setPicked] = useState<string | null>(bookId || null);
  useEffect(() => { if (bookId) setPicked(bookId); }, [bookId]);
  const read = useCallback(() => {
    setFailed("");
    Promise.resolve().then(load).then(setRecords, (error) => { console.error("Stockroom records could not be read", error); setFailed(isRefusal(error) ? "refused" : "failed"); });
  }, [load]);
  useEffect(read, [read]);
  const items = useMemo(() => (records ? catalogueStock(records) : []), [records]);
  const sales = useMemo(() => (records ? buildSalesRows(records) : []), [records]);
  const photoOf = usePhotoFinder();
  const publisher = hasPublisherTools(useShopSells());
  // The stockroom's records are open to the shop's owner only: a team member is told so, with nothing to retry.
  if (failed === "refused") return <EmptyState icon="🔒" title="Only the owner can see stock and sales" description="The stockroom's records are kept for the shop's owner. Ask them if you need a figure from here." />;
  if (failed) return <ErrorState title="Stock and sales didn't load" description="Check your connection, then try again." onRetry={read} />;
  if (!records) return <LoadingState label={w("Loading your books…")} />;
  const reorder = () => { window.location.hash = `#${REORDER_TAB}`; };
  const countStock = () => {
    if (onOpen && isPage?.("inventory")) onOpen("inventory");
    else if (typeof window !== "undefined") window.location.hash = "#inventory";
  };
  const item = picked ? items.find((i) => i.id === picked) : undefined;
  if (item) {
    const book = (records.books.find((b) => b.id === item.id) || null) as Record<string, any> | null;
    const state = { hist: [], ...(records.states[item.id] || {}) };
    return <StockDetail item={item} sales={sales} photo={photoOf(item)} onBack={() => setPicked(null)} onReorder={reorder} onCountStock={countStock} onRecord={onOpen ? () => onOpen("manual") : undefined} edit={book ? <EditDetailsButton id={item.id} book={book} onSaved={read} /> : undefined} places={<>
      {publisher && <BreakEvenCard item={item} book={book} />}
      <PlacesCard bookId={item.id} book={book} state={state} onSaved={read} />
      {(publisher || item.authorHeld > 0) && <AuthorCopiesCard bookId={item.id} book={book} state={state} onSaved={read} />}
      {(publisher || (book?.profitTiers || []).length > 0 || ((state as Record<string, any>).artistPayouts || []).length > 0) && <AuthorMoneyCard bookId={item.id} book={book} state={state} onSaved={read} />}
    </>} />;
  }
  const currency = String((records.books[0] as Record<string, any> | undefined)?.currency || SHOP_CURRENCY);
  return <div className="rp-stock"><WebsiteOrdersCard />
    {items.length === 0 && <StockroomWelcomeCard onOpen={onOpen} onCountStock={countStock} />}
    <EditDetailsButton inHeader book={{ currency, maxPrint: 100, listPrice: 40, threshold: 10, productionCost: 0 }} onSaved={read} />
    <StockList records={records} onPick={setPicked} onCountStock={countStock} onReorder={reorder} /></div>;
}
