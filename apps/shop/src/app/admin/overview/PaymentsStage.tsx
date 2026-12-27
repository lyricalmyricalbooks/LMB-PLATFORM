import { useEffect, useState } from "react";
import { Check, CreditCard, IdCard } from "lucide-react";
import { adminApi } from "../api";
import { feeLine, accountConnected, CONTINUE_WITH_STRIPE, needsLine, paymentsReady, providerName, returnNotice, withoutReturnFlags, type PlatformPaymentsAnswer, type ReturnNotice } from "../platformPayments";
import { friendlyError } from "../studio/friendlyError";
import { HOME_SIGN } from "../moneySign";
import { LoadingState, SecondaryButton } from "../riso/components";
import { paymentsMarker, type PaymentsMarker } from "../paymentsStage";
import { sampleOrder, useOpenerShop } from "./openerShop";
import { StageFrame, StagePaper } from "./StageFrame";
import { StageError } from "./StageParts";
import { payState } from "./startCards";
import { useStartWay } from "./startWay";
import { LATER_LABEL, WizardActions } from "./WizardActions";

const TITLE = "Where should your money go?";
const SUB = "Card payments go to your own account, never through Colophon.";
const PROVIDERS = {
  stripe: { name: "Stripe", note: "Apple Pay and Google Pay included. Takes about 5 minutes." },
  square: { name: "Square", note: "Your shop takes cards through Square." },
} as const;
const cents = (n: number) => Math.round(n * 100) / 100;
/** The usual online card fee, for the picture only; the company's own page says the exact one. */
export const usualCardFee = (total: number) => cents(total * 0.029 + 0.3);

/**
 * Get started: Get paid (plan 17.10; setup pages redesign, 22 December 2026). The press's own Stripe account, connected through the platform
 * (plan 7.9): one button sends the press to that company's own secure page and back. The step ticks itself on through
 * "Continue" once cards and payouts work. "Set up later" is always there; the final check keeps the card blocker until
 * they work. No key or account ID is ever shown.
 */
