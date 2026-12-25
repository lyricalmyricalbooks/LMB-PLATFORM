// One campaign link, opened from its name: everything it has done since it was made, and the code to print again.
import { useMemo, type ReactNode } from "react";
import { Copy } from "lucide-react";
import type { CampaignLink } from "../../shared/campaignLinks";
import { campaignRate, campaignStory } from "./campaignStats";
import { MONEY_SIGN } from "./moneySign";
import { listDate } from "./orderListHelpers";
import { OrderRows } from "./OrderRows";
import { usePhotoFinder } from "./productPhotos";
import { Bars, Photo } from "./riso/board";
import { ActionMenu, Drawer, PrimaryButton, SecondaryButton } from "./riso/components";
import { Facts, StoryPart } from "./riso/story";

export function LinkStory({ link, where, address, qr, orders, onClose, onCopy, onPrint, onChange, onAnother, onDelete }: {
  link: CampaignLink; where: string; address: string; qr: ReactNode;
  /** Null when the orders couldn't be read: the visits still show. */
  orders: any[] | null;
  onClose: () => void; onCopy: () => void; onPrint: () => void; onChange: () => void; onAnother: () => void; onDelete: () => void;
}) {
  const photoOf = usePhotoFinder();
  const s = useMemo(() => campaignStory(link, orders || []), [link, orders]);
  const n = s.orders.length;
  return (
    <Drawer open onClose={onClose} title={link.name} description={`${where}${link.discount ? `, with ${link.discount} filled in` : ""}`}
      footerStart={<ActionMenu label={`More for ${link.name}`} text="More" actions={[
        { label: "Make another like it", onSelect: onAnother }, { label: "Delete", tone: "danger", onSelect: onDelete },
      ]} />}
      footer={<><SecondaryButton icon={<Copy size={16} aria-hidden />} onClick={onCopy}>Copy link</SecondaryButton><PrimaryButton onClick={onChange}>Change it</PrimaryButton></>}>
      <div className="cl-story">
        <Facts facts={[
          ...(orders ? [{ label: "Sold", value: `${MONEY_SIGN}${Math.round(s.sold).toLocaleString("en-US")}`, note: n ? `${n} ${n === 1 ? "order" : "orders"}` : "no orders yet" }] : []),
          { label: "Visits", value: s.visits.toLocaleString("en-US"), note: link.createdAt ? `since ${listDate(link.createdAt)}` : undefined },
          ...(n ? [{ label: "Average order", value: `${MONEY_SIGN}${Math.round(s.sold / n).toLocaleString("en-US")}` }, { label: "New customers", value: s.newPeople, note: s.newPeople === 1 ? "first order with you" : "first orders with you" }] : []),
        ]} />
        {s.visits > 0 ? <StoryPart title="Visits each week" aside={n ? campaignRate({ visits: s.visits, orders: n }) : undefined}><div className="cl-story-bars"><Bars ends label="Visits each week" bars={s.bars} /></div></StoryPart> : null}
        {s.bought.length ? (
          <StoryPart title="What they bought">
            <ul className="rp-storylines">{s.bought.map((b) => <li key={b.key}><Photo src={photoOf(b.item)} name={b.name} size={42} /><span className="rp-storyline-main"><strong>{b.name}</strong></span><b>{b.count}</b></li>)}</ul>
          </StoryPart>
        ) : null}
        {n ? <StoryPart title={n === 1 ? "The order it brought" : `The ${n} orders it brought`}><OrderRows orders={s.orders} /></StoryPart> : null}
        <StoryPart title="Its code">
          <div className="cl-story-code">{qr}<span><strong>{address}</strong><small>It stays the same if you change where it goes, so anything printed still works.</small><SecondaryButton size="sm" onClick={onPrint}>Print it</SecondaryButton></span></div>
        </StoryPart>
      </div>
    </Drawer>
  );
}
