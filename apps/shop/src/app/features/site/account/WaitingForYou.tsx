import { Link } from "react-router";
import { productHref } from "../../../lib/productHref";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { ACCOUNT_PATHS, dueLine, type Copy } from "./accountRules";
import type { AccountHome } from "./accountHome";

/** What the customer could use or do next: a gift card, their points, a review. Nothing waiting, nothing shown. */
export function WaitingForYou({ design, home, cards, review, formatPrice }: { design: any; home: AccountHome | null; cards: boolean; review: any | null; formatPrice: (n: number) => string }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const balance = cards ? (home?.giftCards || []).reduce((sum, card) => sum + card.balanceMinor, 0) : 0;
  const points = cards ? home?.points : null;
  const reward = points?.rewards[0];
  const late = (home?.trade?.invoices || [])[0];
  if (!balance && !points && !review && !late) return null;
  return (
    <section {...regionProps("accountWaiting")} aria-labelledby="fm-acct-waiting" className="fm-acct-sec">
      <h2 id="fm-acct-waiting" className="fm-acct-h2">{copy("accountWaiting")}</h2>
      <ul className="fm-acct-wait-list">
        {late && <li>
          <h3>{copy("accountTradeUnpaid")}</h3>
          <p className="fm-acct-soft">{copy("accountOrderNumber", { order: late.orderId })}{late.dueAt ? `. ${dueLine(late.dueAt, copy)}` : ""}</p>
          <Link to={ACCOUNT_PATHS.trade} className="fm-acct-u">{copy("accountTradeSee")}</Link>
        </li>}
        {balance > 0 && <li>
          <h3>{copy("accountCards")}</h3>
          <p className="fm-acct-big" translate="no">{formatPrice(balance / 100)}</p>
          <p className="fm-acct-soft">{copy("accountCardsAtCheckout")}</p>
        </li>}
        {points && <li>
          <h3>{copy("accountPoints")}</h3>
          <p className="fm-acct-big">{points.balance}</p>
          <p className="fm-acct-soft">{reward ? copy("accountRewardReady", { amount: formatPrice(reward.minor / 100), code: reward.code }) : copy("accountPointsNext", { points: points.toNext, amount: formatPrice(points.rewardMinor / 100) })}</p>
        </li>}
        {review && <li>
          <h3>{copy("accountAskReview")}</h3>
          <p className="fm-acct-soft">{copy("accountAskReviewText", { item: review.title })}</p>
          <Link to={`${productHref(review.slug || review.id)}#write-a-review`} className="fm-acct-u">{copy("accountAskReviewButton")}</Link>
        </li>}
      </ul>
    </section>
  );
}
