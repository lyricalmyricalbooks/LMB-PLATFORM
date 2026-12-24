// Agreeing to Colophon's terms before the shop opens (legal protection plan, part 3). Opened from Ready to sell's
// "Agree to Colophon's terms" row wherever it shows (Home, the final check, the Open to shoppers list): Dashboard turns
// the row's page id (AGREE_TERMS_TAB) into this dialog. Admin-only words, plain.
import { useEffect, useState } from "react";
import { Dialog, ErrorState, LoadingState, PrimaryButton, SecondaryButton, StatusBadge } from "./riso/components";
import { agreeToTerms, readTermsStanding, termsPage, type TermsStanding } from "./termsAgreement";
import type { PlatformPlan } from "./platformPlan";
import { friendlyError } from "./settingsLayout";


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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    setFailed(false); setStanding(undefined);
    readTermsStanding(plan).then((s) => setStanding(s ?? null), () => setFailed(true));
  };
  useEffect(() => { if (open) { setError(""); load(); } }, [open, plan?.hub, plan?.shopId]);

  const agree = async () => {
    if (!standing || busy) return;
    setBusy(true); setError("");
    try {
      const next = await agreeToTerms(plan, standing.current);
      setStanding(next);
      onAgreed?.(next);
      onClose();
    } catch (e) {
      setError(friendlyError(e, "save your agreement"));
      // The words changed while the dialog was open: show the new ones before asking again.
      if (/changed since this page opened/i.test(String((e as any)?.message))) load();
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
          <PrimaryButton busy={busy} onClick={() => void agree()}>Agree</PrimaryButton>
        </>
      : <SecondaryButton onClick={onClose}>Close</SecondaryButton>;

  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm" appearance={appearance}
      footer={footer}>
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
        <div style={{ display: "grid", gap: 12 }}>
          <a className="rp-link" href={link} target="_blank" rel="noreferrer">Read the full terms</a>
          <a className="rp-link" href={`${link}?lang=fr`} hrefLang="fr" lang="fr" target="_blank" rel="noreferrer">Lire en français</a>
          <p className="rp-hint" style={{ margin: 0 }}>Click Agree to accept them.</p>
          {error && <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>{error}</p>}
        </div>
      )}
    </Dialog>
  );
}
