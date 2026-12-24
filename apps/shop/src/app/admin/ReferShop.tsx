import { Copy, Mail, MessageCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { copyText } from "./clipboard";
import { HubNotReady } from "./BillingHub";
import { billingCall } from "./platformBilling";
import { hubReady, type PlatformPlan } from "./platformPlan";
import { usePlatformPlan } from "./platformPlanApi";
import { Board, BoardTile, Initials, ListCard, StepTrack } from "./riso/board";
import { EmptyState, ErrorState, LoadingState, PrimaryButton } from "./riso/components";
import { TileArt } from "./riso/tileArt";
import { billWords, emailLink, inviteDay, inviteWords, offerLine, shopLine, shortLink, type ReferralAnswer } from "./shopInvites";
import "./referShop.css";

// Settings › Refer a shop (#settings/refer): the shop's own invite link, its next bill with any free months on it, and
// how far each invited shop has got. Everything comes from the platform's `referrals` call; nothing here gives a month.

export function ReferShopSettings() {
  const { plan, failed } = usePlatformPlan(true);
  if (plan === undefined) return <LoadingState label="Reading your invites…" />;
  if (!plan && failed) return <ErrorState title="Invites not loaded" description="Your invites couldn't be read just now. Check your connection, then open this page again." />;
  if (!plan) return <NotYet />;
  return hubReady(plan) ? <ReferShop plan={plan} /> : <HubNotReady plan={plan} />;
}

const NotYet = () => <EmptyState sketch="cards" tone="lilac" title="Your invite link comes with your plan" description="Once your plan has started, your link shows here, ready to send." />;

function ReferShop({ plan }: { plan: PlatformPlan }) {
  const [answer, setAnswer] = useState<ReferralAnswer | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      setAnswer((await billingCall<{ referrals: ReferralAnswer | null }>(plan, "referrals")).referrals ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your invites couldn't be read. Try again in a minute.");
    }
  }, [plan.hub, plan.shopId]);
  useEffect(() => { void load(); }, [load, plan.state]);

  if (error) return <ErrorState title="Invites not loaded" description={error} onRetry={() => void load()} />;
  if (answer === undefined) return <LoadingState label="Reading your invites…" />;
  if (!answer) return <NotYet />;
  return (
    <div className="rf">
      <Board label="Refer a shop" wide>
        <InviteTile invite={answer} />
        <BillTile bill={answer.bill} left={answer.left} />
      </Board>
      <Invited shops={answer.shops} offer={answer.offer} />
    </div>
  );
}

function InviteTile({ invite }: { invite: ReferralAnswer }) {
  const message = async () => {
    const { body } = inviteWords(invite);
    if (!navigator.share) { await copyText(body, "Message"); return; }
    // Closing the share panel rejects too: nothing went wrong, so nothing is said.
    try { await navigator.share({ text: body }); } catch (e) { if ((e as Error)?.name !== "AbortError") await copyText(body, "Message"); }
  };
  return (
    <BoardTile title="Know someone who'd like their own shop?" tone="lilac" className="rf-invite" media={<div className="rf-art" aria-hidden="true"><TileArt name="store" /></div>}>
      <p className="rf-say">{offerLine(invite.offer)}</p>
      <div className="rf-link">
        <span className="rf-address">{shortLink(invite.link)}</span>
        <PrimaryButton icon={<Copy size={16} aria-hidden />} onClick={() => void copyText(invite.link, "Link")}>Copy link</PrimaryButton>
      </div>
      <div className="rf-more">
        <a href={emailLink(invite)}><Mail size={16} aria-hidden /> Email it</a>
        <button type="button" onClick={() => void message()}><MessageCircle size={16} aria-hidden /> Message it</button>
      </div>
    </BoardTile>
  );
}

function BillTile({ bill, left }: Pick<ReferralAnswer, "bill" | "left">) {
  const later = left ? <p className="rf-later">{left} more comes off the bills after.</p> : null;
  if (!bill) {
    return (
      <BoardTile title="Your next bill" tone="mint" phone>
        <p className="rp-btile-big" data-size="words">No bill coming up</p>
        {later ?? <p className="rf-later">Free months you earn come off the next one.</p>}
      </BoardTile>
    );
  }
  return (
    <BoardTile title="Your next bill" tone="mint" aside={bill.date ? inviteDay(bill.date) : undefined} phone>
      <p className="rp-btile-big" data-size="money">{bill.total}</p>
      <dl className="rf-bill">
        {bill.lines.map((line, i) => <div key={i}><dt>{billWords(line)}</dt><dd>{line.amount}</dd></div>)}
        {bill.discount && <div><dt>Discount</dt><dd>{bill.discount.startsWith("-") ? bill.discount : `-${bill.discount}`}</dd></div>}
        {bill.tax && <div><dt>Tax</dt><dd>{bill.tax}</dd></div>}
      </dl>
      {later}
    </BoardTile>
  );
}

function Invited({ shops, offer }: Pick<ReferralAnswer, "shops" | "offer">) {
  return (
    <ListCard label="Shops you invited">
      <h2 className="rf-title">Shops you invited</h2>
      {shops.length ? (
        <ul className="rf-list">
          {shops.map((shop, i) => {
            const name = shop.name || "A shop that isn't named yet";
            return (
              <li key={`${shop.invitedAt}-${i}`}>
                <Initials name={shop.name} size={48} />
                <span className="rf-name"><strong>{name}</strong><em>Invited {inviteDay(shop.invitedAt)}</em></span>
                <StepTrack step={shop.step} of={3} text={shopLine(shop, offer)} strong={shop.step === 3} />
              </li>
            );
          })}
        </ul>
      ) : <EmptyState inline title="No one yet" description="A shop shows here once it signs up from your link." />}
    </ListCard>
  );
}
