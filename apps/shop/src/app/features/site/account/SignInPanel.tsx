// The sign-in panel: slides in beside the page the shopper is on (up from the bottom on phones), so signing in never loses
// their place in the shop or at checkout. The box inside is the account page's own (SignInBox.tsx).
import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { useFocusTrap } from "../../../lib/useFocusTrap";
import { StorefrontThemeStyle } from "../StorefrontThemeStyle";
import { getCopy } from "../storeCopy";
import { TRACKING_CSS } from "../trackingStyle";
import { useSiteData } from "../useSiteData";
import { ACCOUNT_CSS } from "./accountStyle";
import { SIGNED_IN_EVENT } from "./openSignIn";
import { SignInBox } from "./SignInBox";
import { SIGN_IN_CSS } from "./signInStyle";

export function SignInPanel({ email, onClose }: { email?: string; onClose: () => void }) {
  const { settings } = useSiteData();
  const design = settings?.design;
  const panel = useRef<HTMLDivElement>(null);
  const [phone] = useState(() => window.matchMedia("(max-width:640px)").matches);
  useFocusTrap(panel, true, onClose);
  // The page behind stays where it is while the panel is open.
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, []);
  return (
    <>
      <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} aria-hidden="true" className="fm-signin-shade" />
      <m.div ref={panel} role="dialog" aria-modal="true" aria-labelledby="fm-signin-title" tabIndex={-1} data-fm-store
        data-studio-target="copy:Customer account|style:accounts" data-studio-label="Sign-in panel"
        initial={phone ? { y: "100%" } : { x: "100%" }} animate={phone ? { y: 0 } : { x: 0 }} transition={{ type: "tween", duration: 0.26, ease: "easeOut" }}
        className="fm-acct fm-track fm-page fm-signin-panel">
        <StorefrontThemeStyle design={design} />
        <style>{TRACKING_CSS}{ACCOUNT_CSS}{SIGN_IN_CSS}</style>
        <SignInBox design={design} email={email} onSignedIn={() => { window.dispatchEvent(new Event(SIGNED_IN_EVENT)); onClose(); }}
          close={<button type="button" onClick={onClose} className="fm-acct-u">{getCopy(design, "accountSignInClose")}</button>} />
      </m.div>
    </>
  );
}
