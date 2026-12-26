// Stockroom › Shipping, drawn by the admin itself (no frame): paid website orders still waiting to go out (oldest first,
// late ones flagged, the first one on top) and parcels that cost more to post than the customer paid. A row that is a website order here gets
// Buy label (ShipLabelDialog: the order page's own label path, confirmed first); the stockroom's records are only read.
import { useEffect, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { adminApi } from "../api";
import { InkButton, SecondaryButton, StatusBadge } from "../riso/components";
import { Board, BoardTile, ListCard, PartBar, Photo, longWord } from "../riso/board";
import { usePhotoFinder } from "../productPhotos";
import { useShopWords } from "../shopWords";
import type { NativePageProps } from "./nativePages";
import { RecordsGate } from "./RecordsGate";
import { ShipLabelDialog } from "./ShipLabelDialog";
import { buildShipping, joinShopOrders, LATE_AFTER_DAYS, LOSS_WITHIN_DAYS, shopOrderId, type ShippingView, type WaitingWithOrder } from "./shipping";
import type { StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./stockists.css";
import "../lists.css";
import { SHOP_CURRENCY } from "../moneySign";

const ago = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;
const hash = (num: string) => (num.startsWith("#") ? num : `#${num}`);

/** At most this many waiting rows are looked up as website orders (one read each, plus its private record). */
const LOOKUP_LIMIT = 60;

/** The website orders behind the waiting rows, by row key (null = none; absent = still loading or not looked up). */
function useShopOrders(view: ShippingView) {
  const [found, setFound] = useState<Record<string, any | null>>({});
  useEffect(() => {
    let alive = true;
    view.waiting.slice(0, LOOKUP_LIMIT).forEach((row) => {
      const id = shopOrderId(row.num);
      const done = (order: any | null) => { if (alive) setFound((f) => ({ ...f, [row.key]: order })); };
      if (!id) return done(null);
      adminApi.getOrderById(id).then((o) => done(o || null), () => done(null));
    });
    return () => { alive = false; };
  }, [view.waiting.map((r) => `${r.key}\u0001${r.num}`).join("\u0002")]);
  return [found, setFound] as const;
}

export function ShippingBoard({ view: base }: { view: ShippingView }) {
  const w = useShopWords();
  const [found, setFound] = useShopOrders(base);
  const [labelFor, setLabelFor] = useState<WaitingWithOrder | null>(null);
  const waiting = joinShopOrders(base.waiting, found);
  const view = { ...base, waiting };
  const photoOf = usePhotoFinder();
  const next = waiting[0];
  const lateCount = waiting.filter((o) => o.late).length;
  const contents = (o: WaitingWithOrder) => `${o.qty} × ${o.titles.join(", ") || w("book")}`;
  return (
    <div className="rp-sk">
      <Board label="Parcels at a glance">
        {next ? (
          <BoardTile title={next.late ? "Post this one first" : "Next to post"} tone={next.late ? "apricot" : "sky"} aside={`Waiting ${ago(next.days)}`}
            media={photoOf({ title: next.titles[0] }) ? <Photo src={photoOf({ title: next.titles[0] })} name={next.titles[0]} /> : undefined}>
            <p className="rp-btile-big" data-size="name" data-long={longWord(next.customer)}>{next.customer}</p>
            <p className="rp-btile-line">{contents(next)}</p>
            <p className="rp-btile-note">{[next.num ? hash(next.num) : "", next.destination].filter(Boolean).join(", ")}</p>
            {next.shopOrderId && <div className="rp-btile-foot"><InkButton onClick={() => setLabelFor(next)}>Buy this label</InkButton></div>}
          </BoardTile>
        ) : (
          <BoardTile title="To post" art="parcel" tone="mint">
            <p className="rp-btile-big" data-size="words">Nothing to post</p>
            <p className="rp-btile-note">Every paid order with an address has gone out, or has a label.</p>
          </BoardTile>
        )}
        {next && (
          <BoardTile title="Waiting to go" chart="sky">
            <p className="rp-btile-big">{waiting.length} <small>{waiting.length === 1 ? "parcel" : "parcels"}</small></p>
            <p className="rp-btile-note">{lateCount ? `${lateCount} waiting ${LATE_AFTER_DAYS} days or more` : `None has waited ${LATE_AFTER_DAYS} days`}</p>
            <div className="rp-btile-foot"><PartBar tall parts={[{ key: "late", value: lateCount, name: "Late", look: "accent" }, { key: "rest", value: waiting.length - lateCount, name: "On time", look: "ink" }]} /></div>
          </BoardTile>
        )}
        <BoardTile title="Lost on postage" chart="apricot" phone={view.losses.length > 0}>
          {view.losses.length ? <>
            <p className="rp-btile-big" data-size="money">{fmt(view.lossTotal, SHOP_CURRENCY)}</p>
            <p className="rp-btile-note">more than customers paid, in the last {LOSS_WITHIN_DAYS} days</p>
            <ul className="ls-losses" aria-label="Parcels that cost more to post than was paid">{[...view.losses].sort((a, b) => b.gap - a.gap).slice(0, 3).map((l) => (
              <li key={l.num}><span>{hash(l.num)}{l.destination ? <small>{l.destination}</small> : null}</span><b>{fmt(l.gap, SHOP_CURRENCY)}</b></li>
            ))}</ul>
            <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => { window.location.hash = "#settings/shipping"; }}>Change what you charge</SecondaryButton></div>
          </> : <p className="rp-btile-empty">{view.websiteOrders ? `Customers covered the postage on every parcel in the last ${LOSS_WITHIN_DAYS} days.` : "A parcel that costs more to post than the customer paid shows here."}</p>}
        </BoardTile>
      </Board>
      {next && (
        <ListCard label="Parcels waiting to be sent">
          <table className="rp-listtable">
            <caption className="rp-sr-only">Parcels waiting to be sent, oldest first</caption>
            <thead><tr>
              <th scope="col" colSpan={2}>To</th><th scope="col" className="rp-wide">Contents</th><th scope="col">Waiting</th>
              <th scope="col"><span className="rp-sr-only">Label</span></th>
            </tr></thead>
            <tbody>{waiting.map((o) => (
              <tr key={o.key}>
                <td className="ls-pic"><Photo src={photoOf({ title: o.titles[0] })} name={o.titles[0] || o.customer} /></td>
                <td>{o.shopOrderId ? <a className="rp-row-name" href={`#orders/${encodeURIComponent(o.shopOrderId)}`}>{o.customer}</a> : <span className="rp-row-name">{o.customer}</span>}<span className="rp-row-sub">{[o.num ? hash(o.num) : "", o.destination].filter(Boolean).join(", ")}</span></td>
                <td className="rp-wide">{contents(o)}</td>
                <td>{o.late ? <StatusBadge glyph={false} tone="danger">{ago(o.days)}</StatusBadge> : ago(o.days)}</td>
                <td className="ls-acts">{o.shopOrderId ? <SecondaryButton size="sm" onClick={() => setLabelFor(o)}>Buy label</SecondaryButton> : null}</td>
              </tr>
            ))}</tbody>
          </table>
        </ListCard>
      )}
      {labelFor?.shopOrderId && (
        <ShipLabelDialog orderId={labelFor.shopOrderId} title={labelFor.num ? hash(labelFor.num) : "this order"} onClose={() => setLabelFor(null)}
          onBought={() => { const key = labelFor.key; setFound((f) => ({ ...f, [key]: { ...(f[key] || {}), labelUrl: "bought" } })); }} />
      )}
    </div>
  );
}

export function ShippingPage({ load }: Partial<NativePageProps> & { load?: () => Promise<StockroomRecords> }) {
  return <RecordsGate what="shipping" load={load}>{(records) => <ShippingBoard view={buildShipping(records)} />}</RecordsGate>;
}
