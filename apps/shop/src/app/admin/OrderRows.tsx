// The orders inside a "how is it doing" drawer (a discount, a link, a post): what was in each, who bought it, how much.
import { useState } from "react";
import { MONEY_SIGN } from "./moneySign";
import { orderContents } from "./orderBoard";
import { listDate } from "./orderListHelpers";
import { usePhotoFinder } from "./productPhotos";
import { PhotoStack } from "./riso/board";
import { SecondaryButton } from "./riso/components";
import "./marketing.css";

const SHOWN = 6;
const money = (n: number) => `${MONEY_SIGN}${Math.round(n).toLocaleString("en-US")}`;

export function OrderRows({ orders }: { orders: any[] }) {
  const photoOf = usePhotoFinder();
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="ds-orders">
        {(all ? orders : orders.slice(0, SHOWN)).map((o) => (
          <li key={o.id}><a href={`#orders/${encodeURIComponent(o.id)}`}>
            <PhotoStack size={42} items={(o.items || []).filter((i: any) => i && !i.promoGift).slice(0, 2).map((i: any) => ({ src: photoOf(i), name: i.title }))} />
            <span><strong>{o.customer?.name || o.customer?.email || `Order ${o.orderId || o.id}`}</strong><span>{orderContents(o)}, {listDate(o.createdAt)}</span></span>
            <b>{money(Number(o.total) || 0)}</b>
          </a></li>
        ))}
      </ul>
      {!all && orders.length > SHOWN ? <SecondaryButton onClick={() => setAll(true)}>Show all {orders.length}</SecondaryButton> : null}
    </>
  );
}
