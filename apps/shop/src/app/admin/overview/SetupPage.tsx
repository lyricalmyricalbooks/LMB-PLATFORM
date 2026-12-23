import { useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { SetupTitleSlot, WizardSideSlot } from "./StageFrame";
import { SetupCloseContext, WizardFootSlot } from "./WizardActions";
import "./setupHome.css";

/**
 * One setup page inside the admin (new path to creating a shop, 23 December 2026): "Home" to go back, the heading, the
 * form in a white card, what it looks like beside it, and the page's buttons under both. Every stage draws itself with
 * `StageFrame` and `WizardActions`, which put their parts in here.
 */
export function SetupPage({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const [title, setTitle] = useState<HTMLElement | null>(null);
  const [side, setSide] = useState<HTMLElement | null>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  return (
    <div className="rp-setup-page" data-setup-page="">
      <button type="button" className="rp-setup-back" onClick={onClose}><ArrowLeft size={18} aria-hidden /> Home</button>
      <div ref={setTitle} className="rp-setup-title" />
      <div className="rp-setup-cols">
        <div className="rp-setup-form">
          {title && side && foot && (
            <SetupCloseContext.Provider value={onClose}>
              <SetupTitleSlot.Provider value={title}>
                <WizardSideSlot.Provider value={side}>
                  <WizardFootSlot.Provider value={foot}>{children}</WizardFootSlot.Provider>
                </WizardSideSlot.Provider>
              </SetupTitleSlot.Provider>
            </SetupCloseContext.Provider>
          )}
        </div>
        <aside ref={setSide} className="rp-setup-side" aria-label="Preview" />
      </div>
      <div ref={setFoot} className="rp-setup-foot" />
    </div>
  );
}
