// Marketing › SEO, "Is it working?": the pages people bought from after finding the shop on Google, and how many people
// found it without knowing its name. Worked out in searchSales.ts.
import { useEffect, useMemo, useState } from "react";
import type { Order } from "./overview/overviewInsights";
import { fmt, moneyRound } from "./analytics/parts";
import { BoardTile, Photo } from "./riso/board";
import { Dialog, SecondaryButton } from "./riso/components";
import { KindIcon } from "./SearchFigures";
import { googleSales, ordersSince, type GoogleSales, type NewPeople } from "./searchSales";
import type { DeskRow } from "./searchOrder";

/** What Google sold in the period; null while the orders are read. */
export function useGoogleSales(on: boolean, days: number, rows: DeskRow[], shop: { books: any[]; pages: any[] } | null): GoogleSales | "failed" | null {
  const [read, setRead] = useState<{ days: number; orders: Order[] } | "failed" | null>(null);
  useEffect(() => {
    if (!on || (read && read !== "failed" && read.days >= days)) return;
    let live = true;
    setRead(null);
    void ordersSince(days).then((orders) => { if (live) setRead({ days, orders }); }, () => { if (live) setRead("failed"); });
    return () => { live = false; };
  }, [on, days]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => (read === "failed" ? read : read && shop ? googleSales(read.orders, rows, shop, days) : null), [read, rows, shop, days]);
}

const FIRST = 3;
const sales = (n: number) => `${fmt(n)} ${n === 1 ? "order" : "orders"}`;

export function SalesFromGoogle({ sales: sold, rows, photoOf }: { sales: GoogleSales | "failed" | null; rows: DeskRow[]; photoOf: (p: { id: string; title: string }) => string | undefined }) {
  const [all, setAll] = useState(false);
  const kinds = new Map(rows.map((r) => [r.key, r.item]));
  const list = (some: GoogleSales["pages"]) => (
    <ul className="sf-lines sf-money">{some.map((p) => {
      const item = kinds.get(p.key);
      return (
        <li key={p.key || "other"}>
          {item?.kind === "product" ? <Photo src={photoOf({ id: item.id, title: item.title })} name={item.title} size={44} /> : <KindIcon kind={item?.kind || "page"} />}
          <span><b>{p.name}</b><small>{sales(p.orders)}</small></span><strong>{moneyRound(p.sold)}</strong>
        </li>
      );
    })}</ul>
  );
  if (!sold) return <BoardTile title="Pages that bring sales"><p className="rp-btile-line" role="status">Reading your orders…</p></BoardTile>;
  if (sold === "failed") return <BoardTile title="Pages that bring sales"><p className="rp-btile-big" data-size="words">Couldn’t be read</p><p className="rp-btile-line">Come back in a minute and it should be here.</p></BoardTile>;
  if (!sold.orders) return <BoardTile title="Pages that bring sales" art="bag"><p className="rp-btile-big" data-size="words">No orders from Google yet</p><p className="rp-btile-line">When someone finds you there and buys, the page that brought them shows here.</p></BoardTile>;
  return (
    <BoardTile title="Pages that bring sales">
      <p className="rp-btile-big" data-size="words">{moneyRound(sold.sold)} from Google</p>
      {list(sold.pages.slice(0, FIRST))}
      {sold.pages.length > FIRST && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>See all {sold.pages.length}</SecondaryButton></div>}
      {all && <Dialog open onClose={() => setAll(false)} title="Pages that bring sales" mark={null} description={`${sales(sold.orders)} from people who found you on Google. Ads aren’t counted.`}>{list(sold.pages)}</Dialog>}
    </BoardTile>
  );
}

const MIN_VISITS = 10;
const said = (words: string[]) => words.map((w) => `“${w}”`).join(", ");
export function NewPeopleTile({ people, before }: { people: NewPeople | null; /** "the 28 days before". */ before: string }) {
  if (!people || people.fresh + people.byName < MIN_VISITS) return <BoardTile title="New people" art="people"><p className="rp-btile-big" data-size="words">Too early to say</p><p className="rp-btile-line">Once more people come from Google, this shows how many didn’t know your name.</p></BoardTile>;
  const { fresh, byName, more } = people;
  return (
    <BoardTile title="New people" chart="mint">
      <p className="rp-btile-big" data-size="words">{fresh > byName ? "Most didn’t know your name" : fresh === byName ? "Half didn’t know your name" : "Most looked for you by name"}</p>
      <div className="sf-split-bar" aria-hidden="true">{fresh > 0 && <i style={{ flexGrow: fresh }} />}{byName > 0 && <i data-known="" style={{ flexGrow: byName }} />}</div>
      <dl className="sf-split">
        <div><dt>found you by what you sell</dt><dd>{fmt(fresh)}</dd>{people.freshWords.length > 0 && <small>{said(people.freshWords)}</small>}</div>
        <div><dt>looked for you by name</dt><dd>{fmt(byName)}</dd>{people.nameWords.length > 0 && <small>{said(people.nameWords)}</small>}</div>
      </dl>
      {more !== null && <p className="rp-btile-line">{more === 0 ? `As many new people as in ${before}.` : `New people are ${more > 0 ? "up" : "down"} ${fmt(Math.abs(more))} on ${before}.`}</p>}
    </BoardTile>
  );
}
