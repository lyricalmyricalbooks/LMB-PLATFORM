import { useEffect, useRef, useState } from "react";
import { ExternalLink, FlaskConical } from "lucide-react";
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
 * The platform's own test shops (`plan.sample === true`): a flask in the top bar with their tools. It used to float over
 * the bottom of the page, where it covered the phone menu and side panels' Save buttons (23 December 2026).
 * Never renders on real customer shops or the public shop website.
 */
export function TestShopBar({ plan }: { plan: PlatformPlan | null | undefined }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [open]);
  if (!plan?.sample) return null;

  const badge = STATE_LABEL[plan.state];
  const controlUrl = controlRoomUrl(plan.link);
  return (
    <div className="rp-testshop" ref={wrap}>
      <button type="button" className="rp-testshop-btn" aria-expanded={open} aria-label="Test shop tools" title="Test shop tools" onClick={() => setOpen((v) => !v)} data-test-shop-bar="pill">
        <FlaskConical size={17} aria-hidden /><span>Test shop</span>
      </button>
      {open && (
        <aside className="rp-testshop-panel" aria-label="Test shop tools" data-test-shop-bar="panel">
          <p className="rp-testshop-top"><strong>Test shop</strong><StatusBadge tone={badge.tone}>{badge.word}</StatusBadge></p>
          <div className="rp-testshop-links" onClick={() => setOpen(false)}>
            <a href="#settings/plan">Plan and billing</a>
            <a href="#settings/general/details">Web address</a>
            <a href="#settings/payments">Payments</a>
          </div>
          {controlUrl && <a className="rp-btn rp-btn-primary rp-btn-sm" href={controlUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden />Switch it in the control room</a>}
        </aside>
      )}
    </div>
  );
}
