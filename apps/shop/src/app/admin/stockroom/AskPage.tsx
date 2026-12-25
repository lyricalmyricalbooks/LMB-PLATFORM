// Stockroom › Ask about your sales, drawn by the admin itself (read-only). Ready-made questions answered straight from
// your records by the stockroom's own read-only tools (the ones its assistant is grounded in), so nothing is sent
// anywhere and no AI key is needed. Typing a question in your own words is not part of this page yet.
import { wholeShares } from "../wholeShares";
import { useMemo, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";

import { DataTable, Drawer, EmptyState, GhostButton, MetricCard, PageActions, SecondaryButton, SectionCard, SelectField, StatusBadge, Tabs } from "../riso/components";
import { lowStockThreshold } from "../inventoryInsights";
import { buildReorder, COVER_WEEKS } from "../reorderList";
import { REORDER_TAB } from "../combined";
import { usePhotoFinder } from "../productPhotos";
import { Bars, Board, BoardTile, Meter, Photo, RankBars } from "../riso/board";
import { channelTile } from "../salesTrend";
import { sellsBooks } from "../../../shared/shopSells";
import { buildSalesRows } from "./sales";
import { copyWord, useShopSells, useShopWords } from "../shopWords";
import { RecordsGate } from "./RecordsGate";
import { useRatedRecords } from "./taxRates";
import { ASK_QUESTIONS, askModel, sourcesOf, type AskId } from "./moneyReports";
import { stockroomApi, type StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./money.css";
import "./boards.css";
import { SHOP_CURRENCY } from "../moneySign";

type Row = Record<string, any>;
const SEVERITY = { high: "danger", medium: "warning", low: "neutral" } as const;

function Answer({ id, data }: { id: AskId; data: Row }) {
  const w = useShopWords();
  const cutNote = data.truncated ? <p className="rp-money-note">Showing {data.returned} of {data.matched} rows. The totals count all of them.</p> : null;
  if (data.error) return <EmptyState inline title="This couldn't be answered" description={String(data.error)} />;
  if (id === "sold") {
    return (
      <>
        <div className="rp-grid-metrics">{(data.totalsByCurrency as Row[]).map((t) => <MetricCard key={t.code} label={`Sold in ${t.code}`} value={fmt(t.revenue, t.code)} footer={`${t.units} ${copyWord(w, t.units)}`} />)}</div>
        <SectionCard title="By place sold" flush>
          <DataTable stackOnPhone caption="Sales by place" rowKey={(c) => c.channel} rows={data.byChannel as Row[]} empty={<EmptyState inline title="No sales in this period" />}
            columns={[{ key: "c", header: "Place", lead: true, render: (c) => c.channel }, { key: "u", header: w("Copies"), numeric: true, render: (c) => c.units }, { key: "r", header: "Takings", numeric: true, render: (c) => (c.currencies as string[]).map((code) => fmt(c.revenue, code)).join(" / ") }]} />
        </SectionCard>
        <SectionCard title={w("By book")} flush>
          <DataTable stackOnPhone caption="Sales by item" rowKey={(b) => b.bookId} rows={data.byBook as Row[]} empty={<EmptyState inline title="No sales in this period" />}
            columns={[{ key: "b", header: w("Book"), lead: true, render: (b) => b.book }, { key: "u", header: w("Copies"), numeric: true, render: (b) => b.units }, { key: "r", header: "Takings", numeric: true, render: (b) => fmt(b.revenue, b.currency) }]} />
        </SectionCard>
        <p className="rp-money-note">{data.note}</p>
      </>
    );
  }
  if (id === "spent") {
    return (
      <>
        <div className="rp-grid-metrics">
          {(data.totalsByCurrency as Row[]).map((t) => <MetricCard key={t.code} label={`Spent in ${t.code}`} value={fmt(t.revenue, t.code)} />)}
          <MetricCard label="No receipt" value={String(data.missingReceipts)} tone={data.missingReceipts ? "warn" : undefined} />
        </div>
        <SectionCard title="By category" flush>
          <DataTable stackOnPhone caption="Spending by category" rowKey={(c) => c.category} rows={data.byCategory as Row[]} empty={<EmptyState inline title="No expenses in this period" />}
            columns={[{ key: "c", header: "Category", lead: true, render: (c) => c.category }, { key: "n", header: "Entries", numeric: true, render: (c) => c.count }, { key: "t", header: "Total", numeric: true, render: (c) => ((c.currencies as string[]).length === 1 ? fmt(c.total, c.currencies[0]) : `${fmt(c.total, SHOP_CURRENCY)} (as recorded)`) }]} />
        </SectionCard>
        {cutNote}
      </>
    );
  }
  if (id === "cash") {
    return (
      <div className="rp-grid-metrics">
        <MetricCard label="Money in" value={fmt(data.totals.incomeCAD, SHOP_CURRENCY)} tone="gold" />
        <MetricCard label="Money out" value={fmt(data.totals.expensesCAD, SHOP_CURRENCY)} />
        <MetricCard label="Net" value={fmt(data.totals.netCAD, SHOP_CURRENCY)} tone={data.totals.netCAD < 0 ? "danger" : undefined} footer={data.totals.rowsWithMissingRate ? `${data.totals.rowsWithMissingRate} lines have no exchange rate` : undefined} />
      </div>
    );
  }
  if (id === "events") {
    return (
      <>
        <DataTable stackOnPhone caption="Fairs and trips" rowKey={(e) => e.name} rows={data.rows as Row[]} empty={<EmptyState title="No fairs or trips" description="Tag expenses with a trip in the Tax centre and it shows here." />}
          columns={[
            { key: "n", header: "Event", lead: true, render: (e) => e.name },
            { key: "d", header: "Dates", render: (e) => (e.startDate ? `${e.startDate}${e.endDate && e.endDate !== e.startDate ? ` to ${e.endDate}` : ""}` : "-") },
            { key: "s", header: "Spent", phone: "end", numeric: true, render: (e) => fmt(e.spendCAD, SHOP_CURRENCY) },
            { key: "u", header: "Copies sold", numeric: true, render: (e) => e.salesUnits },
            { key: "m", header: "Margin", numeric: true, render: (e) => (e.marginCAD == null ? "-" : fmt(e.marginCAD, SHOP_CURRENCY)) },
          ]} />
        {cutNote}
      </>
    );
  }
  if (id === "stock") {
    return (
      <DataTable stackOnPhone caption="Stock" rowKey={(b) => b.bookId} rows={data.rows as Row[]} empty={<EmptyState title={w("No books yet")} />}
        columns={[
          { key: "t", header: w("Book"), lead: true, render: (b) => b.title },
          { key: "o", header: "On hand", phone: "end", numeric: true, render: (b) => b.onHand },
          { key: "p", header: "Print run", numeric: true, render: (b) => b.printRun || "-" },
          { key: "l", header: "Running low at", numeric: true, render: (b) => b.lowStockThreshold || "-" },
        ]} />
    );
  }
  if (id === "wrong") {
    return (
      <>
        <p className="rp-money-note">{data.scanned} expenses checked.</p>
        <DataTable stackOnPhone caption="Things that look wrong" rowKey={(f) => `${f.kind}:${f.expenseId}:${f.date}:${f.description}`} rows={data.rows as Row[]}
          empty={<EmptyState icon="✅" title="Nothing looks wrong" description="Every rule passed on the expenses checked." />}
          columns={[
            { key: "s", header: "How much", phone: "act", render: (f) => <StatusBadge tone={SEVERITY[f.severity as keyof typeof SEVERITY]}>{f.severity}</StatusBadge> },
            { key: "d", header: "Expense", lead: true, render: (f) => `${fmtD(f.date)} · ${f.description}` },
            { key: "x", header: "What's wrong", render: (f) => f.detail },
          ]} />
        {cutNote}
      </>
    );
  }
  return (
    <>
      <DataTable stackOnPhone caption="Costs that may be missing" rowKey={(g) => g.id} rows={data.rows as Row[]}
        empty={<EmptyState icon="✅" title="Nothing obviously missing" />}
        columns={[
          { key: "t", header: "Cost", lead: true, render: (g) => g.title },
          { key: "d", header: "Why", render: (g) => g.detail },
          { key: "a", header: "About", numeric: true, render: (g) => (g.likelyAmount == null ? "-" : fmt(g.likelyAmount, SHOP_CURRENCY)) },
        ]} />
      <p className="rp-money-note">These are gaps in your own records, not tax advice.</p>
    </>
  );
}

export function AskView({ records, now }: { records: StockroomRecords; now?: Date }) {
  const sources = useMemo(() => sourcesOf(records), [records]);
  const years = useMemo(() => {
    const set = new Set<string>();
    for (const t of [...Object.values(records.states).flatMap((s) => [...((s.hist as Row[]) || []), ...((s.expenses as Row[]) || [])]), ...(((records.taxCenter?.businessExpenses as Row[]) || []))]) {
      const y = String(t?.date || "").slice(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    }
    return [...set].sort().reverse();
  }, [records]);
  const [id, setId] = useState<AskId>("sold");
  const [year, setYear] = useState("all");
  const data = useMemo(() => askModel(sources, id, year, now), [sources, id, year, now]);
  return (
    <div className="rp-money">
      <div className="rp-filter-bar">
        <SelectField label="Period" value={year} onChange={(e) => setYear(e.target.value)} disabled={id === "stock" || id === "missing"}>
          <option value="all">All time</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </SelectField>
      </div>
      <Tabs label="Questions" tabs={ASK_QUESTIONS.map((q) => ({ id: q.id, label: q.label }))} value={id} onChange={setId} />
      <div role="tabpanel" aria-label={ASK_QUESTIONS.find((q) => q.id === id)?.label} className="rp-money-answer"><Answer id={id} data={data} /></div>
    </div>
  );
}

const DAY = 24 * 60 * 60 * 1000;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

/** Money › Insights: what sold best over 90 days and when, where it sold, the busiest day, then what is worth knowing. */
export function InsightsView({ records, now = new Date(), onOpen }: { records: StockroomRecords; now?: Date; onOpen?: (page: string) => void }) {
  const w = useShopWords();
  const books = sellsBooks(useShopSells());
  const photoOf = usePhotoFinder();
  const [asking, setAsking] = useState(false);
  const { seller, weeks, places, total, days, notes } = useMemo(() => {
    const dayAgo = (n: number) => new Date(now.getTime() - n * DAY).toISOString().slice(0, 10);
    const from = dayAgo(90);
    const sold = buildSalesRows(records).filter((r) => r.kind === "sale" && !r.voided && !r.gift && r.date >= from && r.date <= dayAgo(0));
    const tally = (key: (r: (typeof sold)[number]) => string) => {
      const by = new Map<string, number>();
      sold.forEach((r) => by.set(key(r), (by.get(key(r)) || 0) + r.qty));
      return [...by.entries()].sort((a, b) => b[1] - a[1]);
    };
    const best = tally((r) => r.bookTitle)[0] || null;
    // Thirteen weeks, the last one ending today.
    const starts = Array.from({ length: 13 }, (_, i) => dayAgo((12 - i) * 7 + 6));
    const perDay = WEEKDAYS.map((_, i) => sold.filter((r) => (new Date(`${r.date}T12:00:00Z`).getUTCDay() + 6) % 7 === i).reduce((n, r) => n + r.qty, 0));
    const reorder = buildReorder({ stockroom: records, shopBooks: [], paidOrders: [], shopThreshold: lowStockThreshold(null), now: now.getTime() });
    return {
      seller: best ? { title: best[0], qty: best[1] } : null,
      weeks: best ? starts.map((start, i) => ({ start, qty: sold.filter((r) => r.bookTitle === best[0] && r.date >= start && (i === 12 || r.date < starts[i + 1])).reduce((n, r) => n + r.qty, 0) })) : [],
      places: tally((r) => r.channel),
      total: sold.reduce((n, r) => n + r.qty, 0),
      days: perDay,
      notes: reorder.map((r) => {
        const left = r.weeksLeft === null ? null : Math.max(1, Math.round(r.weeksLeft));
        return {
          key: r.key, title: r.title, weeks: r.onHand <= 0 ? 0 : r.weeksLeft,
          text: r.onHand <= 0 ? "Sold out" : left !== null ? `Sells out in about ${left} ${left === 1 ? "week" : "weeks"}` : "Running low",
          urgent: r.onHand <= 0 || (r.weeksLeft !== null && r.weeksLeft < 2),
        };
      }),
    };
  }, [records, now]);
  const topWeek = weeks.reduce((m, b, i, all) => (b.qty > all[m].qty ? i : m), 0);
  const topDay = days.reduce((m, n, i, all) => (n > all[m] ? i : m), 0);
  const sellerPhoto = seller ? photoOf(seller) : "";
  const nothing = <p className="rp-btile-empty">No sales in the last 90 days.</p>;
  return (
    <div className="rp-money">
      <PageActions><SecondaryButton onClick={() => setAsking(true)}>Ask about your sales</SecondaryButton></PageActions>
      <Board label="The last 90 days">
        <BoardTile title={w("Best seller")} aside="Last 90 days" tone="mint" media={sellerPhoto ? <Photo src={sellerPhoto} name={seller!.title} /> : undefined}>
          {seller ? <>
            <p className="rp-btile-big" data-size="name">{seller.title}</p>
            <p className="rp-btile-line">{seller.qty} sold</p>
            <Bars tone="ink" ends label={`${seller.title}, sold each week`} bars={weeks.map((b, i) => ({ key: b.start, value: b.qty, strong: i === topWeek, tip: `Week from ${shortDay(b.start)}: ${b.qty}`, axis: i === 0 ? shortDay(b.start) : i === weeks.length - 1 ? "This week" : undefined }))} />
          </> : <p className="rp-btile-big" data-size="words">No sales yet</p>}
        </BoardTile>
        <BoardTile title="Best channel" chart="sky">
          {places.length ? <>
            <p className="rp-btile-big" data-size="name">{places[0][0]}</p>
            <RankBars label="Share of what sold in each place" rows={wholeShares(places.map(([, qty]) => qty), total).slice(0, 4).map((pct, i) => ({ key: places[i][0], name: places[i][0], value: places[i][1], text: `${pct}%`, tone: channelTile(places[i][0]) }))} />
          </> : nothing}
        </BoardTile>
        <BoardTile title="Busiest day" chart="lilac">
          {total ? <>
            <p className="rp-btile-big" data-size="name">{WEEKDAYS[topDay]}</p>
            <Bars label="Sold on each day of the week" bars={days.map((n, i) => ({ key: WEEKDAYS[i], value: n, strong: i === topDay, tip: `${WEEKDAYS[i]}: ${n} sold`, axis: WEEKDAYS[i][0] }))} />
          </> : nothing}
        </BoardTile>
      </Board>
      <section className="rp-listcard" aria-labelledby="rp-worth-title">
        <div className="sb-listhead">
          <h2 id="rp-worth-title">Worth knowing</h2>
          {onOpen && notes.length > 0 && <GhostButton size="sm" onClick={() => onOpen(REORDER_TAB)}>{books ? "What to reprint" : "What to reorder"}</GhostButton>}
        </div>
        {notes.length ? (
          <table className="rp-listtable">
            <caption className="rp-sr-only">What is running out, soonest first</caption>
            <tbody>
              {notes.map((n) => (
                <tr key={n.key}>
                  <td className="sb-pic"><Photo src={photoOf({ title: n.title })} name={n.title} size={48} /></td>
                  <td><span className="rp-row-name">{n.title}</span><span className="rp-row-sub">{n.text}</span></td>
                  <td className="rp-wide sb-weeks" data-tone={n.urgent ? "danger" : undefined}><Meter value={Math.min(COVER_WEEKS, n.weeks ?? COVER_WEEKS)} of={COVER_WEEKS} label={`${n.title}: weeks of stock left`} /></td>
                  <td className="rp-num"><StatusBadge glyph={false} tone={n.urgent ? "danger" : "warning"}>{books ? (n.urgent ? "Reprint now" : "Reprint soon") : n.urgent ? "Order now" : "Order soon"}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState inline icon="✓" title="Nothing needs you" description={w("Every book has stock for a while.")} />}
      </section>
      <Drawer open={asking} onClose={() => setAsking(false)} title="Ask about your sales" description="Answered from your own records.">
        {asking && <AskView records={records} now={now} />}
      </Drawer>
    </div>
  );
}

export function AskPage({ load = stockroomApi.load, onOpen }: { load?: () => Promise<StockroomRecords>; onOpen?: (page: string) => void; isPage?: unknown }) {
  return <RecordsGate load={load} what="your insights">{(records) => <InsightsLive initial={records} onOpen={onOpen} />}</RecordsGate>;
}

function InsightsLive({ initial, onOpen }: { initial: StockroomRecords; onOpen?: (page: string) => void }) {
  const [records] = useRatedRecords(initial);
  return <InsightsView records={records} onOpen={onOpen} />;
}
