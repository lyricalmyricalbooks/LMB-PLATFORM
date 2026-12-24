import { useCallback, useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { SectionCard } from "./riso/components";
import { hubReady, type PlatformPlan } from "./platformPlan";
import { BillingCallError, billingCall, type StatusAnswer } from "./platformBilling";

// What every billing screen in the admin shares (code plan 22.3): the plan's status, one change at a time, and the words
// for a problem. The page itself is planBilling/PlanBillingPage.tsx; Settings › Close shop and Refer a shop use these too.
// Every call goes to the platform (platformBilling.ts), which checks this is the shop's owner.

type Hub = { plan: PlatformPlan & { hub: string; shopId: string } };

/** The platform's answer to "where does this shop's plan stand?", read again after every change. */
export function useBillingStatus(plan: Hub["plan"]) {
  const [answer, setAnswer] = useState<StatusAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setAnswer(await billingCall<StatusAnswer>(plan, "status"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Billing couldn't be read.");
    }
  }, [plan.hub, plan.shopId]);
  // The plan document changes after every billing change (a card added on Stripe's page, an event): read again then.
  useEffect(() => { void load(); }, [load, plan.state, plan.hasCard, plan.cancelAtPeriodEnd, plan.paymentWay, plan.nextPaymentAt]);
  return { answer, error, load };
}

/** A problem from a call: plain words, and on a paid plan's change the button that finishes it on the account page. */
export function Problem({ error }: { error: BillingCallError | Error | null }) {
  if (!error) return null;
  const twoStep = error instanceof BillingCallError && error.twoStep && error.accountPage;
  return (
    <div role="alert" className="rp-alert" data-tone={twoStep ? "warning" : "danger"}>
      <span className="rp-alert-glyph" aria-hidden="true">!</span>
      <div className="rp-alert-text"><span className="rp-alert-detail">{error.message}</span></div>
      {twoStep && (
        <div className="rp-alert-actions">
          <a className="rp-btn rp-btn-primary rp-btn-sm" href="#settings/security">Set up two-step sign-in</a>
          <a className="rp-btn rp-btn-secondary rp-btn-sm" href={error.accountPage!}><ExternalLink size={14} aria-hidden /> Or use your account page</a>
        </div>
      )}
    </div>
  );
}

/** Runs one change: busy while it runs, the problem kept to show, and the status read again after. */
export function useChange(after: () => Promise<void> | void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const run = useCallback(async <T,>(name: string, work: () => Promise<T>): Promise<T | undefined> => {
    setBusy(name);
    setError(null);
    try {
      const result = await work();
      await after();
      return result;
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      return undefined;
    } finally {
      setBusy(null);
    }
  }, [after]);
  return { busy, error, run, clear: () => setError(null) };
}

/** A Settings page for a plan document that predates the hub: the old link to the account page. */
export function HubNotReady({ plan }: { plan: PlatformPlan }) {
  return (
    <SectionCard title="Plan and billing">
      <div className="rp-stack" style={{ gap: 12 }}>
        <p style={{ margin: 0 }}>Your plan, cards and bills are on your account page for now. They'll show here after your plan's next update.</p>
        {plan.link && <div><a className="rp-btn rp-btn-primary rp-btn-sm" href={plan.link}>Open your account page</a></div>}
      </div>
    </SectionCard>
  );
}

export const canUseHub = hubReady;
