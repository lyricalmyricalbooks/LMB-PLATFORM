// Analytics › Overview: four figures that open the chart under them, why sales moved, what the numbers say is worth doing,
// and the three short answers people ask for: what sells, where buyers came from and when they buy.
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ChevronRight, CreditCard, Eye, Gauge, PackageX, SearchX, TextCursorInput } from "lucide-react";
import { BoardTile, Photo, RowPic, TileList, TileRow, type BoardTone } from "../riso/board";
import { usePhotoFinder } from "../productPhotos";
import { useShopWords } from "../shopWords";
import { autoGrain, type Range } from "../overview/overviewRange";
import { bestSellers, unitsById } from "../overview/overviewInsights";
import { sourceOf } from "../overview/overviewTraffic";
import { orderDay } from "../../lib/shopDay";
import { reportsStore } from "../reports/reportsStore";
import { noteDates, type DayNote } from "../reports/dayNotes";
import { sourceWord, type AnalyticsModel, type Pair } from "./analyticsModel";
import { CauseBars, TrendChart, WeekGrid, type TrendPin } from "./charts";
import { busiestWords, busyTimes, kept, salesOf, salesSeries, whySales, type Cause, type Figure } from "./salesModel";
import { Change, Tiles, fmt, inBefore, money, moneyAxis, moneyRound, pct, plural, signed } from "./parts";
import { worthDoing, type Nudge } from "./worthDoing";

const FIGURES: Array<{ id: Figure; label: string; tone: BoardTone; short: string }> = [
  { id: "sales", label: "Sales", short: "Sales", tone: "mint" }, { id: "orders", label: "Orders", short: "Orders", tone: "mint" },
  { id: "visitors", label: "Visitors", short: "Visitors", tone: "lilac" }, { id: "rate", label: "Visitors who bought", short: "Bought", tone: "lilac" },
];
const FIGURE_KEY = "lm:analytics-figure";
const readFigure = (): Figure => { try { const v = window.localStorage.getItem(FIGURE_KEY); return FIGURES.find((f) => f.id === v)?.id ?? "sales"; } catch { return "sales"; } };

/** Notes on the same day, week or month share one mark. */
const onePerPoint = (pins: TrendPin[]): TrendPin[] => [...new Map(pins.map((p) => { const same = pins.filter((o) => o.at === p.at); return [p.at, same.length > 1 ? { ...same[0], title: `${same.length} notes`, when: same.map((o) => o.title).join(", ") } : p] as const; })).values()].sort((a, b) => a.at - b.at);

