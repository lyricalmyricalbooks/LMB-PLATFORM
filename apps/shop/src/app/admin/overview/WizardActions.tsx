import { createContext, useContext } from "react";
import { createPortal } from "react-dom";
import { GhostButton, PrimaryButton } from "../riso/components";

/**
 * The opener's one action bar (calmer opener, 8 December 2026): every step puts its main button and its "Do this later"
 * in the same place, the sheet's footer, beside Back. A step renders `<WizardActions>` where it used to draw its own
 * buttons; inside the opener they move to the footer, anywhere else they stay where they are.
 */
export const WizardFootSlot = createContext<HTMLElement | null>(null);

export type WizardAction = { label: string; onClick: () => void; busy?: boolean; disabled?: boolean };

/** The words for putting a step off, the same on every step. */
export const LATER_LABEL = "Do this later";

export function WizardActions({ primary, later }: { primary?: WizardAction | null; later?: WizardAction | null }) {
  const slot = useContext(WizardFootSlot);
  if (!primary && !later) return null;
  const bar = (
    <div className="rp-wizard-actions" data-wizard-actions="">
      {later && (
        <GhostButton disabled={later.disabled || later.busy} onClick={later.onClick} data-wizard-later="">
          {later.busy ? "Saving…" : later.label}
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