export function PaymentsStage({ provider, onDone, started = false, onLeave }: {
  provider: "stripe" | "square";
  onDone: (payments: PaymentsMarker) => Promise<void>;
  /** They have been to the card company's page before: an account still waiting for details was left halfway. */
  started?: boolean;
  /** Writes down that they went, before the page changes. */
  onLeave?: () => Promise<void>;
}) {
  const way = useStartWay();
  const name = providerName(provider);
  const shop = useOpenerShop();
  const [answer, setAnswer] = useState<PlatformPaymentsAnswer | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<null | "status" | "connect" | "save">("status");
  const [error, setError] = useState("");
  // Read once: the company sends the press back here after its page. The flag is then taken out of the address.
  const [notice] = useState<ReturnNotice | null>(() => (typeof window === "undefined" ? null : returnNotice(window.location.search)));

  const load = async () => {
    setBusy("status");
    setLoadError(false);
    try {
      setAnswer(await adminApi.platformPayments("status"));
    } catch {
      setAnswer(null);
      setLoadError(true);
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (notice) {
      try { window.history.replaceState(window.history.state, "", withoutReturnFlags(window.location.href)); } catch { /* the notice still shows */ }
    }
    load();
  }, []);

  const finish = async (outcome: "ready" | "skipped") => {
    if (busy) return;
    setBusy("save");
    setError("");
    try {
      await onDone(paymentsMarker(new Date().toISOString(), outcome));
    } catch (e) {
      setError(friendlyError(e, "save your payments"));
      setBusy(null);
    }
  };

  // Each press asks for a fresh page: the company's links work once, for a few minutes, and are never emailed.
  const connect = async () => {
    if (busy) return;
    setBusy("connect");
    setError("");
    try {
      const link = await adminApi.platformPayments("connect");
      if (!link.url) throw new Error(`${name} didn't give a page to open.`);
      // Only the words on Home's card depend on it, so it never holds the owner up.
      if (onLeave) await Promise.race([onLeave().catch(() => {}), new Promise((go) => setTimeout(go, 1500))]);
      window.location.assign(link.url);
    } catch (e) {
      setError(friendlyError(e, `open ${name}`));
      setBusy(null);
    }
  };

  const services = shop?.kind === "services";
  const order = sampleOrder(shop);
  const total = cents(order.price + (services ? 0 : 6.5));
  const cardFee = usualCardFee(total);
  const share = answer?.platformFee && answer.platformFee.percent > 0 ? cents(total * answer.platformFee.percent / 100) : 0;
  const money = (n: number) => `${HOME_SIGN}${n.toFixed(2)}`;
  const kept = money(cents(total - cardFee - share));
  const preview = {
    body: (
      <StagePaper title={`When someone ${services ? "books" : "buys"} ${order.name}`} total={["To your bank", kept]}
        lines={[["They pay", money(total)], ["Card fee, about", money(cardFee)], ...(share ? [["Colophon's fee", money(share)] as [string, string]] : [])]}
        after={<p className="rp-stage-note" style={{ marginTop: 14 }}>{name} sends it to your bank on its own.</p>} />
    ),
    strip: { title: `You keep ${kept}`, note: `From a ${money(total)} order` },
  };

  if (loadError) {
    return (
      <StageFrame title={TITLE} sub={SUB}>
        <p role="alert" className="rp-stage-error">Your {name} account couldn't be checked. Check your connection.</p>
        <div style={{ marginTop: 16 }}><SecondaryButton disabled={!!busy} onClick={load}>Try again</SecondaryButton></div>
        <WizardActions later={{ label: LATER_LABEL, disabled: !!busy, onClick: () => void finish("skipped") }} />
        {error && <div style={{ marginTop: 12 }}><StageError>{error}</StageError></div>}
      </StageFrame>
    );
  }
  if (!answer) return <StageFrame title={TITLE} sub={SUB}><LoadingState label={`Checking your ${name} account…`} /></StageFrame>;

  const ready = paymentsReady(answer);
  const connected = accountConnected(answer);
  const needs = needsLine(answer);
  const pastDue = answer.pastDue === true;
  const connectLabel = provider === "square" ? (connected ? "Reconnect Square" : "Connect Square") : CONTINUE_WITH_STRIPE;
  const state = ready ? (provider === "square" ? "Square is connected and taking cards." : `${name} is connected. Cards and payouts are working.`)
    : connected && !needs ? `${name} hasn't turned on card payments yet. It may still be checking your details.`
    : PROVIDERS[provider].note;

  if (way.on) {
    const at = payState(answer, started || !!notice), checking = at === "check";
    const again = <p className="rp-stage-links"><button type="button" className="rp-link-btn" disabled={!!busy} onClick={load}>Check again</button></p>;
    return (
      <StageFrame title={ready ? "You're ready to be paid" : checking ? `${name} is checking your details` : "Get paid"}
        sub={ready ? "Card payments go straight to your own bank. Nothing else to do here." : `Card payments go to your own ${name} account, never through Colophon.`} preview={preview}>
        <div className="rp-stage-fields" data-pay={at}>
          {notice && !ready && notice.tone !== "success" && <p role="status" className="rp-stage-notice" data-tone={notice.tone}>{notice.text}</p>}
          {at === "half" && <p role={pastDue ? "alert" : undefined} className="rp-stage-notice" data-tone={pastDue ? "danger" : "warning"}><strong>{pastDue ? "Your payments are paused." : "You're halfway."}</strong> {needs || `${name} still needs a few details.`} It opens where you left off.</p>}
          {checking && <p className="rp-stage-notice" data-tone="info"><strong>Nothing for you to do.</strong> {way.mail ? "We'll email you the moment cards work, and your shop can open then." : "Your shop can open as soon as cards work."}</p>}
          {ready || checking
            ? <div className="rp-start-ok" data-done={ready ? "" : undefined}>{ready ? <Check size={22} strokeWidth={2.2} aria-hidden /> : <em className="rp-start-spin" aria-hidden="true" />}
              <span><strong>{ready ? `${name} is connected` : `With ${name}`}</strong><small>{ready ? (provider === "square" ? "Your shop takes cards." : "Cards, Apple Pay and Google Pay work.") : "You can finish everything else while they look."}</small></span></div>
            : <div data-start-part="need"><strong className="rp-label">Have these nearby</strong>
              <ul className="rp-start-need">
                <li><CreditCard size={22} strokeWidth={1.7} aria-hidden /><span><strong>Your bank details</strong><small>Where your sales are sent</small></span></li>
                <li><IdCard size={22} strokeWidth={1.7} aria-hidden /><span><strong>An ID</strong><small>{name} checks who it's paying</small></span></li>
              </ul></div>}
          <p className="rp-stage-note">{ready || checking ? feeLine(answer.platformFee) : <>About 5 minutes, on {name}'s own page. You come straight back. {feeLine(answer.platformFee)}</>}</p>
          {error && <StageError>{error}</StageError>}
          {(checking || at === "half") && again}
        </div>
        <WizardActions
          primary={ready ? { label: busy === "save" ? "Saving…" : "Go to Home", disabled: !!busy, onClick: () => void finish("ready") }
            : checking ? { label: "Go to Home", disabled: !!busy, onClick: () => void finish("skipped") }
            : { label: busy === "connect" ? "Opening…" : at === "half" ? `Carry on with ${name}` : provider === "square" ? connectLabel : CONTINUE_WITH_STRIPE, disabled: !!busy, onClick: () => void connect() }}
          later={ready || checking ? null : undefined} />
      </StageFrame>
    );
  }
  return (
    <StageFrame title={ready ? "You're ready to be paid" : TITLE} sub={ready ? "Card payments go to your own account. Nothing else to do here." : SUB} preview={preview}>
      <div className="rp-stage-fields">
        {notice && !(ready && notice.tone === "success") && <p role="status" className="rp-stage-notice" data-tone={notice.tone}>{notice.text}</p>}
        {!ready && needs && <p role={pastDue ? "alert" : undefined} className="rp-stage-notice" data-tone={pastDue ? "danger" : "warning"}>{needs} Press <strong>{connectLabel}</strong>; it takes a few minutes.</p>}
        <div className="rp-stage-card" data-on="">
          <div className="rp-stage-row">
            <span className="rp-stage-row-words"><strong>{PROVIDERS[provider].name}</strong><small>{state}</small></span>
            <span className="rp-stage-tick" data-ink={ready ? undefined : ""}><Check size={16} strokeWidth={3} aria-hidden /></span>
          </div>
        </div>
        <p className="rp-stage-note">{ready ? feeLine(answer.platformFee) : <>Have your bank details and an ID nearby. You can look around and finish everything else without this. {feeLine(answer.platformFee)}</>}</p>
        {error && <StageError>{error}</StageError>}
        {!ready && (connected || needs) && <p className="rp-stage-links"><button type="button" className="rp-link-btn" disabled={!!busy} onClick={load}>Check again</button></p>}
      </div>
      <WizardActions
        primary={ready
          ? { label: busy === "save" ? "Saving…" : "Done", disabled: !!busy, onClick: () => void finish("ready") }
          : { label: busy === "connect" ? "Opening…" : connectLabel, disabled: !!busy, onClick: () => void connect() }}
        later={ready ? null : { label: LATER_LABEL, disabled: !!busy, onClick: () => void finish("skipped") }}
      />
    </StageFrame>
  );
}
