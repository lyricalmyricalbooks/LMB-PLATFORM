import { useState, type ReactNode } from "react";
import { ArrowLeft, WifiOff } from "lucide-react";
import { SetupTitleSlot, WizardSideSlot } from "./StageFrame";
import { useOnline } from "../riso/components";
import { askGuide, START_GUIDES, type StartGuideId } from "../guides/startGuides";
import { SetupCloseContext, WizardFootSlot } from "./WizardActions";
import "./setupHome.css";
import "./startHome.css";

/**
 * One setup page inside the admin (new path to creating a shop, 23 December 2026): "Home" to go back, the heading, the
 * form in a white card, what it looks like beside it, and the page's buttons under both. Every stage draws itself with
 * `StageFrame` and `WizardActions`, which put their parts in here.
 */
export function SetupPage({ onClose, how, kept = false, children }: {
  /** The new way to start: "Show me how" for this page, and a word for when the connection drops. */
  how?: StartGuideId | null; kept?: boolean;
  /** Left out where the page isn't opened from Home (Settings › Move your shop): no way back, and its title stays with it. */
  onClose?: () => void; children: ReactNode;
}) {
  const [title, setTitle] = useState<HTMLElement | null>(null);
  const [side, setSide] = useState<HTMLElement | null>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  const online = useOnline();
  const back = onClose && <button type="button" className="rp-setup-back" onClick={onClose}><ArrowLeft size={18} aria-hidden /> Home</button>;
  return (
    <div className="rp-setup-page" data-setup-page="">
      {how ? <div className="rp-start-pagetop">{back}<button type="button" className="rp-start-how" onClick={() => askGuide(START_GUIDES[how])}>Show me how</button></div> : back}
      {kept && !online && <div className="rp-start-offline" role="alert"><WifiOff size={20} aria-hidden /><span><strong>You're offline.</strong> What you typed is kept here. Save it when you're back.</span></div>}
      <div ref={setTitle} className="rp-setup-title" hidden={!onClose} />
      <div className="rp-setup-cols">
        <div className="rp-setup-form">
          {title && side && foot && (
            <SetupCloseContext.Provider value={onClose ?? null}>
              <SetupTitleSlot.Provider value={onClose ? title : null}>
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
