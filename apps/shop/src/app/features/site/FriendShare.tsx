import { useEffect, useState } from "react";
import { Check, Copy, Send } from "lucide-react";
import type { User } from "firebase/auth";
import { referralCodeFor, referralProgram } from "../../../shared/referrals";
import { shopNameFromSettings } from "../../../shared/shopIdentity";
import { useCurrency } from "../../CurrencyContext";
import { functionFetch } from "../../lib/functionsBase";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";

/** What the friend gets, in the shop's words: "10% off" or "free shipping". */
export function friendGets(design: any, settings: any): string {
  const { friendReward } = referralProgram(settings?.referrals);
  return friendReward === "freeship" ? getCopy(design, "referralFreeShip") : getCopy(design, "referralPercent", { percent: friendReward.replace("percent", "") });
}

/** The page a shared link opens: the shop's front page, on whatever path the shop is served from. */
const shareLink = (code: string) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/?$/, "/")}?ref=${code}`;

/**
 * Tell a friend (Marketing › Tell a friend, off until the owner switches it on): the shopper's own link, on the
 * thank-you page and in their account. The account puts the link on file for a customer who bought before the switch
 * was on, and says how many friends have bought.
 */
export function FriendShare({ design, settings, email, user, region }: { design: any; settings: any; email: string; user?: User | null; region: "checkoutFriend" | "accountFriend" }) {
  const { formatPrice } = useCurrency();
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState({ count: 0, earned: 0 });
  const program = referralProgram(settings?.referrals);
  const shown = program.on && !!email;

  useEffect(() => {
    if (!shown || !user) return;
    let gone = false;
    void (async () => {
      try {
        const response = await functionFetch("createStripeCheckoutSession", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify({ action: "myReferralCode" }),
        });
        const data = response.ok ? await response.json() : null;
        if (!gone && data?.friends) setFriends({ count: Number(data.friends) || 0, earned: Number(data.earnedMinor) || 0 });
      } catch { /* the link still shows; it is put on file at the next visit */ }
    })();
    return () => { gone = true; };
  }, [shown, user]);

  if (!shown) return null;
  const c = (key: string, values?: Record<string, string | number>) => getCopy(design, key, values);
  const link = shareLink(referralCodeFor(email));
  const friend = friendGets(design, settings);
  const reward = formatPrice(program.rewardCents / 100).replace(/[.,]00(?=\D*$)/, "");
  const canSend = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* the link is on screen to copy by hand */ }
  };
  const send = () => { void navigator.share({ text: c("referralMessage", { friend, shop: shopNameFromSettings(settings) }), url: link }).catch(() => { /* closed without sending */ }); };

  return (
    <section {...(region === "accountFriend" ? regionProps("accountFriend") : regionProps("checkoutFriend"))} className="fm-track-card p-6 sm:p-8" style={{ borderColor: "var(--accent)" }}>
      <h2 className="fm-track-display text-3xl sm:text-4xl" style={{ lineHeight: 1.1, textWrap: "balance" }}>{c("referralHeading", { friend, reward })}</h2>
      <p className="mt-3 text-sm leading-6 text-white/70">{c("referralText", { friend, reward })}</p>
      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        <input readOnly value={link} aria-label={c("referralLinkLabel")} onFocus={(e) => e.currentTarget.select()} className="fm-track-input flex-1 min-w-0" translate="no" />
        {canSend && (
          <button type="button" className="fm-track-btn justify-center shrink-0" onClick={send}><Send size={14} aria-hidden="true" /> {c("referralSend")}</button>
        )}
        <button type="button" className={`fm-track-btn justify-center shrink-0${canSend ? " fm-track-btn-ghost" : ""}`} onClick={copy}>
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} <span aria-live="polite">{c(copied ? "referralCopied" : "referralCopyLink")}</span>
        </button>
      </div>
      {friends.count > 0 && <p className="mt-4 text-sm font-semibold">{c("referralFriends", { count: friends.count, reward: formatPrice(friends.earned / 100) })}</p>}
    </section>
  );
}
