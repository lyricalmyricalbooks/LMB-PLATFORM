// Marketing › Tell a friend: the customers whose links brought someone, best first, each opening the orders they brought.
import { useState } from "react";
import { HOME_SIGN, MONEY_SIGN } from "./moneySign";
import { OrderRows } from "./OrderRows";
import type { Sharer } from "./friendSharersOf";
import { Initials, ListCard } from "./riso/board";
import { Drawer, PrimaryButton, SecondaryButton } from "./riso/components";
import { Facts, StoryPart } from "./riso/story";
import { copyText } from "./clipboard";

const SHOWN = 5;
const money = (n: number, sign = HOME_SIGN) => `${sign}${n.toLocaleString("en-CA", Number.isInteger(n) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function FriendSharers({ sharers }: { sharers: Sharer[] }) {
  const [open, setOpen] = useState<Sharer | null>(null);
  const [all, setAll] = useState(false);
  if (!sharers.length) return null;
  return (
    <>
      <ListCard label="Who is sharing">
        <div className="tf-sharers">
          <header><h2>Who is sharing</h2><span>Last 12 months</span></header>
          <ul>
            {(all ? sharers : sharers.slice(0, SHOWN)).map((s) => (
              <li key={s.code}><button type="button" onClick={() => setOpen(s)}>
                <Initials name={s.name} />
                <span><strong>{s.name}</strong><small>{s.orders.length} {s.orders.length === 1 ? "friend" : "friends"} bought</small></span>
                <b>{money(s.sold)}<small>sold</small></b>
              </button></li>
            ))}
          </ul>
          {!all && sharers.length > SHOWN ? <SecondaryButton onClick={() => setAll(true)}>Show all {sharers.length}</SecondaryButton> : null}
        </div>
      </ListCard>
      {open && (
        <Drawer open onClose={() => setOpen(null)} title={open.name} description={open.email && open.email !== open.name ? open.email : "Shares your link"}
          footer={open.email ? <><SecondaryButton onClick={() => { void copyText(open.email, "Email"); }}>Copy email</SecondaryButton><PrimaryButton onClick={() => { window.location.href = `mailto:${encodeURIComponent(open.email)}`; }}>Say thank you</PrimaryButton></> : undefined}>
          <div className="rp-story">
            <Facts facts={[{ label: "Sold to friends", value: money(open.sold, MONEY_SIGN), note: `${open.orders.length} ${open.orders.length === 1 ? "friend" : "friends"}` }, { label: "Earned", value: money(open.earned, MONEY_SIGN), note: "in gift cards" }]} />
            <StoryPart title={open.orders.length === 1 ? "The friend who bought" : "The friends who bought"}><OrderRows orders={open.orders} /></StoryPart>
          </div>
        </Drawer>
      )}
    </>
  );
}
