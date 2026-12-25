// Two drawers over the sales lists: one sale (what was in it, who bought it, what else they bought) and one best seller
// (how fast it goes, where, and to whom). Read only: the button leads to where a sale is changed.
import { useMemo, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { channelWords } from "./channelWords";
import { money } from "./StockroomBookPanel";
import { usePhotoFinder } from "./productPhotos";
import { Bars, Initials, Photo, RankBars } from "./riso/board";
import { Drawer, PrimaryButton, StatusBadge } from "./riso/components";
import { Facts, StoryPart } from "./riso/story";
import { barName, NOW, PlaceTag, say } from "./SalesBoard";
import { channelTile, productSales, takingsTrend, type TrendSale } from "./salesTrend";
import type { SaleRow } from "./salesList";

const day = (d: string) => (d ? say(d, { month: "short", day: "numeric", year: "numeric" }) : "No date");
const items = (n: number) => `${n.toLocaleString()} ${n === 1 ? "item" : "items"}`;

/** The rest of what this person bought in the rows on hand, newest first. A place ("Invoice 12", a fair) is no person. */
export function boughtAlso(row: SaleRow, rows: SaleRow[]): SaleRow[] {
  const who = row.who.trim().toLowerCase();
  if (!who || !row.orderId) return [];
  return rows.filter((r) => r.key !== row.key && r.orderId && r.who.trim().toLowerCase() === who);
}

function Lines({ children }: { children: ReactNode }) { return <ul className="rp-storylines">{children}</ul>; }

export function SaleStory({ row, rows, order, onClose, onOpen }: { row: SaleRow; rows: SaleRow[]; order?: any; onClose: () => void; onOpen: () => void }) {
  const photoOf = usePhotoFinder();
  const also = useMemo(() => boughtAlso(row, rows), [row, rows]);
  const lines = row.lines?.length ? row.lines : [{ id: row.bookId || "", title: row.what, qty: row.qty }];
  const priceOf = (i: number) => { const l = order?.items?.[i]; const n = Number(l?.price) * (Number(l?.quantity) || 0); return Number.isFinite(n) && n > 0 ? money(n, row.cur) : null; };
  // Shipping and tax sit outside the takings: said, so this never looks like it disagrees with the order.
  const total = Number(order?.total) || 0;
  return (
    <Drawer open onClose={onClose} title={row.who || (row.orderId ? "Website order" : row.what)} description={`${channelWords(row.channel)}, ${day(row.date)}`}
      footer={row.orderId || row.bookId ? <PrimaryButton icon={<ExternalLink size={16} aria-hidden />} onClick={() => { onClose(); onOpen(); }}>{row.orderId ? "Open the order" : "Change or void it"}</PrimaryButton> : undefined}>
      <div className="rp-story">
        <Facts facts={[
          { label: row.refunded ? "Refunded" : "You took", value: money(row.amount, row.cur), note: total > row.amount && !row.refunded ? `${money(total, row.cur)} with shipping and tax` : undefined },
          { label: "Sold", value: items(row.qty), note: !row.refunded && row.qty > 1 && lines.length === 1 ? `${money(row.amount / row.qty, row.cur)} each` : undefined },
        ]} />
        <StoryPart title="What sold" aside={row.fair || undefined}>
          <Lines>{lines.map((l, i) => <li key={`${l.id}${i}`}><Photo src={photoOf(l)} name={l.title} size={48} /><span className="rp-storyline-main"><strong>{l.title}</strong><small>{items(l.qty)}</small></span>{row.lines && priceOf(i) ? <b>{priceOf(i)}</b> : null}</li>)}</Lines>
        </StoryPart>
        {also.length > 0 && (
          <StoryPart title={`${row.who} also bought`} aside={also.length > 5 ? `${also.length} orders` : undefined}>
            <Lines>{also.slice(0, 5).map((r) => <li key={r.key}><Photo src={photoOf(r.lines?.[0] || { title: r.what })} name={r.what} size={48} /><span className="rp-storyline-main"><strong>{r.what}</strong><small>{day(r.date)}</small></span>{r.refunded ? <StatusBadge tone="warning" glyph={false}>Refunded</StatusBadge> : <b>{money(r.amount, r.cur)}</b>}</li>)}</Lines>
          </StoryPart>
        )}
      </div>
    </Drawer>
  );
}

export function ProductSales({ product, sales, today, from, money: cash, photo, onClose }: {
  product: { id: string; title: string }; sales: TrendSale[]; today: string; from: string; money: (n: number, cur: string) => string; photo?: string; onClose: () => void;
}) {
  const p = useMemo(() => productSales(sales, product.title), [sales, product.title]);
  const trend = useMemo(() => takingsTrend(p.counts, today, from), [p, today, from]);
  const last = p.rows[0]?.date;
  const top = trend ? trend.bars.reduce((m, b, i, all) => (b.amount > all[m].amount ? i : m), 0) : 0;
  return (
    <Drawer open onClose={onClose} title={product.title} description={from ? `Sales since ${day(from)}` : "Every sale"}>
      <div className="rp-story">
        <Facts facts={[
          { label: "Sold", value: p.qty.toLocaleString(), note: p.sales === 1 ? "in 1 sale" : `in ${p.sales.toLocaleString()} sales` },
          { label: "Last sold", value: last === today ? "Today" : last ? say(last, { month: "short", day: "numeric" }) : "Never", note: p.rows[0]?.channel },
        ]} />
        {trend && trend.bars.length > 1 && (
          <StoryPart title={`Sold each ${trend.step}`}>
            <div className="rp-story-bars"><Bars tone="ink" ends label={`Sold each ${trend.step}`} bars={trend.bars.map((b, i, all) => ({
              key: b.key, value: b.amount, strong: i === top, tip: `${barName(trend.step, b.key)}: ${b.amount}`, label: i === top ? String(b.amount) : undefined,
              axis: i === 0 ? barName(trend.step, b.key).replace("Week from ", "") : i === all.length - 1 ? NOW[trend.step] : undefined,
            }))} /></div>
          </StoryPart>
        )}
        {p.places.length > 1 && <StoryPart title="Where it sells"><RankBars label="Sold in each place" rows={p.places.map((x) => ({ key: x.channel, name: x.channel, value: x.qty, text: x.qty.toLocaleString(), tone: channelTile(x.channel) }))} /></StoryPart>}
        <StoryPart title="Newest sales">
          <Lines>{p.rows.slice(0, 8).map((r, i) => <li key={i}>{r.who ? <Initials name={r.who} size={40} /> : <Photo src={photo} name={product.title} size={40} />}<span className="rp-storyline-main"><strong>{r.who || r.channel}</strong><small>{items(r.qty)}, {day(r.date)}</small></span>{r.amount !== null ? <b>{cash(r.amount, r.cur)}</b> : <PlaceTag channel={r.channel} />}</li>)}</Lines>
        </StoryPart>
      </div>
    </Drawer>
  );
}
