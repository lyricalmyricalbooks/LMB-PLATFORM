// Analytics › Products: what people look at and what they buy, side by side, then what goes together, what they wanted
// and couldn't have, what they kept for later, and which kinds sell.
import { useMemo, useState } from "react";
import { BoardTile, Board, FilterTabs, ListCard, Photo, RankBars, RowBar, TileList, TileRow } from "../riso/board";
import { EmptyState, SecondaryButton } from "../riso/components";
import { usePhotoFinder } from "../productPhotos";
import { useShopWords } from "../shopWords";
import type { AnalyticsModel, Row } from "./analyticsModel";
import { boughtTogether, cantBuy, productRows, savedForLater, type ProductRow, type Wanted } from "./salesModel";
import { Spark } from "./charts";
import { Tiles, fmt, moneyRound, plural } from "./parts";

const FIRST = 10;
type Shown = "all" | "sold" | "looked";
export const rowOf = (p: ProductRow): Row => ({ key: p.id, label: p.title, value: p.views, sold: p.sold, extra: p.sold && p.views ? `${Math.min(100, (p.sold / p.views) * 100).toFixed(1)}%` : undefined });

export function ProductsTab({ model, books, onOpen, full = true }: { model: AnalyticsModel; books: any[]; onOpen: (row: Row) => void; /** The newer tiles under the list. */ full?: boolean }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const [shown, setShown] = useState<Shown>("all");
  const [every, setEvery] = useState(false);
  const d = useMemo(() => {
    const kinds = new Map<string, number>(), kindOf = new Map(books.map((b) => [String(b.id), (b.categories || [])[0] || ""]));
    const rows = productRows({ cur: model.paid, prev: model.before, rows: model.rows, books });
    rows.forEach((r) => { const k = String(kindOf.get(r.id) || "").trim(); if (k && r.sales > 0) kinds.set(k, (kinds.get(k) || 0) + r.sales); });
    return { rows, couples: boughtTogether(model.paid), gone: cantBuy(model.rows, books), saved: savedForLater(model.rows, books), kinds: [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 5) };
  }, [model, books]);
  const { rows } = d;
  if (!rows.length) return <EmptyState sketch="rows" title={model.products ? "Nobody has looked yet" : "Not recorded yet"} description={w("Which books people open shows here once your shop has visitors.")} />;
  const photo = (id: string, title: string) => photoOf({ id, title });
  const looked = [...rows].filter((r) => r.views > 0).sort((a, b) => b.views - a.views);
  const [top] = looked;
  const best = looked.filter((r) => r.sold && r.views >= 5).sort((a, b) => b.sold / b.views - a.sold / a.views)[0];
  const unsold = looked.filter((r) => !r.sold);
  const list = shown === "sold" ? rows.filter((r) => r.sold) : shown === "looked" ? unsold : rows;
  const show = every ? list : list.slice(0, FIRST);
  const max = Math.max(1, ...rows.map((r) => r.views));
  const wanted = (items: Wanted[] | null, one: string) => items?.slice(0, 4).map((r) => <TileRow key={r.id} media={<Photo src={photo(r.id, r.title)} name={r.title} size={40} />} name={w(r.title)} note={plural(r.count, one)} onOpen={() => onOpen(rowOf(rows.find((x) => x.id === r.id) || { id: r.id, title: r.title, views: r.count, sold: 0, sales: 0, adds: 0, before: 0 }))} />);
  return (
    <>
      <Board label={w("Books people look at")}>
        <BoardTile title="Most looked at" tone="lilac" media={top && photo(top.id, top.title) ? <Photo src={photo(top.id, top.title)} name={top.title} /> : undefined}>
          {top ? <>
            <p className="rp-btile-big" data-size="name">{w(top.title)}</p>
            <p className="rp-btile-line">{plural(top.views, "view")}</p>
            <p className="rp-btile-note">{top.sold ? `${fmt(top.sold)} bought in the same days` : "Nobody has bought it in these days"}</p>
            <div className="rp-btile-foot an-top-spark"><Spark values={model.viewsOf(top.id).map((b) => b.value)} /></div>
          </> : <p className="rp-btile-empty">{model.products ? "Nobody has opened one in these days." : "Fills in with your first visitors."}</p>}
        </BoardTile>
        <BoardTile title="Looked at, then bought" chart="mint">
          {best ? <>
            <Photo src={photo(best.id, best.title)} name={best.title} size={72} className="rp-an-best" />
            <p className="rp-btile-big" data-size="name">{rowOf(best).extra}</p>
            <p className="rp-btile-note">{w(best.title)}, the best of these</p>
          </> : <p className="rp-btile-empty">Nothing people opened has sold in this period yet.</p>}
        </BoardTile>
        <BoardTile title="Looked at, not bought" chart="apricot">
          {unsold.length ? <TileList label="Looked at, not bought">{unsold.slice(0, 3).map((r) => <TileRow key={r.id} media={<Photo src={photo(r.id, r.title)} name={r.title} size={40} />} name={w(r.title)} onOpen={() => onOpen(rowOf(r))} note={plural(r.views, "view")} />)}</TileList>
            : <p className="rp-btile-empty">Everything people looked at also sold.</p>}
        </BoardTile>
      </Board>
      <ListCard label={w("Every book in these days")} head={<FilterTabs label="Show" value={shown} onChange={(v) => { setShown(v); setEvery(false); }} tabs={[{ id: "all", label: "All", count: rows.length }, { id: "sold", label: "Sold", count: rows.filter((r) => r.sold).length }, { id: "looked", label: "Looked at only", count: unsold.length }]} />}>
        {show.length ? <table className="rp-listtable an-products">
          <caption className="rp-sr-only">{w("Books")}, most sales first</caption>
          <thead><tr><th scope="col" colSpan={2}>{w("Book")}</th><th scope="col" className="rp-an-barcol rp-wide">Views</th><th scope="col" className="rp-num rp-wide"><span className="rp-sr-only">Number of views</span></th><th scope="col" className="rp-num">Bought</th><th scope="col" className="rp-num">Sales</th></tr></thead>
          <tbody>{show.map((r) => (
            <tr key={r.id}>
              <td className="ls-pic"><Photo src={photo(r.id, r.title)} name={r.title} /></td>
              <td><button type="button" className="rp-row-name rp-openname" onClick={() => onOpen(rowOf(r))}>{w(r.title)}</button>{r.sold > 0 && r.views >= 5 && r.sold <= r.views && <span className="rp-row-sub">{rowOf(r).extra} of views ended in a sale</span>}</td>
              <td className="rp-wide"><RowBar value={r.views} max={max} /></td>
              <td className="rp-num rp-wide">{fmt(r.views)}</td>
              <td className="rp-num">{r.sold ? <>{fmt(r.sold)}{r.before > 0 && r.before !== r.sold && <span className="rp-row-sub">{r.sold > r.before ? "up" : "down"} from {fmt(r.before)}</span>}</> : <span className="ls-quiet">None</span>}</td>
              <td className="rp-num">{r.sales ? moneyRound(r.sales) : <span className="ls-quiet">None</span>}</td>
            </tr>
          ))}</tbody>
        </table> : <p className="an-none">{shown === "sold" ? "Nothing sold in these days." : "Everything people looked at also sold."}</p>}
        {list.length > FIRST && !every && <div className="an-more"><SecondaryButton size="sm" onClick={() => setEvery(true)}>Show all {fmt(list.length)}</SecondaryButton></div>}
      </ListCard>
      {full && <Tiles cut="4-4-4" label="What else people wanted">
        <BoardTile title="Bought together" chart="mint" art={d.couples.length ? undefined : "bag"}>
          {d.couples.length ? <TileList label="Bought together">{d.couples.map((c) => <TileRow key={c.key} media={<span className="an-pair"><Photo src={photo(c.a.id, c.a.title)} name={c.a.title} size={40} /><Photo src={photo(c.b.id, c.b.title)} name={c.b.title} size={40} /></span>} name={`${w(c.a.title)} and ${w(c.b.title)}`} note={plural(c.times, "order")} />)}</TileList>
            : <p className="rp-btile-empty">When two things often go in the same order, the pair shows here.</p>}
        </BoardTile>
        <BoardTile title="Wanted, but not for sale" chart="apricot" art={d.gone?.length ? undefined : "shelf"}>
          {d.gone?.length ? <TileList label="Opened while they couldn't be bought">{wanted(d.gone, "view")}</TileList>
            : <p className="rp-btile-empty">Nobody opened anything sold out or coming soon.</p>}
        </BoardTile>
        {d.saved?.length ? <BoardTile title="Saved for later" chart="lilac"><TileList label="Saved for later">{wanted(d.saved, "time")}</TileList></BoardTile>
          : <BoardTile title="What kind sells" chart="sky" art={d.kinds.length ? undefined : "tag"}>
            {d.kinds.length ? <RankBars label="Sales by category" rows={d.kinds.map(([k, n]) => ({ key: k, name: k, value: n, text: moneyRound(n), tone: "sky" }))} /> : <p className="rp-btile-empty">Put your products in categories to see which sell.</p>}
          </BoardTile>}
      </Tiles>}
    </>
  );
}
