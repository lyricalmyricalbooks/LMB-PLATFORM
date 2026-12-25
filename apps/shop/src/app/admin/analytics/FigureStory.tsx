// One figure in Analytics, opened from its name (a place visitors came from, a product, a row of a report, a note):
// the orders behind it, what was in them and what to do about it. The figures come from storyFigures.ts.
import type { ReactNode } from "react";
import { shopMoney } from "../../../shared/shopCurrency";
import { SHOP_CURRENCY } from "../moneySign";
import { OrderRows } from "../OrderRows";
import { usePhotoFinder } from "../productPhotos";
import { Bars, Photo, type Bar } from "../riso/board";
import { Drawer } from "../riso/components";
import { NextSteps, type NextStep } from "../riso/popup";
import { Facts, StoryPart, type Fact } from "../riso/story";
import type { OrderFigures } from "./storyFigures";

const money = (n: number) => shopMoney(n, SHOP_CURRENCY);

/** What the orders took, for the tiles at the top. */
export const orderFacts = (f: OrderFigures): Fact[] => (f.orders.length ? [
  { label: "Sold", value: money(f.sold), note: `${f.orders.length} ${f.orders.length === 1 ? "order" : "orders"}` },
  { label: "Average order", value: money(f.average) },
  { label: "New customers", value: f.newPeople, note: f.newPeople === 1 ? "first order with you" : "first orders with you" },
] : []);

export function OrderParts({ figures, bought = true, none }: { figures: OrderFigures; bought?: boolean; none?: string }) {
  const photoOf = usePhotoFinder();
  const n = figures.orders.length;
  if (!n) return none ? <p className="rp-storynone">{none}</p> : null;
  return <>
    {bought && figures.bought.length > 0 && (
      <StoryPart title="What they bought">
        <ul className="rp-storylines">{figures.bought.map((b) => <li key={b.key}><Photo src={photoOf(b.item)} name={b.name} size={42} /><span className="rp-storyline-main"><strong>{b.name}</strong></span><b>{b.count}</b></li>)}</ul>
      </StoryPart>
    )}
    <StoryPart title={n === 1 ? "The order" : `The ${n} orders`}><OrderRows orders={figures.orders} /></StoryPart>
  </>;
}

export function FigureStory({ title, description, facts, chart, children, steps = [], onClose }: {
  title: string; description: string; facts: Fact[]; chart?: { title: string; bars: Bar[] }; children?: ReactNode; steps?: NextStep[]; onClose: () => void;
}) {
  return (
    <Drawer open onClose={onClose} title={title} description={description}>
      <div className="rp-story">
        {facts.length > 0 && <Facts facts={facts} />}
        {chart && chart.bars.some((b) => b.value > 0) && <StoryPart title={chart.title}><div className="rp-story-bars"><Bars ends label={chart.title} bars={chart.bars} /></div></StoryPart>}
        {children}
        <NextSteps steps={steps} />
      </div>
    </Drawer>
  );
}
