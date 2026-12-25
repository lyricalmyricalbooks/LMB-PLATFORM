// One discount, opened from its ticket: what it brought in, the orders that used it, its link, and the press that keeps
// it going. Changing its rules is still the edit page.
import { useState } from "react";
import { Link2 } from "lucide-react";
import { discountTicket } from "./discountTicket";
import { keepGoing, type DiscountResults } from "./discountResults";
import { discountState } from "./discountState";
import { copyText } from "./clipboard";
import { useShopWords } from "./shopWords";
import { ActionMenu, Drawer, PrimaryButton, SecondaryButton } from "./riso/components";
import { OrderRows } from "./OrderRows";
import { MONEY_SIGN } from "./moneySign";

const money = (n: number) => `${MONEY_SIGN}${Math.round(n).toLocaleString("en-US")}`;

export function DiscountStory({ discount: d, name, books, results: r, usual, link, onEdit, onKeep, actions, onClose }: {
  discount: any; name: string; books: any[];
  /** Null while the orders are still being read, or can't be. */
  results: DiscountResults | null;
  /** The average order without a discount. */
  usual: number | null;
  link?: string; onEdit: () => void; onKeep: (patch: Record<string, unknown>, done: string) => Promise<void>;
  actions: Parameters<typeof ActionMenu>[0]["actions"]; onClose: () => void;
}) {
  const w = useShopWords();
  const [busy, setBusy] = useState(false);
  const t = discountTicket(d, books);
  const more = keepGoing(d);
  const live = discountState(d).key === "active";
  const orders = r?.orders || [];
  const gap = usual !== null && r && orders.length >= 3 ? Math.round(r.average - usual) : 0;
  return (
    <Drawer open onClose={onClose} title={name} description={`${t.offer}. ${w(t.who)}. ${t.when}.`}
      footerStart={<ActionMenu label={`More for ${name}`} text="More" actions={actions} />}
      footer={<>
        {link && live ? <SecondaryButton icon={<Link2 size={16} aria-hidden />} onClick={() => { void copyText(link, "Share link"); }}>Copy link</SecondaryButton> : null}
        <PrimaryButton onClick={onEdit}>Edit</PrimaryButton>
      </>}>
      <div className="ds">
        {more ? (
          <div className="ds-keep">
            <p><strong>{t.when}</strong>{t.limit ? <span>{t.used} of {t.limit} used</span> : null}</p>
            <SecondaryButton disabled={busy} onClick={async () => { setBusy(true); await onKeep(more.patch, more.done); setBusy(false); }}>{more.label}</SecondaryButton>
          </div>
        ) : null}
        {r && orders.length ? (
          <>
            <dl className="ds-facts">
              <div data-lead=""><dt>Brought in</dt><dd>{money(r.revenue)}</dd></div>
              <div><dt>Taken off</dt><dd>{money(r.given)}</dd></div>
              <div><dt>Average order</dt><dd>{money(r.average)}{gap ? <small>{money(Math.abs(gap))} {gap > 0 ? "more" : "less"} than without a discount</small> : null}</dd></div>
              <div><dt>New customers</dt><dd>{r.newPeople}<small>{r.newPeople === 1 ? "first order with you" : "first orders with you"}</small></dd></div>
            </dl>
            <section>
              <h3>{orders.length === 1 ? "The order that used it" : `The ${orders.length} orders that used it`}</h3>
              <OrderRows orders={orders} />
            </section>
          </>
        ) : r ? (
          <div className="ds-none"><strong>No paid orders with it yet</strong><p>{link && live ? "Send its link in a newsletter or put it on social media. It fills the code in at checkout." : "What it brings in shows here once an order uses it."}</p></div>
        ) : null}
      </div>
    </Drawer>
  );
}
