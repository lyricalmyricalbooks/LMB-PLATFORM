// Marketing › Tell a friend: customers share a link, the friend saves on a first order, and the sharer is emailed a gift
// card once that order is paid. The server prices the saving and makes the card (functions/tellFriend.js); this page only
// saves the owner's three choices (`settings/website` › referrals) and reads what the program did this month.
import { useEffect, useMemo, useState } from "react";
import { Gift, Link2, ShoppingBag } from "lucide-react";
import toast from "react-hot-toast";
import { referralProgram, type FriendReward, type ReferralProgram } from "../../shared/referrals";
import { buildStorefrontTokenVars } from "../features/site/themeTokens";
import { getCopy } from "../features/site/storeCopy";
import { adminApi } from "./api";
import { FriendSharers } from "./FriendSharers";
import { friendOrders, sharerCards, sharersOf, type Sharer } from "./friendSharersOf";
import { HOME_SIGN, MONEY_SIGN } from "./moneySign";
import { getOrdersCached } from "./ordersCache";
import { FormChoice, FormToggle } from "./riso/FormKit";
import { Board, BoardTile } from "./riso/board";
import { SaveBar } from "./riso/components";
import "./tellFriend.css";

const FRIEND: { value: FriendReward; label: string }[] = [
  { value: "percent5", label: "5% off" }, { value: "percent10", label: "10% off" }, { value: "percent15", label: "15% off" }, { value: "freeship", label: "Free shipping" },
];
const SHARER = [300, 500, 1000].map((cents) => ({ value: String(cents), label: `${MONEY_SIGN}${cents / 100}` }));