/** Sales, orders, visitors and the share who bought: the picked one is the lid of the chart under it. */
export function SalesChart({ model, range, notes, onNote, extra }: { model: AnalyticsModel; range: Range; notes: DayNote[]; onNote: () => void; /** Google's visits and page views, said beside the visitors. */ extra?: string }) {
  const [figure, pick] = useState<Figure>(readFigure);
  const choose = (f: Figure) => { pick(f); try { window.localStorage.setItem(FIGURE_KEY, f); } catch { /* this browser only */ } };
  const pairs: Record<Figure, Pair | null> = {
    sales: { cur: salesOf(model.paid), prev: salesOf(model.before) }, orders: model.orders, visitors: model.visitors,
    rate: model.conversion.cur === null ? null : { cur: model.conversion.cur, prev: model.conversion.prev ?? 0 },
  };
  const active = useMemo(() => new Set(model.paid.map((o) => orderDay(o.createdAt))).size, [model.paid]);
  // Visitors come every day; a small shop's orders don't, so a quiet month's sales are drawn by the week.
  const grain = figure === "visitors" ? autoGrain(range.days) : autoGrain(range.days, active);
  const { points, hourly } = useMemo(() => salesSeries({ cur: model.paid, prev: model.before, range, grain, visitsOn: model.visitsOn }), [model, range, grain]);
  const now = FIGURES.find((f) => f.id === figure)!;
  const pair = pairs[figure];
  const says = (n: number) => (figure === "sales" ? money(n) : figure === "rate" ? pct(n) : figure === "orders" ? plural(n, "order") : plural(n, "visitor"));
  const compared = points.some((p) => p.prev[figure] > 0);
  const today = orderDay(new Date().toISOString());
  const pins: TrendPin[] = hourly ? [] : onePerPoint(notes.map((n) => ({ key: n.id, at: points.findIndex((p) => n.day >= p.from && n.day <= p.to), title: n.title, when: noteDates(n, today), onOpen: onNote })).filter((p) => p.at >= 0)).slice(-6);
  const byDay = hourly && (figure === "visitors" || figure === "rate");
  const empty = !pair ? "Fills in once your shop has counted its first visitors."
    : byDay ? "Visitors are counted for the whole day, so there is no hour by hour here."
      : pair.cur <= 0 && pair.prev <= 0 ? (figure === "visitors" ? "Nobody has come by in these days yet." : "No orders in these days yet. The first one shows here at once.") : null;
  return (
    <section className="an-main" aria-label="Your figures at a glance" data-tone={now.tone}>
      <div className="an-figures" role="tablist" aria-label="Pick a figure for the chart">
        {FIGURES.map((f) => {
          const p = pairs[f.id];
          return (
            <button key={f.id} type="button" role="tab" id={`an-fig-${f.id}`} aria-selected={figure === f.id} aria-controls="an-fig-panel" className="an-figure" onClick={() => choose(f.id)}>
              <span className="an-figure-name">{f.label}</span>
              <strong>{!p ? "—" : f.id === "sales" ? moneyRound(p.cur) : f.id === "rate" ? pct(p.cur) : fmt(p.cur)}</strong>
              {p ? <Change pair={p} /> : <span className="an-change">Not recorded yet</span>}
            </button>
          );
        })}
      </div>
      <div className="an-panel" role="tabpanel" id="an-fig-panel" aria-labelledby={`an-fig-${figure}`} data-first={figure === "sales" || undefined}>
        {empty ? <p className="an-panel-none">{empty}</p> : <TrendChart key={`${figure}${range.startKey}${range.endKey}`} label={`${now.label} per ${hourly ? "hour" : grain}`} whole={figure === "orders" || figure === "visitors"}
          points={points.map((p) => ({ key: p.key, label: p.label, short: p.short, cur: p.cur[figure], prev: p.prev[figure], ahead: p.ahead, open: p.open }))}
          format={says} axis={figure === "sales" ? moneyAxis : figure === "rate" ? (n) => `${Math.round(n * 10) / 10}%` : fmt}
          now={range.phrase[0].toUpperCase() + range.phrase.slice(1)} before={compared ? range.before : null} pins={pins} />}
        {figure === "visitors" && extra && !empty && <p className="an-panel-note">{extra}</p>}
      </div>
    </section>
  );
}

const CAUSE: Record<Cause["key"], { up: string; down: string; name: string; detail: (c: Cause) => string }> = {
  visitors: { up: "More people came", down: "Fewer people came", name: "Visitors", detail: (c) => `${fmt(c.from)} to ${fmt(c.to)}` },
  buying: { up: "More of them bought", down: "Fewer of them bought", name: "Visitors who bought", detail: (c) => `${pct(c.from)} to ${pct(c.to)}` },
  orders: { up: "You had more orders", down: "You had fewer orders", name: "Orders", detail: (c) => `${fmt(c.from)} to ${fmt(c.to)}` },
  size: { up: "Each order was bigger", down: "Each order was smaller", name: "Average order", detail: (c) => `${money(c.from)} to ${money(c.to)}` },
};

/** The change in sales, shared between how many came, how many bought and what each order came to. */
export function WhyTile({ model, before }: { model: AnalyticsModel; before: string }) {
  const side = (orders: any[], visitors: number | null) => ({ sales: salesOf(orders), orders: orders.length, visitors });
  const why = whySales(side(model.paid, model.visitors?.cur ?? null), side(model.before, model.visitors?.prev ?? null));
  if (!why) return (
    <BoardTile title="Why sales moved" art="sheet">
      <p className="rp-btile-empty">{model.orders.cur ? `There were no sales ${inBefore(before)} to compare with yet.` : "Once there are sales in these days, this shows what moved them."}</p>
    </BoardTile>
  );
  const flat = Math.abs(why.delta) < Math.max(1, salesOf(model.before) * 0.01);
  const way = why.delta > 0 ? "up" : "down";
  return (
    <BoardTile title={flat ? "Why sales held steady" : `Why sales went ${way}`} aside={flat ? undefined : <span className="an-aside">{signed(why.delta)} vs {before}</span>}>
      <p className="rp-btile-big" data-size="words">{flat ? "About the same as before" : `Mostly because ${CAUSE[why.lead.key][way].replace(/^(\w)/, (c) => c.toLowerCase())}`}</p>
      <CauseBars rows={why.causes.map((c) => ({ key: c.key, name: CAUSE[c.key].name, detail: CAUSE[c.key].detail(c), amount: c.amount, text: signed(c.amount) }))} />
    </BoardTile>
  );
}

