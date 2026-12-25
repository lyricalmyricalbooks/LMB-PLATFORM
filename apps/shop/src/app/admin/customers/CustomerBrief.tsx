// Who someone is to the shop, in a few lines, beside their order (OrderDetail.tsx) and beside their message
// (Messages.tsx): how many orders, what they spent, the private note, and a way to their page.
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { adminApi } from "../api";
import { emailHash } from "../emailHash";
import { messagesData } from "../messagesApi";
import { MONEY_SIGN } from "../moneySign";
import { orderContents, orderProgress } from "../orderBoard";
import { listDate } from "../orderListHelpers";
import { peekOrders } from "../ordersCache";
import { usePhotoFinder } from "../productPhotos";
import { PhotoStack } from "../riso/board";
import { briefOf } from "./customerStory";
import "./customerBrief.css";

const keyOf = (email?: string) => String(email || "").trim().toLowerCase();
const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

/** Their orders, newest first: from the list the admin already holds, else asked for by address. Null while unknown. */
export function useOrdersOf(email?: string): { orders: any[] | null; full: boolean } {
  const key = keyOf(email);
  const [found, setFound] = useState<{ key: string; orders: any[] | null; full: boolean }>({ key: "", orders: null, full: false });
  useEffect(() => {
    if (!key) return;
    let live = true;
    const put = (list: any[], full = false) => live && setFound({ key, full, orders: list.filter((o) => o && o.isTest !== true).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))) });
    const held = peekOrders();
    if (held) put(held.filter((o) => keyOf(o?.customer?.email) === key));
    else messagesData.ordersFor(key).then((r) => put(r.docs, r.full), () => {});
    return () => { live = false; };
  }, [key]);
  return found.key === key ? found : { orders: null, full: false };
}

/** The private note and tags kept on them; blank until read, and when there is none. */
function useNoteOf(email?: string): { note: string; tags: string[] } | null {
  const key = keyOf(email);
  const [found, setFound] = useState<{ key: string; note: string; tags: string[] } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    void (async () => {
      const row = await adminApi.getCustomerNote(await emailHash(key));
      if (live) setFound({ key, note: String(row?.note || "").trim(), tags: Array.isArray(row?.tags) ? row.tags : [] });
    })().catch(() => {});
    return () => { live = false; };
  }, [key]);
  return found?.key === key ? found : null;
}

export function CustomerBrief({ email, name, orders, full, order, onOpenOrder }: {
  email?: string; name?: string;
  orders: any[] | null; /** There are more orders than were read. */ full?: boolean;
  /** The order this sits beside: says which of theirs it is, instead of showing their last one. */
  order?: any; onOpenOrder?: (id: string) => void;
}) {
  const photoOf = usePhotoFinder();
  const note = useNoteOf(email);
  const key = keyOf(email);
  if (!key) return null;
  const first = String(name || "").trim().split(/\s+/)[0] || "";
  const b = orders ? briefOf(orders, order) : null;
  const last = !order && orders?.[0];
  return (
    <div className="cb">
      {b && (
        <p className="cb-line">
          <strong>{b.place || (b.count ? `${b.count}${full ? "+" : ""} order${b.count === 1 ? "" : "s"}` : "Hasn't ordered yet")}</strong>
          {b.count > 0 && (b.count > 1 || !order) && <span>{money(b.spent)}{full ? "+" : ""} spent{order ? ` over ${b.count}${full ? "+" : ""} orders` : ""}</span>}
        </p>
      )}
      {last && onOpenOrder && (
        <button type="button" className="cb-last" onClick={() => onOpenOrder(last.id)}>
          <PhotoStack size={40} items={(last.items || []).filter((i: any) => i && !i.promoGift).map((i: any) => ({ src: photoOf({ id: i.id ?? i.bookId, title: i.title }), name: i.title }))} />
          <span><strong>{orderContents(last) || "Their last order"}</strong><span>{listDate(last.createdAt)}, {orderProgress(last).text.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}</span></span>
        </button>
      )}
      {note && (note.note || note.tags.length > 0) && (
        <div className="cb-note">
          {note.tags.length > 0 && <p className="cb-tags">{note.tags.map((t) => <span key={t}>{t}</span>)}</p>}
          {note.note && <p>{note.note}</p>}
        </div>
      )}
      <a className="cb-page" href={`#customers/${encodeURIComponent(key)}`}>{first ? `Open ${first}'s page` : "Open their page"} <ArrowRight size={15} aria-hidden /></a>
    </div>
  );
}
