import toast from "react-hot-toast";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { shortDay, type Copy } from "./accountRules";
import type { AccountHome } from "./accountHome";

/** The customer's gift cards, and their points when the shop gives them. */
export function GiftCards({ design, home, formatPrice }: { design: any; home: AccountHome; formatPrice: (n: number) => string }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const { giftCards, points } = home;
  const copyCode = (code: string) => navigator.clipboard?.writeText(code).then(() => toast.success(copy("accountCardsCopied")), () => {});
  const row = (code: string, amount: number, notes: string[]) => (
    <li key={code} className="fm-acct-plain">
      <div>
        <p className="fm-acct-big" translate="no">{formatPrice(amount / 100)}</p>
        <p className="fm-acct-code" translate="no" data-clarity-mask="true">{code}</p>
        {notes.length > 0 && <p className="fm-acct-soft">{notes.join(". ")}</p>}
      </div>
      <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => copyCode(code)}>{copy("accountCardsCopy")}</button>
    </li>
  );
  const until = (day: string) => (day ? copy("accountCardsUntil", { date: shortDay(`${day}T12:00:00`) }) : "");
  return (
    <>
      <section {...regionProps("accountCards")} className="fm-acct-sec fm-acct-part">
        {giftCards.length ? <>
          <p className="fm-acct-soft">{copy("accountCardsHow")}</p>
          <ul className="fm-acct-lines">{giftCards.map((card) => row(card.code, card.balanceMinor, [card.from ? copy("accountCardsFrom", { name: card.from }) : "", until(card.expiresOn)].filter(Boolean)))}</ul>
        </> : <p className="fm-acct-soft">{copy("accountCardsEmpty")}</p>}
      </section>
      {points && (
        <section {...regionProps("accountPoints")} aria-labelledby="fm-acct-points" className="fm-acct-sec fm-acct-part">
          <h2 id="fm-acct-points" className="fm-acct-h2">{copy("accountPoints")}</h2>
          <div>
            <p className="fm-acct-big">{points.balance}</p>
            <p className="fm-acct-soft">{copy("accountPointsNext", { points: points.toNext, amount: formatPrice(points.rewardMinor / 100) })}</p>
          </div>
          {points.rewards.length > 0 && <ul className="fm-acct-lines">{points.rewards.map((r) => row(r.code, r.minor, [copy("accountRewardNote"), until(r.until)].filter(Boolean)))}</ul>}
        </section>
      )}
    </>
  );
}
