import { useState } from "react";
import { Award, Copy, Check, Wallet, Gift } from "lucide-react";
import {
  bonusTimes,
  cleanLoyalty,
  pointsToNext,
  rewardsDue,
  type LoyaltySettings,
} from "../../../shared/loyalty";
import { referralCodeFor } from "../../../shared/referrals";
import { getCopy } from "./storeCopy";

export type AccountLoyaltyHubProps = {
  design: any;
  email: string;
  origin?: string;
  pointsBalance?: number;
  creditCents?: number;
  loyaltySettings?: Partial<LoyaltySettings> | null;
  referralsEnabled?: boolean;
  formatPrice?: (amountInShopCurrency: number) => string;
  todayKey?: string;
};

export function AccountLoyaltyHub({
  design,
  email,
  origin = "",
  pointsBalance = 0,
  creditCents = 0,
  loyaltySettings,
  referralsEnabled = true,
  formatPrice = (amt) => `$${amt.toFixed(2)}`,
  todayKey = new Date().toISOString().slice(0, 10),
}: AccountLoyaltyHubProps) {
  const [copied, setCopied] = useState(false);
  const settings = cleanLoyalty(loyaltySettings);
  const showLoyalty = settings.on || pointsBalance > 0;
  const showCredit = creditCents > 0;
  const showReferral = referralsEnabled && Boolean(email);

  if (!showLoyalty && !showCredit && !showReferral) return null;

  const c = (k: string, v?: Record<string, string | number>) => getCopy(design, k, v);
  const pts = Math.max(0, Math.floor(Number(pointsBalance) || 0));
  const remaining = pointsToNext(settings, pts);
  const due = rewardsDue(settings, pts);
  const progressPct = settings.rewardPoints > 0
    ? Math.min(100, Math.round(((settings.rewardPoints - remaining) / settings.rewardPoints) * 100))
    : 0;
  const multiplier = bonusTimes(settings, todayKey);
  const refCode = referralCodeFor(email);
  const shareUrl = origin ? `${origin.replace(/\/+$/, "")}/?ref=${refCode}` : `/?ref=${refCode}`;

  const copyReferral = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
    }
  };

  return (
    <section
      data-testid="account-loyalty-hub"
      className="border border-white/10 rounded-3xl p-6 bg-white/[0.02] space-y-5 my-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Award size={18} aria-hidden="true" />
          <h2 className="text-sm font-bold tracking-widest uppercase">{c("loyaltyHubHeading")}</h2>
        </div>
        {multiplier > 1 && (
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: "var(--accent, #ffffff)", color: "var(--on-accent, #000000)" }}
          >
            {c("loyaltyBonusMultiplier", { times: multiplier })}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {showLoyalty && (
          <div className="border border-white/10 rounded-2xl p-4 space-y-2">
            <p className="text-[10px] tracking-widest uppercase text-white/50">{c("loyaltyPointsLabel")}</p>
            <p className="text-2xl font-bold font-mono">{pts}</p>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${progressPct}%`, backgroundColor: "var(--accent, #ffffff)" }}
              />
            </div>
            <p className="text-xs text-white/60">
              {due.rewards > 0
                ? c("loyaltyRewardsReady", { count: due.rewards })
                : c("loyaltyPointsRemaining", { points: remaining })}
            </p>
          </div>
        )}

        <div className="border border-white/10 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-white/50">
            <Wallet size={14} aria-hidden="true" />
            <p className="text-[10px] tracking-widest uppercase">{c("storeCreditLabel")}</p>
          </div>
          <p className="text-2xl font-bold font-mono" translate="no">
            {formatPrice(Math.max(0, creditCents) / 100)}
          </p>
          <p className="text-xs text-white/60">{c("storeCreditHelp")}</p>
        </div>

        {showReferral && (
          <div className="border border-white/10 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-white/50">
              <Gift size={14} aria-hidden="true" />
              <p className="text-[10px] tracking-widest uppercase">{c("referralHeading")}</p>
            </div>
            <p className="text-sm font-mono font-semibold">{refCode}</p>
            <button
              type="button"
              onClick={copyReferral}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/20 text-[10px] uppercase tracking-wider"
            >
              {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              <span>{copied ? c("referralCopied") : c("referralCopyLink")}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
