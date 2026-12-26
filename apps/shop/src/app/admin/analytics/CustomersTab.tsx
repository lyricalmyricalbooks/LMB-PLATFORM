// Analytics › Customers: who came back, what they spend and how soon they return (over every order the shop has had), and
// for the picked days who was new and who spent the most.
import { useMemo } from "react";
import { BoardTile, Donut, Initials, RankBars, TileList, TileRow } from "../riso/board";
import { EmptyState, SecondaryButton } from "../riso/components";
import { autoGrain, type Range } from "../overview/overviewRange";
import { orderDay } from "../../lib/shopDay";
import type { CohortRow, LtvMetrics } from "./analyticsCohorts";
import type { AnalyticsModel } from "./analyticsModel";
import { BackGrid, MixBars } from "./charts";
import { newAndBack, salesSeries, topBuyers } from "./salesModel";
import { Tiles, fmt, money, pct, plural } from "./parts";

export function backWords(pctBack: number) {
  if (pctBack <= 0) return "Nobody has bought twice yet";
  if (pctBack >= 45 && pctBack <= 55) return "About half your customers buy again";
  const oneIn = Math.round(100 / pctBack);
  return pctBack > 55 ? "Most of your customers buy again" : `About 1 in ${oneIn} customers buys again`;
}
const soon = (days: number) => (days < 1 ? "The same day" : days < 14 ? plural(Math.round(days), "day") : days < 70 ? plural(Math.round(days / 7), "week") : plural(Math.round(days / 30.4), "month"));
const MONTHS_ON = [1, 2, 3, 6] as const;
/** The newest months first, with what hasn't come yet left open instead of reading as nobody. */
export function backRows(cohorts: CohortRow[], today: string, limit = 6) {
  const months = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7));
  const now = months(today);
  return [...cohorts].filter((c) => months(c.cohortMonth) < now).slice(-limit).reverse().map((c) => ({
    key: c.cohortMonth, size: c.size, name: new Date(`${c.cohortMonth}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }),
    cells: MONTHS_ON.map((m) => (months(c.cohortMonth) + m > now ? null : c.retention[`m${m}`])),
  }));
}

export function CustomersTab({ model, range, ltv, cohorts, onCustomers }: { model: AnalyticsModel; range: Range; ltv: LtvMetrics; cohorts: CohortRow[]; onCustomers: () => void }) {
  const d = useMemo(() => {
    const active = new Set(model.paid.map((o) => orderDay(o.createdAt))).size;
    const { points } = salesSeries({ cur: model.paid, prev: [], range, grain: autoGrain(range.days, active), visitsOn: null });
    return { mix: newAndBack(model.everyPaid, model.paid, points), top: topBuyers(model.paid), rows: backRows(cohorts, orderDay(new Date().toISOString())) };
  }, [model, range, cohorts]);
  if (!ltv.uniqueCustomers) return <EmptyState sketch="rows" title="No customers yet" description="Who buys, who comes back and what they spend shows here after your first orders." />;
  const { mix } = d, known = mix.fresh + mix.back;
  const share = mix.backSales + mix.freshSales > 0 ? (mix.backSales / (mix.backSales + mix.freshSales)) * 100 : 0;
  return (
    <>
      <Tiles cut="7-5" label="New and returning customers">
        <BoardTile title="New and returning" tone="lilac" aside={known ? <span className="an-aside">{plural(known, "order")}</span> : undefined}>
          {known ? <>
            <p className="rp-btile-big" data-size="words">{mix.back === 0 ? "Everyone bought for the first time" : mix.fresh === 0 ? "Everyone had bought from you before" : `${pct(share)} of sales came from people who came back`}</p>
            <MixBars rows={mix.rows} names={["First order", "Bought before"]} label="Orders from new and returning customers" />
          </> : <p className="rp-btile-empty">No orders in these days.</p>}
        </BoardTile>
        <BoardTile title="Who spent the most" chart="lilac" aside={<span className="an-aside">In these days</span>}>
          {d.top.length ? <TileList label="Customers who spent the most">{d.top.map((b) => <TileRow key={b.email} media={<Initials name={b.name} />} name={b.name} note={`${plural(b.orders, "order")}, ${money(b.sales)}`} onOpen={onCustomers} />)}</TileList> : <p className="rp-btile-empty">No orders in these days.</p>}
        </BoardTile>
      </Tiles>
      <section className="rp-an-ever" data-testid="analytics-cohorts-panel" aria-labelledby="an-ever">
        <h2 className="rp-an-h2" id="an-ever">Since you opened</h2>
        <Tiles cut="4-4-4" label="Customers since you opened">
          <BoardTile title="Customers who came back" chart="lilac" className="an-donut">
            <p className="rp-btile-big" data-size="words">{backWords(ltv.repeatRatePct)}</p>
            <Donut share={ltv.repeatRatePct / 100} part={`${fmt(ltv.repeatCustomers)} came back`} rest={`${fmt(ltv.uniqueCustomers - ltv.repeatCustomers)} bought once`} />
          </BoardTile>
          <BoardTile title="Each customer spends" chart="mint" art={ltv.avgRepeat && ltv.avgOnce ? undefined : "coins"}>
            <p className="rp-btile-big an-lead">{money(ltv.avgLtv)}</p>
            <p className="rp-btile-note">on average, over all their orders</p>
            {ltv.avgRepeat > 0 && ltv.avgOnce > 0 && <RankBars label="What each kind of customer spends" rows={[
              { key: "back", name: "Came back", value: ltv.avgRepeat, text: money(ltv.avgRepeat), tone: "lilac" },
              { key: "once", name: "Bought once", value: ltv.avgOnce, text: money(ltv.avgOnce), tone: "lilac" },
            ]} />}
          </BoardTile>
          <BoardTile title="Time to a second order" chart="sky" art="calendar">
            <p className="rp-btile-big" data-size="name">{ltv.avgDaysToSecondOrder === null ? "Not yet" : soon(ltv.avgDaysToSecondOrder)}</p>
            <p className="rp-btile-note">{ltv.avgDaysToSecondOrder === null ? "Shows once somebody buys twice." : "on average. A note just before then is well timed."}</p>
          </BoardTile>
        </Tiles>
        {d.rows.length > 0 && <Tiles cut="7-5" label="Do they come back">
          <BoardTile title="Do they come back?" chart="lilac"><p className="rp-btile-note">Out of the people who first bought in a month, how many ordered again that many months later.</p><BackGrid rows={d.rows} /></BoardTile>
          <BoardTile title="Your best customers" tone="apricot" art="star">
            <p className="rp-btile-big an-lead">{pct(ltv.topDecileRevenueSharePct)}</p>
            <p className="rp-btile-note">of all sales came from the {ltv.uniqueCustomers < 20 ? plural(Math.max(1, Math.ceil(ltv.uniqueCustomers * 0.1)), "person", "people") : `top tenth, ${plural(Math.ceil(ltv.uniqueCustomers * 0.1), "person", "people")}`} who spent the most.</p>
            <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={onCustomers}>See your customers</SecondaryButton></div>
          </BoardTile>
        </Tiles>}
      </section>
    </>
  );
}
