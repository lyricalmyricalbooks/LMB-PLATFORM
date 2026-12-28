import { createContext, useContext } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { GhostButton, PrimaryButton } from "../riso/components";
import { useStartWay } from "./startWay";

/**
 * A setup page's one action bar: every page puts its main button and its "Not now" in the same place, under the page. A
 * page renders `<WizardActions>` where it used to draw its own buttons; inside `SetupPage` they move to its footer,
 * anywhere else they stay where they are.
 */
export const WizardFootSlot = createContext<HTMLElement | null>(null);
/** Closes the setup page back to Home. Nothing is recorded: a card not finished simply stays on Home. */
export const SetupCloseContext = createContext<(() => void) | null>(null);

export type WizardAction = { label: string; onClick: () => void; busy?: boolean; disabled?: boolean };

/** The words for leaving a page for another time, the same on every page. */
export const LATER_LABEL = "Not now";
const LATER_WORDS = new Set([LATER_LABEL, "Plus tard"]);

export function WizardActions({ primary, later, kept }: { primary?: WizardAction | null; later?: WizardAction | null;
  /** What was typed is kept on this device (startDrafts.ts): said quietly beside the buttons. */ kept?: boolean }) {
  const way = useStartWay();
  const slot = useContext(WizardFootSlot);
  const close = useContext(SetupCloseContext);
  // On a setup page "Not now" only goes back to Home, whatever the step would have recorded (`null` leaves it out).
  const put = close && later !== null && (!later || LATER_WORDS.has(later.label)) ? { label: way.on && (later?.label ?? LATER_LABEL) === LATER_LABEL ? "Finish later" : later?.label ?? LATER_LABEL, disabled: later?.disabled || later?.busy || primary?.busy, onClick: close } as WizardAction : later;
  if (!primary && !put) return null;
  const bar = (
    <div className="rp-wizard-actions" data-wizard-actions="">
      {kept && <span className="rp-start-kept" role="status"><Check size={16} strokeWidth={2.4} aria-hidden /> Kept</span>}
      {put && (
        <GhostButton disabled={put.disabled || put.busy} onClick={put.onClick} data-wizard-later="">
          {put.busy ? "Saving…" : put.label}
        </GhostButton>
      )}
      {primary && (
        <PrimaryButton busy={primary.busy} disabled={primary.disabled || primary.busy} onClick={primary.onClick} data-wizard-primary="">
          {primary.label}
        </PrimaryButton>
      )}
    </div>
  );
  return slot ? createPortal(bar, slot) : <div style={{ marginTop: 16 }}>{bar}</div>;
}
