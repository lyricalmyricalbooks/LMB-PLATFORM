// The three tiles over both sales pages: takings along the period, where it sold, the best sellers (salesTrend.ts).
import { useMemo, useState, type ReactNode } from "react";
import { Bars, Board, BoardTile, Photo, RankBars, TileList, TileRow } from "./riso/board";
import { ProductSales } from "./SaleStory";
import type { PhotoFinder } from "./productPhotos";
import { bestSellers, channelTile, takingsByChannel, takingsTrend, type TrendSale } from "./salesTrend";

export const say = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
export const barName = (step: string, day: string) => (step === "year" ? day.slice(0, 4) : step === "month" ? say(day, { month: "long", year: "numeric" }) : step === "week" ? `Week from ${say(day, { month: "short", day: "numeric" })}` : say(day, { month: "short", day: "numeric" }));
export const NOW = { day: "Today", week: "This week", month: "This month", year: "This year" } as const;

export function SalesBoard({ title, aside, taken, note, sales, today, from, money, photoOf }: {
  title: string; aside?: ReactNode; taken: ReactNode; note?: ReactNode; sales: TrendSale[];
  /** The shop's own today, and the first day the page is showing ("" for everything). */
  today: string; from: string; money: (amount: number, currency: string) => string; photoOf: PhotoFinder;
}) {
  const trend = useMemo(() => takingsTrend(sales, today, from), [sales, today, from]);
  const places = useMemo(() => (trend ? takingsByChannel(sales, trend.currency) : []), [sales, trend]);
  const best = useMemo(() => bestSellers(sales), [sales]);
  const top = trend ? trend.bars.reduce((m, b, i, all) => (b.amount > all[m].amount ? i : m), 0) : 0;
  const [product, setProduct] = useState<{ id: string; title: string } | null>(null);
  const nothing = <p className="rp-btile-empty">Nothing sold in this view.</p>;
  return (
    <Board label="How sales are going">
      <BoardTile title={title} aside={aside} tone="mint">
        <p className="rp-btile-big">{taken}</p>
        {note ? <p className="rp-btile-note">{note}</p> : null}
        {trend && trend.bars.length > 1 ? (
          <Bars tone="ink" ends label={`Takings in ${trend.currency}, by ${trend.step}`} bars={trend.bars.map((b, i, all) => ({
            key: b.key, value: b.amount, strong: i === top, tip: `${barName(trend.step, b.key)}: ${money(b.amount, trend.currency)}`,
            label: i === top ? `Best ${trend.step}, ${money(b.amount, trend.currency)}` : undefined,
            axis: i === 0 ? barName(trend.step, b.key).replace("Week from ", "") : i === all.length - 1 ? NOW[trend.step] : undefined,
          }))} />
        ) : null}
      </BoardTile>
      <BoardTile title="Where it sold" chart="sky">
        {places.length ? <RankBars label="Takings in each place" rows={places.slice(0, 4).map((p) => ({ key: p.channel, name: p.channel, value: p.amount, text: money(p.amount, trend!.currency), tone: channelTile(p.channel) }))} /> : nothing}
      </BoardTile>
      <BoardTile title="Best sellers">
        {best.length ? <TileList label="Best sellers">{best.map((b) => (
          <TileRow key={b.id || b.title} media={<Photo src={photoOf(b)} name={b.title} size={48} />} name={b.title} note={`${b.qty.toLocaleString()} sold`} onOpen={() => setProduct(b)} />
        ))}</TileList> : nothing}
      </BoardTile>
      {product && <ProductSales product={product} sales={sales} today={today} from={from} money={money} photo={photoOf(product)} onClose={() => setProduct(null)} />}
    </Board>
  );
}

/** A sale's place as a small coloured tag, in its bar's colour. */
export function PlaceTag({ channel }: { channel: string }) {
  return <span className="rp-place" data-tone={channelTile(channel)}>{channel}</span>;
}
