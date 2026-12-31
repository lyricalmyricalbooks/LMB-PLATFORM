// Stockroom › Sales records, drawn by the admin itself (no frame): every sale the stockroom recorded, across items, with
// search, filters, totals and a drawer for one sale. The owner records a sale and voids one here (SaleWriter.tsx,
// rules in recordSale.ts); the reading rules are the stockroom's own (sales.ts).
import { useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";
import { shopShortDay } from "../shopMoments";

import { ActionMenu, Drawer, EmptyState, PageActions, PrimaryButton, SearchField, SecondaryButton, StatusBadge } from "../riso/components";
import { FilterTabs, ListCard, Photo } from "../riso/board";
import { PlaceTag, SalesBoard } from "../SalesBoard";
import { MoreMenu } from "../riso/calm";
import { usePhotoFinder } from "../productPhotos";
import { saveTable } from "../xlsxWriter";
import { copyWord, useShopWords } from "../shopWords";
import { RecordsGate } from "./RecordsGate";
import { RecordSaleDialog } from "./SaleBasket";
import { SaveNoteLine, useStockroomSave, VoidSaleAction } from "./SaleWriter";
import { buildSalesRows, filterSales, NO_FILTER, salesTotals, trendSales, type SaleRow, type SalesFilter } from "./sales";
import type { StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./sales.css";
import { GoToProducts } from "../GoToProducts";

const PAGE = 50;
const money = (n: number | null, code: string) => (n == null ? "—" : fmt(n, code));
/** One line per currency, never added across currencies, and never broken inside a sum. */
function MoneyLines({ by }: { by: Record<string, number> }) {
  const sums = Object.entries(by);
  if (!sums.length) return <>—</>;
  return <span className="rp-sr-amounts" data-many={sums.length > 1 || undefined}>{sums.map(([code, n]) => <span key={code}>{fmt(n, code)}</span>)}</span>;
}
const csvCell = (v: unknown) => {
  let t = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(t)) t = `'${t}`;
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const label = (r: SaleRow) => (r.kind === "consign" ? r.movement : r.num ? `Order ${r.num}` : "Sale");

function Facts({ items }: { items: Array<[string, React.ReactNode]> }) {
  return <dl className="rp-sr-facts">{items.filter(([, v]) => v !== "" && v != null && v !== false).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

function SaleDetail({ row }: { row: SaleRow }) {
  const w = useShopWords();
  const h = row.raw;
  const str = (v: unknown) => (v == null ? "" : String(v));
  const voidedOn = h.voidedAt ? shopShortDay(typeof h.voidedAt === "number" ? new Date(h.voidedAt).toISOString() : String(h.voidedAt)) : "";
  return (
    <div className="rp-sr-detail">
      {row.voided && <p className="rp-sr-note" role="status"><StatusBadge glyph={false} tone="danger">Voided</StatusBadge> {voidedOn ? `Voided on ${voidedOn}. ` : ""}This sale is not counted in any total or stock figure.</p>}
      {row.pendingArtist && <p className="rp-sr-note" role="status"><StatusBadge glyph={false} tone="warning">Pending</StatusBadge> Entered by the artist and waiting to be settled.</p>}
      <Facts items={row.kind === "consign" ? [
        [w("Book"), row.bookTitle], ["What happened", row.movement], ["Date", shopShortDay(row.date)], [w("Copies"), row.qty], ["Notes", row.notes], [w("Copies") + " left after this", row.after],
      ] : [
        ["Order", row.num], [w("Book"), row.bookTitle], ["Channel", row.refunded ? `${row.channel} (refunded)` : row.gift ? "Gift (no charge)" : row.channel], ["Date", shopShortDay(row.date)],
        [w("Copies"), row.qty], ["Price each", row.gift ? "" : money(row.unit, row.currency)], ["Total", row.gift ? "" : money(row.total, row.currency)],
        ["Recorded in", row.foreignCurrency ? `${row.currency}, not the ${row.bookCurrency} this ${w("book")} is priced in now` : ""],
        ["Payment", row.payment], ["Customer", str(h.shipName || h.customer)], ["Email", str(h.shipEmail || h.email)],
        ["Shipped", h.shipped ? (h.shippedDate ? `Yes, ${shopShortDay(String(h.shippedDate))}` : "Yes") : ""], ["Invoice", str(h.invoiceNum)], ["Website order", str(h.webOrderId)],
        ["Entered by", row.enteredBy === "Publisher" ? "You or your team" : row.enteredBy === "Artist" ? w("The author") : row.enteredBy], ["Notes", row.notes], [w("Copies") + " left after this sale", row.after],
      ]} />
    </div>
  );
}

// The toolbar's When menu (calmer admin plan: channel and dates in the toolbar). Days are the shop's own calendar days.
const PERIODS = [
  { id: "all", label: "All time" },
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "year", label: "This year" },
] as const;
type PeriodId = (typeof PERIODS)[number]["id"];
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function periodRange(id: PeriodId): { from: string; to: string } {
  if (id === "all") return { from: "", to: "" };
  const today = new Date();
  if (id === "year") return { from: `${today.getFullYear()}-01-01`, to: "" };
  const start = new Date(today); start.setDate(start.getDate() - (Number(id) - 1));
  return { from: isoDay(start), to: "" };
}

export function SalesRecords({ records: loaded }: { records: StockroomRecords }) {
  const w = useShopWords();
  // What the page shows: the records as read, then each saved item's records as the save returned them.
  const [records, setRecords] = useState(loaded);
  const save = useStockroomSave((bookId, state) => setRecords((r) => ({ ...r, states: { ...r.states, [bookId]: state } })));
  const [recording, setRecording] = useState(false);
  const all = useMemo(() => buildSalesRows(records), [records]);
  const [filter, setFilter] = useState<SalesFilter>(NO_FILTER);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<SaleRow | null>(null);
  const set = (patch: Partial<SalesFilter>) => { setFilter((f) => ({ ...f, ...patch })); setLimit(PAGE); };
  const period = PERIODS.find((p) => { const r = periodRange(p.id); return r.from === filter.from && r.to === filter.to; })?.id ?? "all";
  const { rows, inScope, described } = useMemo(() => filterSales(all, filter), [all, filter]);
  const totals = useMemo(() => salesTotals(rows), [rows]);
  const channels = useMemo(() => [...new Set(all.map((r) => r.channel))].sort(), [all]);

  const recordButton = records.books.length > 0 && <PrimaryButton onClick={() => { save.clear(); setRecording(true); }} disabled={save.busy}>Record a sale</PrimaryButton>;
  const dialog = <RecordSaleDialog open={recording} onClose={() => setRecording(false)} records={records} save={save} />;

  const filtered = filter.search.trim() || filter.channel || filter.bookId || filter.from || filter.to || filter.hideVoided;
  const clear = () => { setFilter(NO_FILTER); setLimit(PAGE); };
  const photoOf = usePhotoFinder();
  const sold = useMemo(() => trendSales(rows), [rows]);
  // The filters along the list count what each would show with the search and dates as they are.
  const perChannel = useMemo(() => {
    const open = filterSales(all, { ...filter, channel: "" }).rows;
    const by = new Map<string, number>();
    open.forEach((r) => by.set(r.channel, (by.get(r.channel) || 0) + 1));
    return { all: open.length, by };
  }, [all, filter]);
  const tabs = channels.slice().sort((a, b) => (perChannel.by.get(b) || 0) - (perChannel.by.get(a) || 0) || a.localeCompare(b));
  // Four places fit beside the search; the rest are in a menu.
  const moreTabs = tabs.length > 4 ? tabs.slice(3) : [];
  const download = () => {
    const head = ["Date", "Order", w("Book"), "Channel", w("Copies"), "Total", "Currency", "Voided"];
    const lines = rows.map((r) => [r.date, r.num || "", r.bookTitle, r.channel, r.qty, r.gift ? 0 : r.total ?? "", r.currency, r.voided ? "yes" : ""]);
    saveTable(`sales-${new Date().toISOString().slice(0, 10)}`, [head, ...lines].map((l) => l.map(csvCell).join(",")).join("\n"), "csv", "Sales");
  };
  return (
    <div className="rp-sr">
      <PageActions>
        <MoreMenu actions={[rows.length > 0 && { label: "Download CSV", onSelect: download }]} />
        {recordButton}
      </PageActions>
      <SaveNoteLine note={recording ? null : save.note} />
      {dialog}
      {all.length > 0 && (
        <SalesBoard title={`Takings, ${(PERIODS.find((p) => p.id === period)?.label || "All time").toLowerCase()}`} aside={totals.sales === 1 ? "1 sale" : `${totals.sales.toLocaleString()} sales`}
          taken={<MoneyLines by={totals.revenue} />} note={[totals.gifts ? `${totals.gifts} given away` : "", totals.refunded ? `${totals.refunded} refunded` : "", totals.voided ? `${totals.voided} voided, not counted` : ""].filter(Boolean).join(", ")}
          sales={sold} today={isoDay(new Date())} from={filter.from} money={(n, code) => fmt(n, code)} photoOf={photoOf} />
      )}
      {all.length ? (
        <ListCard label="Sales" head={<>
          {channels.length > 1 && <FilterTabs<string> label="Where it sold" value={filter.channel} onChange={(channel) => set({ channel })}
            tabs={[{ id: "", label: "All", count: perChannel.all }, ...tabs.map((c) => ({ id: c, label: c, count: perChannel.by.get(c) || 0, narrow: moreTabs.includes(c) }))]} />}
          {all.length > PAGE && <SearchField label="Search sales" placeholder={w("Order, book or note")} value={filter.search} onChange={(e) => set({ search: e.target.value })} />}
          {moreTabs.length > 0 && <span className="rp-wide-only"><ActionMenu label="More places" text={moreTabs.includes(filter.channel) ? filter.channel : "More places"} pressed={moreTabs.includes(filter.channel)}
            actions={moreTabs.map((c) => ({ label: c, hint: String(perChannel.by.get(c) || 0), checked: filter.channel === c, onSelect: () => set({ channel: c }) }))} /></span>}
          <ActionMenu label="When" text={PERIODS.find((p) => p.id === period)?.label ?? "All time"} pressed={period !== "all"}
            actions={PERIODS.map((p) => ({ label: p.label, checked: period === p.id, onSelect: () => set(periodRange(p.id)) }))} />
        </>}>
      {rows.length ? (
        <>
          <table className="rp-listtable rp-sr-table">
            <caption className="rp-sr-only">Sales records</caption>
            <thead className="rp-sr-only"><tr><th scope="col">Photo</th><th scope="col">{w("Book")}</th><th scope="col">Channel</th><th scope="col">{w("Copies")}</th><th scope="col">Total</th></tr></thead>
            <tbody>
              {rows.slice(0, limit).map((r) => (
                <tr key={r.key} data-open="" className={r.voided ? "rp-sr-voided" : undefined} onClick={() => setOpen(r)}>
                  <td className="rp-sr-photo"><Photo src={photoOf({ id: r.bookId, title: r.bookTitle })} name={r.bookTitle} size={48} /></td>
                  <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); setOpen(r); }}>{r.bookTitle}<span className="rp-sr-only">, {label(r)}, {shopShortDay(r.date)}</span></button>
                    <span className="rp-row-sub">{[r.kind === "consign" ? r.movement : r.num ? `Order ${r.num}` : "", shopShortDay(r.date)].filter(Boolean).join(", ")}{r.voided && <> <StatusBadge glyph={false} tone="danger">Voided</StatusBadge></>}{r.pendingArtist && <> <StatusBadge glyph={false} tone="warning">Pending</StatusBadge></>}</span></td>
                  <td className="rp-wide"><PlaceTag channel={r.channel} /></td>
                  <td className="rp-wide rp-sr-quiet">{r.kind === "consign" || r.gift || r.qty === 1 ? `${r.qty} ${copyWord(w, r.qty)}` : `${r.qty} at ${money(r.unit, r.currency)}`}</td>
                  <td className="rp-num">{r.kind === "consign" ? <span className="rp-sr-quiet">No sale</span> : r.refunded ? "Refunded" : r.gift ? "Gift" : money(r.total, r.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > limit && (
            <p className="rp-sr-more"><SecondaryButton onClick={() => setLimit((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - limit)} more</SecondaryButton> <span>Showing {limit} of {rows.length}</span></p>
          )}
        </>
      ) : (
        <EmptyState inline icon="🔍" title="No sales match" description={`${inScope ? `${inScope} in this view` : "Nothing in this view"}. ${described.active ? described.detail : ""}`}
          action={filtered ? <SecondaryButton onClick={clear}>Show every sale</SecondaryButton> : undefined} />
      )}
        </ListCard>
      ) : (
        <EmptyState sketch="rows" tone="mint" icon="🧾" title="No sales recorded yet" description={w("Sales the stockroom records, at a book fair, from your website or by hand, appear here." + (records.books.length ? "" : " Add a book first."))} action={recordButton || <GoToProducts />} />
      )}

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? label(open) : "Sale"} description={open ? `${open.bookTitle} · ${shopShortDay(open.date)}` : undefined}>
        {open && <SaleDetail row={open} />}
        {open && open.kind === "sale" && (
          <div className="rp-sr-void">
            <VoidSaleAction raw={open.raw} bookId={open.bookId} title={open.bookTitle} save={save} onDone={() => setOpen(null)} />
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function SalesPage() {
  return <RecordsGate what="the sales records">{(records) => <SalesRecords records={records} />}</RecordsGate>;
}