const money = (amount: number, sign = MONEY_SIGN) => `${sign}${amount.toLocaleString("en-CA", Number.isInteger(amount) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export type FriendMonth = { customers: number; sold: number; given: number };

/** This month's figures from the orders that earned a sharer their gift card. Refunded and test orders don't count. */
export function friendMonth(orders: any[]): FriendMonth {
  const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const real = friendOrders(orders).filter((o) => !o.referralReward.at || o.referralReward.at >= start);
  return {
    customers: real.length,
    sold: Math.round(real.reduce((sum, o) => sum + (Number(o.total) || 0), 0) * 100) / 100,
    given: real.reduce((sum, o) => sum + (Number(o.referralReward.minor) || 0), 0) / 100,
  };
}

/** The shopper's card in the shop's own colours and words, so the choices can be seen before saving. */
function Preview({ design, program }: { design: any; program: ReferralProgram }) {
  const friend = program.friendReward === "freeship" ? getCopy(design, "referralFreeShip") : getCopy(design, "referralPercent", { percent: program.friendReward.replace("percent", "") });
  const words = { friend, reward: money(program.rewardCents / 100, HOME_SIGN) }; // as shoppers read it
  const css = useMemo(() => `.tf-shop{${buildStorefrontTokenVars(design || {})}--tf-bg:${design?.backgroundColor || "var(--rp-ink)"};--tf-ink:rgb(var(--fg-rgb));}`, [design]);
  return (
    <figure className="tf-preview">
      <style>{css}</style>
      <div className="tf-shop" aria-hidden="true">
        <div className="tf-card">
          <p className="tf-title">{getCopy(design, "referralHeading", words)}</p>
          <p className="tf-text">{getCopy(design, "referralText", words)}</p>
          <span className="tf-link">{window.location.host}/?ref=…</span>
          <span className="tf-button">{getCopy(design, "referralSend")}</span>
        </div>
      </div>
      <figcaption>What your customer sees</figcaption>
    </figure>
  );
}

export function TellFriend({ settings, onSaved }: { settings: any; onSaved: (patch: { referrals: any }) => void }) {
  const saved = useMemo(() => referralProgram(settings?.referrals), [settings?.referrals]);
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [month, setMonth] = useState<FriendMonth | null>(null);
  const [sharers, setSharers] = useState<Sharer[]>([]);
  useEffect(() => setDraft(saved), [saved]);
  useEffect(() => {
    let gone = false;
    void adminApi.getFriendOrders().then(async (orders) => {
      if (gone) return;
      setMonth(friendMonth(orders));
      const cards = sharerCards(orders);
      if (!cards.length) return;
      const [emails, all] = await Promise.all([adminApi.getFriendSharers(cards), getOrdersCached().catch(() => [])]);
      const names = new Map<string, string>(all.flatMap((o: any) => (o.customer?.email && o.customer?.name ? [[String(o.customer.email).toLowerCase(), String(o.customer.name)] as [string, string]] : [])));
      if (!gone) setSharers(sharersOf(orders, emails, names));
    }).catch(() => { /* the figures stay hidden */ });
    return () => { gone = true; };
  }, []);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const save = async () => {
    setSaving(true);
    try {
      onSaved({ referrals: await adminApi.setReferrals(draft) });
      toast.success(draft.on ? "Saved. Customers can share their link now." : "Saved. Links are switched off.");
    } catch {
      toast.error("That didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const reward = money(draft.rewardCents / 100);
  const saving1 = draft.friendReward === "freeship" ? "free shipping" : `${draft.friendReward.replace("percent", "")}% off`;
  return (
    <>
      <div className="tf-page">
        <Board label="Tell a friend" wide>
          <BoardTile title={draft.on ? "Your customers are sharing" : "Let your customers bring friends"} tone="lilac" className="tf-hero" media={(
            <div className="tf-art" aria-hidden="true">
              <span data-tone="sky"><ShoppingBag /><b>{saving1}</b><i>for the friend</i></span>
              <span data-tone="mint"><Gift /><b>{reward}</b><i>for the sharer</i></span>
            </div>
          )}>
            <p className="rp-btile-big" data-size="name">Give {saving1.replace(/ /g, "\u00a0")}, get{"\u00a0"}{reward}</p>
            <p className="rp-btile-line">You pay nothing until a friend buys.</p>
            <div className="rp-btile-foot tf-switch"><FormToggle label="Let customers share a link" checked={draft.on} onChange={(on) => setDraft({ ...draft, on })} /></div>
          </BoardTile>
          <BoardTile title="So far this month" art="people" tone="mint" phone>
            {month && month.customers > 0 ? (<>
              <p className="rp-btile-big">{month.customers}</p>
              <p className="rp-btile-note">new {month.customers === 1 ? "customer" : "customers"}</p>
              <dl className="tf-month"><div><dt>Sold to them</dt><dd>{money(month.sold)}</dd></div><div><dt>Given to sharers</dt><dd>{money(month.given)}</dd></div></dl>
            </>) : (<>
              <p className="rp-btile-big">0</p>
              <p className="rp-btile-note">{saved.on ? "No friend has bought yet." : "New customers show here once links are on."}</p>
            </>)}
          </BoardTile>
        </Board>

        <FriendSharers sharers={sharers} />

        <ol className="tf-steps" aria-label="How it works">
          <li data-tone="lilac"><i aria-hidden="true"><Link2 /></i><strong>Ann sends her link</strong><span>From her account or the thank-you page.</span></li>
          <li data-tone="sky"><i aria-hidden="true"><ShoppingBag /></i><strong>Priya buys with {saving1}</strong><span>Only on a first order. It fills itself in.</span></li>
          <li data-tone="mint"><i aria-hidden="true"><Gift /></i><strong>Ann is emailed a {reward} gift card</strong><span>Once Priya has paid for at least {money(draft.rewardCents / 50)} of goods. Never for buying from herself, and a full refund cancels it.</span></li>
        </ol>

        <div className="tf-set">
          <section className="tf-rewards" aria-labelledby="tf-rewards">
            <h2 id="tf-rewards">Rewards</h2>
            <FormChoice label="The friend gets" options={FRIEND} value={draft.friendReward} onChange={(friendReward) => setDraft({ ...draft, friendReward })} />
            <FormChoice label="The sharer gets, once the friend buys" options={SHARER} value={String(draft.rewardCents)} onChange={(cents) => setDraft({ ...draft, rewardCents: Number(cents) })} />
          </section>
          <Preview design={settings?.design} program={draft} />
        </div>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={() => void save()} onDiscard={() => setDraft(saved)} />
    </>
  );
}
