// What people said to one checkout question: the split, the days coming up, and the newest answers, each to its order.
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { CheckoutQuestion } from "../../../shared/checkoutQuestions";
import { listDate } from "../orderListHelpers";
import { Initials, RankBars } from "../riso/board";
import { Drawer, SecondaryButton } from "../riso/components";
import { Facts, StoryPart } from "../riso/story";
import { questionAnswers } from "./questionAnswers";

const SHOWN = 10;
const orders = (n: number) => `${n.toLocaleString()} ${n === 1 ? "order" : "orders"}`;

export function AnswersDrawer({ q, orders: all, today, onClose, onChange }: { q: CheckoutQuestion; orders: any[]; today: string; onClose: () => void; onChange: () => void }) {
  const a = useMemo(() => questionAnswers(q, all, today), [q, all, today]);
  const [every, setEvery] = useState(false);
  const top = a.choices[0]?.value ? a.choices[0] : null;
  const next = a.days[0];
  return (
    <Drawer open onClose={onClose} title={q.label} description="What people answered at checkout" footer={<SecondaryButton onClick={onChange}>Change the question</SecondaryButton>}>
      <div className="rp-story">
        <Facts facts={[
          { label: "Answered", value: a.all.length.toLocaleString(), note: a.all.length === 1 ? "order" : "orders" },
          top ? { label: "Picked most", value: top.name, note: `${Math.round((top.value / a.all.length) * 100)}% of answers` }
            : next ? { label: "Next day", value: next.name.split(", ")[1] || next.name, note: orders(next.value) }
            : { label: "Newest", value: listDate(a.all[0]?.order.createdAt) },
        ]} />
        {a.choices.length > 0 && <StoryPart title="How it splits"><RankBars label="Answers" rows={a.choices.map((c) => ({ key: c.key, name: c.name, value: c.value, text: c.value.toLocaleString() }))} /></StoryPart>}
        {a.days.length > 0 && <StoryPart title="Days coming up"><RankBars label="Orders for each day" rows={a.days.slice(0, 8).map((d) => ({ key: d.key, name: d.name, value: d.value, text: orders(d.value) }))} /></StoryPart>}
        <StoryPart title="Newest answers">
          <ul className="rp-storylines">
            {(every ? a.all : a.all.slice(0, SHOWN)).map(({ order, words }) => {
              const who = order.customer?.name || order.customer?.email || `Order ${order.orderId || order.id}`;
              return <li key={order.id}><a className="rp-storygo" href={`#orders/${encodeURIComponent(order.id)}`}><Initials name={who} size={40} /><span className="rp-storyline-main"><strong>{words}</strong><small>{who}, {listDate(order.createdAt)}</small></span><ChevronRight size={18} aria-hidden /></a></li>;
            })}
          </ul>
          {!every && a.all.length > SHOWN && <SecondaryButton onClick={() => setEvery(true)}>Show all {a.all.length}</SecondaryButton>}
        </StoryPart>
      </div>
    </Drawer>
  );
}
