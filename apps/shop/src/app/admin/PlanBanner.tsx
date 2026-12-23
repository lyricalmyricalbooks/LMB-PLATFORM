import { bannerPage, daysLeft, hubReady, planBanner, type PlatformPlan } from "./platformPlan";

// The plan banner over every admin page (code plan 6.6). Kept apart from PlanParts.tsx so the admin shell loads only
// the banner; Settings › Plan, Settings › Billing and the locked desk load with their pages.

const TONE_GLYPH = { info: "i", warning: "!", danger: "!" } as const;

/** A link styled as a button, to the platform's Plan & billing page. */
export function BillingLink({ plan, label, primary }: { plan: PlatformPlan; label: string; primary?: boolean }) {
  if (!plan.link) return null;
  return <a className={`rp-btn ${primary ? "rp-btn-primary" : "rp-btn-secondary"} rp-btn-sm`} href={plan.link} data-plan-link="">{label}</a>;
}

/** The trial, payment-problem, ending, paused or closed banner; nothing for an active plan or a shop with no plan. */
export function PlanBannerBar({ plan, now }: { plan: PlatformPlan | null | undefined; now?: number }) {
  const banner = planBanner(plan ?? null, now);
  if (!plan || !banner) return null;
  const left = plan.state === "trial" ? daysLeft(plan.trialEnd, now) : null;
  return (
    <div role="status" className="rp-planstrip" data-tone={banner.tone} data-plan-banner={plan.state}>
      {left === null ? <span className="rp-planstrip-mark" aria-hidden="true">{TONE_GLYPH[banner.tone]}</span> : <TrialRing left={left} />}
      <p className="rp-planstrip-words"><strong>{banner.title}</strong> <span>{banner.detail}</span></p>
      {hubReady(plan)
        ? <a className="rp-btn rp-btn-primary rp-btn-sm" href={`#settings/${bannerPage(banner)}`} data-plan-link="">{banner.action}</a>
        : <BillingLink plan={plan} label={banner.action} primary />}
    </div>
  );
}

/** The days of the trial still to go, as a ring that empties. */
function TrialRing({ left }: { left: number }) {
  return (
    <span className="rp-planstrip-ring" aria-hidden="true">
      <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" pathLength={14} /><circle cx="18" cy="18" r="15.5" pathLength={14} strokeDasharray={`${Math.max(0, Math.min(14, left))} 14`} transform="rotate(-90 18 18)" /></svg>
      <b>{left}</b>
    </span>
  );
}
