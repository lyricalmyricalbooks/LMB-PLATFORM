// Analytics › Sales: what an order is made of, how big orders are, what was kept, the codes and ways people paid with, and
// where the orders went. Everything here comes from the period's paid orders.
import { useMemo } from "react";
import { discountPerformance } from "../discountPerformance";
import { regionNoun, regionsFor } from "../../../shared/postalRegion";
import { SHOP_COUNTRY } from "../moneySign";
import { Bars, BoardTile, PartBar, RankBars } from "../riso/board";
import { EmptyState, SecondaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { Range } from "../overview/overviewRange";
import { computeMarginAnalytics } from "./analyticsCohorts";
import type { AnalyticsModel } from "./analyticsModel";
import { PlaceMap, StepBars } from "./charts";
import { orderSizes, payMethods, placesOf, salesOf, salesSteps, type Band, type Step } from "./salesModel";
import { Change, Tiles, inBefore, money, moneyAxis, moneyRound, pct, plural, signed } from "./parts";

const STEP: Record<Step["key"], string> = { goods: "Products", discounts: "Discounts", shipping: "Delivery", tax: "Tax", cards: "Paid by gift card", other: "Tips and other", back: "Given back" };
const bandWords = (b: Band) => (b.to === null ? `${moneyAxis(b.from)} and up` : b.from ? `${moneyAxis(b.from)} to ${moneyAxis(b.to)}` : `under ${moneyAxis(b.to)}`);
const bandAxis = (b: Band) => (b.to === null ? `${moneyAxis(b.from)}+` : `${moneyAxis(b.from)}–${moneyAxis(b.to).replace(/^\D+/, "")}`);

export function SalesTab({ model, range, books, onProfit }: { model: AnalyticsModel; range: Range; books: any[]; onProfit: () => void }) {
  const w = useShopWords();
  const d = useMemo(() => {
    const orders = model.paid;
    return {
      sales: salesOf(orders), was: salesOf(model.before), steps: salesSteps(orders), sizes: orderSizes(orders), pay: payMethods(orders), places: placesOf(orders, SHOP_COUNTRY),
      margin: computeMarginAnalytics(orders, Object.fromEntries(books.map((b) => [b.id, b]))),
      codes: [...discountPerformance(orders).entries()].map(([key, p]) => ({ key, ...p })).sort((a, b) => b.orders - a.orders),
      off: orders.filter((o) => Number(o.discount) > 0).length,
    };
  }, [model, books]);
  if (!model.paid.length) return <EmptyState sketch="rows" title="No orders in these days" description="Pick a longer time above, or come back after your next sale." />;
  const n = model.paid.length, average = d.sales / n, averageWas = model.before.length ? d.was / model.before.length : 0;
  const { home, abroad, known } = d.places;
  const top = [...home, ...abroad].sort((a, b) => b.orders - a.orders)[0];
  const abroadOrders = abroad.reduce((s, p) => s + p.orders, 0);
  return (
    <>
      <Tiles cut="7-5" label="What your sales are made of">
        <BoardTile title="From what you sold to what you kept" tone="mint" aside={<span className="an-aside">{plural(n, "order")}</span>}>
          <p className="rp-btile-big an-lead">{moneyRound(d.sales)}</p>
          <StepBars steps={d.steps.steps.map((s) => ({ key: s.key, name: w(STEP[s.key]), amount: s.amount, text: s.key === "goods" ? moneyRound(s.amount) : signed(s.amount) }))}
            total={{ name: "Sales", amount: d.steps.total, text: moneyRound(d.steps.total) }} />
        </BoardTile>
        <BoardTile title="Average order" chart="mint" aside={averageWas > 0 ? <Change pair={{ cur: average, prev: averageWas }} /> : undefined}>
          <p className="rp-btile-big an-lead">{money(average)}</p>
          <p className="rp-btile-note">{averageWas > 0 ? `It was ${money(averageWas)} ${inBefore(range.before)}.` : `Half of your orders came to ${money(d.sizes?.middle ?? average)} or less.`}{d.sizes ? ` Most often ${bandWords(d.sizes.typical)}.` : ""}</p>
          {d.sizes ? <div className="an-bars"><Bars label="Orders by size" bars={d.sizes.bands.map((b) => ({ key: String(b.from), value: b.count, strong: b === d.sizes!.typical, tip: `${bandWords(b)}: ${plural(b.count, "order")}`, axis: d.sizes!.bands.length > 5 && b.to !== null ? moneyAxis(b.from) : bandAxis(b), label: b.count ? String(b.count) : undefined }))} /></div>
            : <p className="rp-btile-empty">With five orders or more, this shows how big they usually are.</p>}
        </BoardTile>
      </Tiles>

      <Tiles cut="4-4-4" label="Profit, discounts and ways to pay">
        {d.margin.totalCogs > 0 ? (
          <BoardTile title="Profit in these days">
            <p className="rp-btile-big an-lead">{moneyRound(d.margin.grossProfit)}</p>
            <p className="rp-btile-note">{Math.round(d.margin.grossMarginPct)}% of what you sold, after what the {w("books")} cost you</p>
            <div className="rp-btile-foot rp-an-profit"><PartBar tall parts={[
              { key: "kept", value: Math.max(0, d.margin.grossMarginPct), name: "Profit", look: "ink" }, { key: "cost", value: Math.min(100, 100 - d.margin.grossMarginPct), name: "Costs", look: "soft" }]} />
              <p className="an-legend"><span><i data-square="" />Profit</span><span><i data-square="" data-light="" />What they cost you</span></p>
              <SecondaryButton size="sm" onClick={onProfit}>{w("See each book")}</SecondaryButton></div>
          </BoardTile>
        ) : (
          <BoardTile title="Profit in these days" art="coins">
            <p className="rp-btile-big" data-size="words">{w("Add what your books cost you")}</p>
            <p className="rp-btile-note">{w("Each book has a box for its cost. Profit shows here once one is filled in.")}</p>
          </BoardTile>
        )}
        <BoardTile title="Discounts used" chart="apricot" art={d.codes.length ? undefined : "tag"} phone>
          {d.off > 0 ? <>
            <p className="rp-btile-big an-lead">{pct((d.off / n) * 100)}</p>
            <p className="rp-btile-note">of orders had money off</p>
            <RankBars label="Orders by discount" rows={d.codes.slice(0, 4).map((c) => ({ key: c.key, name: c.label, value: c.orders, text: `${plural(c.orders, "order")}, ${moneyRound(c.revenue)}`, tone: "apricot" }))} />
          </> : <p className="rp-btile-empty">Nobody used a discount in these days.</p>}
        </BoardTile>
        <BoardTile title="How people paid" chart="sky" phone>
          <p className="rp-btile-big an-lead" data-size="name">{d.pay[0].label}</p>
          <p className="rp-btile-note">{d.pay.length > 1 ? `${pct((d.pay[0].orders / n) * 100)} of orders` : "for every order"}</p>
          <RankBars label="Orders by way of paying" rows={d.pay.slice(0, 4).map((p) => ({ key: p.key, name: p.label, value: p.orders, text: `${plural(p.orders, "order")}, ${moneyRound(p.sales)}`, tone: "sky" }))} />
        </BoardTile>
      </Tiles>

      {known > 0 && top && (
        <Tiles cut="12" label="Where orders go">
          <BoardTile title="Where orders go" tone="sky">
            <div className="an-where">
              <div className="an-where-words">
                <p className="rp-btile-big" data-size="words">{top.orders / known >= 0.5 ? `Most go to ${top.label}` : `${top.label} orders the most`}</p>
                <p className="rp-btile-note">{home.length ? plural(home.length, regionNoun(SHOP_COUNTRY), regionNoun(SHOP_COUNTRY, true)) : `None inside your own country`}{abroad.length ? ` and ${plural(abroad.length, "other country", "other countries")}, ${pct((abroadOrders / known) * 100)} of orders` : ""}</p>
                <RankBars label="Orders by place" rows={[...home, ...abroad].sort((a, b) => b.orders - a.orders || b.sales - a.sales).slice(0, 6).map((p) => ({ key: p.key, name: p.label, value: p.orders, text: `${plural(p.orders, "order")}, ${moneyRound(p.sales)}`, tone: "sky" }))} />
              </div>
              <PlaceMap country={SHOP_COUNTRY} places={home} names={regionsFor(SHOP_COUNTRY) || []} text={(p) => `${plural(p.orders, "order")}, ${moneyRound(p.sales)}`} />
            </div>
          </BoardTile>
        </Tiles>
      )}
    </>
  );
}

