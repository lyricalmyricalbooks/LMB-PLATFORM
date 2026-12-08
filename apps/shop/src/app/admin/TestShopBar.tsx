import { useState } from "react";
import { ExternalLink, FlaskConical, X } from "lucide-react";
import type { PlatformPlan } from "./platformPlan";
import { StatusBadge } from "./riso/components";

const STATE_LABEL: Record<PlatformPlan["state"], { tone: "info" | "success" | "warning" | "danger"; word: string }> = {
  trial: { tone: "info", word: "Free trial" },
  active: { tone: "success", word: "Open" },
  "payment-problem": { tone: "danger", word: "Payment declined" },
  paused: { tone: "warning", word: "Paused" },
  closed: { tone: "danger", word: "Closed" },
};

function controlRoomUrl(link: string | null): string | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    return `${url.origin}/control/#test-shop`;
  } catch {
    return null;
  }
}

/**
 * While a dialog or side panel is open the helper steps aside: it sits bottom-right, exactly where a side panel keeps its
 * Save button, and a click meant for Save opened the helper instead (8 December 2026, New event on Test Shop).
 */
const STEP_ASIDE = "body:has([role='dialog'][aria-modal='true']) [data-test-shop-bar]{display:none}";

/**
 * Floating helper shown ONLY on the platform's own test shops (`plan.sample === true`).
 * Never renders on real customer shops or the public shop website.
 */
export function TestShopBar({ plan }: { plan: PlatformPlan | null | undefined }) {
  const [open, setOpen] = useState(false);
  if (!plan?.sample) return null;

  const badge = STATE_LABEL[plan.state];
  const controlUrl = controlRoomUrl(plan.link);

  if (!open) {
    return (
      <>
      <style>{STEP_ASIDE}</style>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rp-btn rp-btn-secondary rp-btn-sm"
        style={{ position: "fixed", right: 16, bottom: 16, zIndex: 180, boxShadow: "0 4px 16px rgba(0,0,0,0.16)" }}
        aria-label="Open test shop tools"
        data-test-shop-bar="pill"
      >
        <FlaskConical size={14} aria-hidden />
        Test shop · {badge.word}
      </button>
      </>
    );
  }

  return (
    <>
    <style>{STEP_ASIDE}</style>
    <aside
      aria-label="Test shop tools"
      data-test-shop-bar="panel"
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 180,
        width: "min(320px, calc(100vw - 32px))",
        background: "var(--rp-surface, #fff)",
        color: "var(--rp-ink, #111)",
        border: "1px solid var(--rp-divider, #ddd)",
        borderRadius: 12,
        padding: 14,
        boxShadow: "0 10px 30px rgba(0,0,0,0.18)",
        display: "grid",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <FlaskConical size={15} aria-hidden />
          <strong style={{ fontSize: "0.92rem" }}>Test shop</strong>
          <StatusBadge tone={badge.tone}>{badge.word}</StatusBadge>
        </div>
        <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => setOpen(false)} aria-label="Close test shop tools">
          <X size={14} aria-hidden />
        </button>
      </div>
      <p className="rp-hint" style={{ margin: 0 }}>
        Jump straight to billing, web address, or payout views, or switch this test shop&apos;s mode in Control Room.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <a className="rp-btn rp-btn-secondary rp-btn-sm" href="#settings/plan">Plan</a>
        <a className="rp-btn rp-btn-secondary rp-btn-sm" href="#settings/billing">Billing</a>
        <a className="rp-btn rp-btn-secondary rp-btn-sm" href="#settings/general/details">Web address</a>
        <a className="rp-btn rp-btn-secondary rp-btn-sm" href="#settings/payments">Payments</a>
      </div>
      {controlUrl && (
        <a className="rp-btn rp-btn-primary rp-btn-sm" href={controlUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} aria-hidden />
          Switch mode in Control Room
        </a>
      )}
    </aside>
    </>
  );
}
