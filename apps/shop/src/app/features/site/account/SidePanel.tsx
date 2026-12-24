// A panel beside the page someone is on (up from the bottom on phones): signing in, and sorting out an order. It holds
// focus, closes on Escape or a tap outside, and leaves the page behind it exactly where it was.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { m } from "motion/react";
import { useFocusTrap } from "../../../lib/useFocusTrap";
import { StorefrontThemeStyle } from "../StorefrontThemeStyle";
import { TRACKING_CSS } from "../trackingStyle";
import { ACCOUNT_CSS } from "./accountStyle";
import { SIDE_PANEL_CSS } from "./sidePanelStyle";

export function SidePanel({ design, titleId, target, studioName, css = "", onClose, children }: {
  design: any; titleId: string; target: string; studioName: string; css?: string; onClose: () => void; children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [phone] = useState(() => window.matchMedia("(max-width:640px)").matches);
  useFocusTrap(panel, true, onClose);
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, []);
  // On the page itself, not inside the section that opened it: a moving section would carry the panel along.
  return createPortal(
    <>
      <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} aria-hidden="true" className="fm-side-shade" />
      <m.div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} data-fm-store
        data-studio-target={target} data-studio-label={studioName}
        initial={phone ? { y: "100%" } : { x: "100%" }} animate={phone ? { y: 0 } : { x: 0 }} transition={{ type: "tween", duration: 0.26, ease: "easeOut" }}
        className="fm-acct fm-track fm-page fm-side-panel">
        <StorefrontThemeStyle design={design} />
        <style>{TRACKING_CSS}{ACCOUNT_CSS}{SIDE_PANEL_CSS}{css}</style>
        {children}
      </m.div>
    </>, document.body);
}
