import { LogOut } from "lucide-react";
import { adminApi } from "./api";
import { BackupsExportCard } from "./BackupsExportCard";
import { CloseShopCard } from "./CloseShopCard";
import { hubReady, planFacts, type PlatformPlan , planDate } from "./platformPlan";
import { BillingLink, PlanBannerBar } from "./PlanBanner";
import { BillingPage, HubNotReady, PlanPage } from "./BillingHub";
import { TestShopBar } from "./TestShopBar";
import { usePlatformPlan } from "./platformPlanApi";
import { EmptyState, ErrorState, LoadingState, PageHeader, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";

// The shop's plan in the admin (code plan 6.6, 6.7; the banner over every page is PlanBanner.tsx): Settings › Plan, Settings › Billing and
// the locked desk a paused or closed plan opens on. Since 22.3 the plan and the bills are managed right here
// (BillingHub.tsx), the way Shopify keeps them in Settings › Plan and Settings › Billing; a plan document from before
// that (no `hub`) still links to the platform's Plan & billing page. Admin-only words.

const STATE_BADGE = {
  trial: { tone: "info", word: "Free trial" },
  active: { tone: "success", word: "Open" },
  "payment-problem": { tone: "danger", word: "Payment declined" },
  paused: { tone: "warning", word: "Paused" },
  closed: { tone: "danger", word: "Closed" },
} as const;

/** The plan's facts and the button to Plan & billing. */
export function PlanCard({ plan, now }: { plan: PlatformPlan; now?: number }) {
  const badge = STATE_BADGE[plan.state];
  return (
    <SectionCard title="Your plan" description="Your plan, card and invoices live on Plan & billing. Changes there show here within a minute."
      actions={<StatusBadge tone={badge.tone}>{badge.word}</StatusBadge>}>
      <div className="rp-stack" style={{ gap: 16 }}>
        <dl style={{ margin: 0, display: "grid", gap: 10 }}>
          {planFacts(plan, now).map((fact) => (
            <div key={fact.label} style={{ display: "grid", gridTemplateColumns: "minmax(110px, 35%) 1fr", gap: 12 }}>
              <dt className="rp-label">{fact.label}</dt>
              <dd style={{ margin: 0, overflowWrap: "anywhere" }}>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-3">
          <BillingLink plan={plan} label={plan.hasCard ? "Open Plan & billing" : "Add a card on Plan & billing"} primary />
        </div>
        {!plan.link && <p className="rp-hint" style={{ margin: 0 }}>Plan & billing opens from your account on the platform's website.</p>}
      </div>
    </SectionCard>
  );
}

/** Settings › Plan. */
export function PlanSettings() {
  const { plan, failed } = usePlatformPlan(true);
  if (plan === undefined) return <LoadingState label="Reading your plan…" />;
  if (!plan && failed) return <ErrorState title="Plan not loaded" description="Your plan couldn't be read just now. Check your connection, then open this page again." />;
  if (!plan) {
    return (
      <SectionCard title="Your plan">
        <EmptyState inline title="No plan details yet" description="They show here once your plan has started. Your shop works as normal meanwhile." />
      </SectionCard>
    );
  }
  return hubReady(plan) ? <PlanPage plan={plan} /> : <PlanCard plan={plan} />;
}

/** Settings › Billing: the next bill, saved cards, billing details and past bills (BillingHub.tsx). */
export function BillingSettings() {
  const { plan, failed } = usePlatformPlan(true);
  if (plan === undefined) return <LoadingState label="Reading your billing…" />;
  if (!plan && failed) return <ErrorState title="Billing not loaded" description="Your billing couldn't be read just now. Check your connection, then open this page again." />;
  if (!plan) {
    return (
      <SectionCard title="Billing">
        <EmptyState inline title="No bills yet" description="Your running costs, bills and cards show here once your plan has started." />
      </SectionCard>
    );
  }
  return hubReady(plan) ? <BillingPage plan={plan} /> : <HubNotReady plan={plan} />;
}

/**
 * Settings › Close shop (#settings/close): download, close, what happens next. Shown whatever the plan's state, even when
 * it can't be read, so the way out is always there (closeShop.test.tsx).
 */
export function CloseShopSettings() {
  const { plan } = usePlatformPlan(true);
  if (plan === undefined) return <LoadingState label="Reading your plan…" />;
  return <CloseShopCard plan={plan} />;
}

/**
 * What a paused or closed plan opens on instead of the admin: the plan with its button to Plan & billing, and the
 * downloads, so the press can take everything with them. The shop opens again by itself once the plan is open.
 */
export function PlanDesk({ plan, email, appearance }: { plan: PlatformPlan; email: string | null; appearance: "light" | "dark" }) {
  const closed = plan.state === "closed";
  return (
    <div className="rp" data-rp-appearance={appearance}>
      <main className="rp-main" style={{ maxWidth: 880, margin: "0 auto", padding: "24px 16px" }} data-plan-desk={plan.state}>
        <PageHeader
          title="Plan & billing"
          description={closed
            ? "Your shop is closed. Shoppers see a closed page, and the rest of the admin opens again when you start a plan."
            : plan.seasonPause
              ? `Your shop is taking the break you asked for: shoppers can't order until ${planDate(plan.seasonPause.resumeAt)}, or until you open it.`
              : "Your shop is taking a short break: shoppers see a short-break page and can't order. Add a card and everything opens again within a minute."}
          actions={<SecondaryButton icon={<LogOut size={16} aria-hidden />} onClick={() => { void adminApi.logout(); }}>Log out</SecondaryButton>}
        />
        <div className="rp-stack" style={{ gap: 16 }}>
          <PlanBannerBar plan={plan} />
          {hubReady(plan) ? <><PlanPage plan={plan} /><BillingPage plan={plan} /></> : <PlanCard plan={plan} />}
          <CloseShopCard plan={plan} />
          <BackupsExportCard />
          {email && <p className="rp-hint" style={{ margin: 0 }}>Signed in as {email}.</p>}
        </div>
        <TestShopBar plan={plan} />
      </main>
    </div>
  );
}
