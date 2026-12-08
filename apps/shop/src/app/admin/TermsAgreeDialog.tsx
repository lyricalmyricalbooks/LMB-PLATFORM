// Agreeing to Colophon's terms before the shop opens (legal protection plan, part 3). Opened from Ready to sell's
// "Agree to Colophon's terms" row wherever it shows (Home, the final check, the Open to shoppers list): Dashboard turns
// the row's page id (AGREE_TERMS_TAB) into this dialog. Admin-only words, plain.
import { useEffect, useState } from "react";
import { Checkbox, Dialog, ErrorState, LoadingState, PrimaryButton, SecondaryButton, StatusBadge } from "./riso/components";
import { agreeToTerms, readTermsStanding, termsPage, type TermsStanding } from "./termsAgreement";
import type { PlatformPlan } from "./platformPlan";
import { friendlyError } from "./settingsLayout";

const POINTS = [
  "Your shop is the seller. You answer for what you sell, your prices, and your sales tax, refunds and shipping.",
  "Colophon provides the software. We aren't part of your sales, and some things can't be sold here.",
  "Our helpers suggest tax rates, labels and words. Check what they fill in before you rely on it.",
];

const dayText = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric" }) : "");

export function TermsAgreeDialog({ open, plan, onClose, onAgreed, appearance }: {
  open: boolean;
  plan: Pick<PlatformPlan, "hub" | "shopId"> | null | undefined;
  onClose: () => void;
  /** After the agreement is recorded: the caller reads Ready to sell again. */
  onAgreed?: (standing: TermsStanding) => void;
  appearance?: "light" | "dark";
}) {
  const [standing, setStanding] = useState<TermsStanding | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    setFailed(false); setStanding(undefined);
    readTermsStanding(plan).then((s) => setStanding(s ?? null), () => setFailed(true));
  };
  useEffect(() => { if (open) { setTicked(false); setError(""); load(); } }, [open, plan?.hub, plan?.shopId]);

  const agree = async () => {
    if (!standing || !ticked || busy) return;
    setBusy(true); setError("");
    try {
      const next = await agreeToTerms(plan, standing.current);
      setStanding(next);
      onAgreed?.(next);
      onClose();
    } catch (e) {
      setError(friendlyError(e, "save your agreement"));
      // The words changed while the dialog was open: show the new ones before asking again.
      if (/changed since this page opened/i.test(String((e as any)?.message))) { setTicked(false); load(); }
    } finally { setBusy(false); }
  };

  const changed = !!standing?.earlier && standing.needsAgreement;
  const done = standing && !standing.needsAgreement;
  const title = done ? "Colophon's terms" : changed ? "Colophon's terms have changed" : "Agree to Colophon's terms";
  const link = termsPage(plan?.hub);

  const footer = done
    ? <PrimaryButton onClick={onClose}>Close</PrimaryButton>
    : standing
      ? <>
          <SecondaryButton disabled={busy} onClick={onClose}>Not now</SecondaryButton>
          <PrimaryButton disabled={!ticked} busy={busy} onClick={() => void agree()}>Agree</PrimaryButton>
        </>
      : <SecondaryButton onClick={onClose}>Close</SecondaryButton>;

  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm" appearance={appearance}
      description={done ? undefined : "Once, before shoppers can buy from you."} footer={footer}>
      {failed ? (
        <ErrorState title="The terms couldn't be checked" description="Check your connection, then try again." onRetry={load} />
      ) : standing === undefined ? (
        <LoadingState label="Checking your agreement…" />
      ) : standing === null ? (
        <p className="rp-hint" style={{ margin: 0 }}>Your shop isn't on a plan yet, so there's nothing to agree to here.</p>
      ) : done ? (
        <div style={{ display: "grid", gap: 12 }}>
          <StatusBadge tone="success">Agreed{standing.agreedAt ? ` on ${dayText(standing.agreedAt)}` : ""}</StatusBadge>
          <p style={{ margin: 0 }}>You can read the terms again any time. We email you at least 30 days before they change.</p>
          <a className="rp-link" href={link} target="_blank" rel="noreferrer">Read the terms</a>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {changed && <p style={{ margin: 0 }}>We've updated the terms since you last agreed. The main points:</p>}
          <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, listStyle: "disc" }}>
            {POINTS.map((point) => <li key={point}>{point}</li>)}
          </ul>
          <a className="rp-link" href={link} target="_blank" rel="noreferrer">Read the full terms</a>
          <Checkbox checked={ticked} disabled={busy} onChange={(e) => setTicked(e.target.checked)}
            label="I agree to Colophon's terms. I'm allowed to sell everything I list, and I look after my own sales tax, refunds and shipping." />
          {error && <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>{error}</p>}
        </div>
      )}
    </Dialog>
  );
}