const NUDGE: Record<Nudge["key"], [typeof Eye, BoardTone]> = { declined: [CreditCard, "apricot"], soldout: [PackageX, "sky"], nothing: [SearchX, "apricot"], unsold: [Eye, "lilac"], fields: [TextCursorInput, "apricot"], slow: [Gauge, "sky"], busiest: [CalendarClock, "mint"] };
export function WorthTile({ model, books, onRow }: { model: AnalyticsModel; books: any[]; onRow: (kind: "nothing" | "product", row: NonNullable<Nudge["row"]>) => void }) {
  const w = useShopWords();
  const list = useMemo(() => worthDoing(model, books), [model, books]);
  return (
    <BoardTile title="Worth doing next" art={list.length ? undefined : "list"}>
      {list.length ? <ul className="an-next">{list.map((n) => {
        const [Icon, tone] = NUDGE[n.key];
        return <li key={n.key}><button type="button" onClick={() => (n.row ? onRow(n.key === "nothing" ? "nothing" : "product", n.row) : (window.location.hash = n.hash || ""))}>
          <RowPic icon={Icon} tone={tone} /><span><strong>{w(n.title)}</strong><small>{w(n.note)}</small></span><ChevronRight size={18} aria-hidden /></button></li>;
      })}</ul> : <p className="rp-btile-empty">Nothing stands out in these days. This fills in as more people visit.</p>}
    </BoardTile>
  );
}

/** What sells, where buyers came from and when they buy. */
export function ShortAnswers({ model, before, onProduct, onSource, busy: showBusy }: { model: AnalyticsModel; before: string; onProduct: (id: string, title: string) => void; onSource: (key: string) => void; busy: boolean }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const { best, was, sources, busy } = useMemo(() => {
    const by = new Map<string, { key: string; orders: number; sales: number }>();
    for (const o of model.paid) { const key = sourceOf(o), r = by.get(key) || { key, orders: 0, sales: 0 }; r.orders += 1; r.sales += kept(o); by.set(key, r); }
    return { best: bestSellers(model.paid, 5), was: unitsById(model.before), sources: [...by.values()].sort((a, b) => b.sales - a.sales).slice(0, 5), busy: busyTimes(model.paid) };
  }, [model]);
  if (!model.paid.length) return null;
  const words = busiestWords(busy);
  return (
    <Tiles cut={showBusy ? "4-4-4" : "6-6"} label="What sells, where from and when">
      <BoardTile title="Best sellers">
        <TileList label="Best sellers">{best.map((b) => {
          const p = { cur: b.units, prev: was.get(b.id) || 0 };
          return <TileRow key={b.id} media={<Photo src={photoOf({ id: b.id, title: b.title })} name={b.title} size={44} />} name={w(b.title)} onOpen={() => onProduct(b.id, b.title)}
            note={<>{fmt(b.units)} sold, {moneyRound(b.revenue)}{p.prev > 0 && p.cur !== p.prev && <> <span className="an-was">{p.cur > p.prev ? "up" : "down"} from {p.prev}</span></>}</>} />;
        })}</TileList>
      </BoardTile>
      <BoardTile title="Where sales came from" chart="mint">
        <ul className="an-ranks">{sources.map((s) => (
          <li key={s.key}><button type="button" onClick={() => onSource(s.key)}><strong>{sourceWord(s.key)}</strong><span>{plural(s.orders, "order")}, {moneyRound(s.sales)}</span><i aria-hidden="true" style={{ width: `${Math.max(2, (s.sales / (sources[0].sales || 1)) * 100)}%` }} /></button></li>
        ))}</ul>
      </BoardTile>
      {showBusy && <BoardTile title="When people buy" chart="mint">
        <p className="rp-btile-big an-when" data-size="words">{words ?? "No time stands out yet"}</p>
        <WeekGrid busy={busy} label={`Orders by day and time, compared with ${before}`} />
      </BoardTile>}
    </Tiles>
  );
}

/** The shop's notes, for the marks on the chart. Quietly none when they can't be read or the feature is off. */
export function useDayNotes(on: boolean): DayNote[] {
  const [notes, setNotes] = useState<DayNote[]>([]);
  useEffect(() => { let live = true; if (!on) { setNotes([]); return; } void Promise.resolve(reportsStore.loadNotes()).then((n) => { if (live && Array.isArray(n)) setNotes(n); }, () => undefined); return () => { live = false; }; }, [on]);
  return notes;
}
