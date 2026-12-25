// Stockroom › Sales › All sales, in the combined admin only (shop + stockroom plan; docs/combined-admin.md step 3; moved
// from Orders by the calmer admin plan, choice B, so there is one list of every sale): website orders beside the fairs,
// stockists, invoices and hand-entered sales the stockroom recorded, with a Where menu, a When menu and a search. A sale opens as a drawer (SaleStory.tsx), whose button leads to its order, or to the book in the stockroom, where
// sales are changed. The stockroom stays the master count, so its sales are asked of it (stockroomBridge.ts).
import { useEffect, useMemo, useState } from "react";
import { ActionMenu, DataTable, EmptyState, ErrorState, LoadingState, PageActions, SearchField, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { FilterTabs, ListCard, Photo } from "./riso/board";
import { MoreMenu, NotesLine } from "./riso/calm";
import { PlaceTag, SalesBoard } from "./SalesBoard";
import { SaleStory } from "./SaleStory";
import { usePhotoFinder } from "./productPhotos";
import { shopDayKey } from "../lib/shopDay";
import { getOrdersCached } from "./ordersCache";
import { stockroomBridge, type StockroomSale } from "./stockroomBridge";
import { useShopWords } from "./shopWords";
import {
  FAIR_CHANNEL, PERIODS, channelCounts, channelId, fairDays, inChannel, mergeSales, saleTotals, salesCsv, salesCsvName, sinceFor, stockroomSaleRows, trendSales, websiteSaleRows,
  type FairDay, type PeriodId, type SaleRow,
} from "./salesList";
import { channelWords } from "./channelWords";
import { money } from "./StockroomBookPanel";
import { SHOP_CURRENCY } from "./moneySign";
import "./stockroom/sales.css";

const PAGE_SIZE = 100;
const day = (key: string) => (key ? new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—");

type StockroomState = { sales: StockroomSale[]; partial: boolean } | "loading" | "failed" | "refused";

export function AllSales({ onOpenOrder }: { onOpenOrder: (id: string) => void }) {
  const w = useShopWords();
  const [period, setPeriod] = useState<PeriodId>("90");
  const [channel, setChannel] = useState("");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [orders, setOrders] = useState<any[] | null | "failed">(null);
  const [stockroom, setStockroom] = useState<StockroomState>("loading");
  const [tries, setTries] = useState(0);
  const [picked, setPicked] = useState<SaleRow | null>(null);
  const since = useMemo(() => sinceFor(period), [period]);

  useEffect(() => {
    let alive = true;
    getOrdersCached().then((o: any[]) => { if (alive) setOrders(o); }).catch(() => { if (alive) setOrders("failed"); });
    return () => { alive = false; };
  }, [tries]);
  useEffect(() => {
    let alive = true;
    setStockroom("loading");
    let again: number | undefined;
    const ask = (more: number) => stockroomBridge.askUntil<{ rows: StockroomSale[]; partial: boolean } | { refused: true }>({ what: "sales", since }).then((answer) => {
      if (!alive) return;
      if (!answer) setStockroom((s) => (typeof s === "object" ? s : "failed"));
      else if ("refused" in answer) setStockroom("refused");
      else {
        setStockroom({ sales: Array.isArray(answer.rows) ? answer.rows : [], partial: !!answer.partial });
        // Some books' records were still loading: ask again a little later, a few times.
        if (answer.partial && more > 0) again = window.setTimeout(() => { void ask(more - 1); }, 5_000);
      }
    });
    void ask(3);
    return () => { alive = false; window.clearTimeout(again); };
  }, [since, tries]);
  useEffect(() => { setShown(PAGE_SIZE); }, [period, channel, search]);

  const rows = useMemo(() => mergeSales(
    Array.isArray(orders) ? websiteSaleRows(orders, since) : [],
    typeof stockroom === "object" ? stockroomSaleRows(stockroom.sales) : [],
  ), [orders, stockroom, since]);
  const channels = useMemo(() => channelCounts(rows), [rows]);
  // A channel that has no sales in a shorter period falls back to every channel.
  const active = channel && channels.some((c) => c.id === channel) ? channel : "";
  const visible = useMemo(() => {
    const inIt = inChannel(rows, active);
    const q = search.trim().toLowerCase();
    return q ? inIt.filter((r) => `${r.what} ${r.who || ""} ${r.orderId || ""}`.toLowerCase().includes(q)) : inIt;
  }, [rows, active, search]);
  const totals = useMemo(() => saleTotals(visible), [visible]);
  const sold = useMemo(() => trendSales(visible), [visible]);
  const photoOf = usePhotoFinder();
  // Fair days side by side, on the fairs tab: which fairs earn their table fee.
  const fairs = useMemo(() => (active === channelId(FAIR_CHANNEL) ? fairDays(visible) : []), [visible, active]);

  if (orders === null && stockroom === "loading") return <LoadingState label="Gathering every sale…" />;
  if (orders === "failed" && (stockroom === "failed" || stockroom === "refused")) {
    return <ErrorState title="Sales could not be loaded" description="Neither the website's orders nor the stockroom answered. Check the connection and try again." onRetry={() => setTries((n) => n + 1)} />;
  }

  const notes = [
    orders === "failed" && "The website's orders couldn't be loaded, so only the stockroom's sales show.",
    orders === null && "Still loading the website's orders…",
    stockroom === "loading" && "Still asking the stockroom for its sales…",
    stockroom === "failed" && "The stockroom didn't answer, so only website orders show. It may still be opening, or this device is offline.",
    stockroom === "refused" && w("The stockroom on this device is signed in as an author, so only website orders show."),
    typeof stockroom === "object" && stockroom.partial && w("Some books' records in the stockroom are still loading, so a few sales may be missing."),
  ].filter(Boolean) as string[];

  const goTo = (r: SaleRow) => {
    if (r.orderId) onOpenOrder(r.orderId);
    else if (r.bookId) stockroomBridge.openBook("history", r.bookId);
  };
  const open = (r: SaleRow) => setPicked(r);
  const takingsText = (t: FairDay["takings"]) => (t.length ? t.map((x) => money(x.amount, x.cur)).join(" + ") : money(0, SHOP_CURRENCY));
  const fairColumns = [
    { key: "date", header: "Day", render: (d: FairDay) => <span style={{ whiteSpace: "nowrap" }}>{day(d.date)}</span> },
    { key: "fair", header: "Fair", lead: true, render: (d: FairDay) => d.fair || <span style={{ color: "var(--rp-text-muted)" }}>Not named</span> },
    { key: "sales", header: "Sales", numeric: true, render: (d: FairDay) => d.sales },
    { key: "copies", header: "Copies", numeric: true, render: (d: FairDay) => d.copies },
    { key: "takings", header: "Takings", numeric: true, render: (d: FairDay) => takingsText(d.takings) },
    { key: "best", header: "Best seller", phone: "label" as const, render: (d: FairDay) => (d.best ? `${d.best.title} (${d.best.qty})` : "—") },
  ];
  const periodLabel = PERIODS.find((p) => p.id === period)?.label || "";
  const channelLabel = channels.find((c) => c.id === active)?.label || "Everywhere";
  // Four places fit beside the search; a shop that sells in more finds the rest in a menu.
  const morePlaces = channels.length > 4 ? channels.slice(3) : [];
  const copies = (n: number) => `${n.toLocaleString()} ${n === 1 ? (w("copies") === "copies" ? "copy" : "item") : w("copies")}`;
  // The rows on screen, every one (not only the first hundred), as a spreadsheet for the books or an accountant.
  const download = () => {
    const url = URL.createObjectURL(new Blob([salesCsv(visible, { period: periodLabel, channel: channelLabel, words: w })], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = salesCsvName(active, period); a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  // Each currency on a line of its own, sized to the tile (sales.css), so a sum never breaks in the middle.
  const takings = (
    <span className="rp-sr-amounts" data-many={totals.takings.length > 1 || undefined}>
      {totals.takings.length ? totals.takings.map((t) => <span key={t.cur}>{money(t.amount, t.cur)}</span>) : <span>{money(0, SHOP_CURRENCY)}</span>}
    </span>
  );

  return (
    <div className="rp-stack rp-sr">
      <PageActions>
        <MoreMenu actions={[visible.length > 0 && { label: "Download spreadsheet", onSelect: download }]} />
      </PageActions>
      <SalesBoard title={period === "all" ? "Takings, every sale" : `Takings, ${periodLabel.toLowerCase()}`} aside={copies(totals.copies)}
        taken={takings} note={w("Books only, after refunds")} sales={sold} today={shopDayKey(Date.now())} from={since} money={money} photoOf={photoOf} />
      <NotesLine notes={notes} />
      {fairs.length > 0 && (
        <SectionCard title="Fair days side by side" description="One line for each fair day in this period. Name the fair on the Till and it shows here.">
          <DataTable caption="Fair days" rowKey={(d) => d.key} rows={fairs} columns={fairColumns} stackOnPhone />
        </SectionCard>
      )}
      <ListCard label="Every sale" head={<>
        <FilterTabs<string> label="Where it sold" value={active} onChange={setChannel}
          tabs={[{ id: "", label: "Everywhere", count: rows.length }, ...channels.map((c) => ({ id: c.id, label: c.label, count: c.count, narrow: morePlaces.includes(c) }))]} />
        <SearchField label="Search sales" placeholder="Search sales" value={search} onChange={(e) => setSearch(e.target.value)} />
        {morePlaces.length > 0 && <span className="rp-wide-only"><ActionMenu label="More places" text={morePlaces.find((c) => c.id === active)?.label || "More places"} pressed={morePlaces.some((c) => c.id === active)}
          actions={morePlaces.map((c) => ({ label: c.label, hint: String(c.count), checked: active === c.id, onSelect: () => setChannel(c.id) }))} /></span>}
        <ActionMenu label="When" text={periodLabel} pressed={period !== "90"}
          actions={PERIODS.map((p) => ({ label: p.label, checked: period === p.id, onSelect: () => setPeriod(p.id) }))} />
      </>}>
        {visible.length ? (
          <table className="rp-listtable rp-sr-table">
            <caption className="rp-sr-only">Every sale</caption>
            <thead className="rp-sr-only"><tr><th scope="col">Photo</th><th scope="col">{w("What sold")}</th><th scope="col">Who</th><th scope="col">Channel</th><th scope="col">Date</th><th scope="col">Takings</th></tr></thead>
            <tbody>
              {visible.slice(0, shown).map((r) => (
                <tr key={r.key} data-open="" onClick={() => open(r)}>
                  <td className="rp-sr-photo"><Photo src={photoOf(r.lines?.[0] || { id: r.bookId, title: r.what })} name={r.what} size={48} /></td>
                  <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); open(r); }}>{r.what}</button>
                    <span className="rp-row-sub">{copies(r.qty)}<span className="rp-narrow">, {day(r.date)}</span></span></td>
                  <td className="rp-wide">{r.who}</td>
                  <td className="rp-wide"><PlaceTag channel={channelWords(r.channel)} />{r.refunded ? <> <StatusBadge tone="warning" glyph={false}>Refunded</StatusBadge></> : null}</td>
                  <td className="rp-wide rp-sr-quiet">{day(r.date)}</td>
                  <td className="rp-num">{money(r.amount, r.cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState inline title="No sales in this period" description="Website orders, fair sales, stockists and invoices all show here." action={(active || search || period !== "all") ? <SecondaryButton size="sm" onClick={() => { setChannel(""); setSearch(""); setPeriod("all"); }}>Show all sales</SecondaryButton> : undefined} />}
        {visible.length > shown && (
          <p className="rp-sr-more"><SecondaryButton onClick={() => setShown((n) => n + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, visible.length - shown)} more</SecondaryButton> <span>Showing {shown} of {visible.length}</span></p>
        )}
      </ListCard>
      {picked && <SaleStory row={picked} rows={rows} order={picked.orderId && Array.isArray(orders) ? orders.find((o) => o.id === picked.orderId) : undefined} onClose={() => setPicked(null)} onOpen={() => goTo(picked)} />}
    </div>
  );
}
