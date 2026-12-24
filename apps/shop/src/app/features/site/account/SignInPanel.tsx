// The sign-in panel: signing in never loses someone's place in the shop or at checkout. The box inside is the account
// page's own (SignInBox.tsx).
import { getCopy } from "../storeCopy";
import { useSiteData } from "../useSiteData";
import { SIGNED_IN_EVENT } from "./openSignIn";
import { SidePanel } from "./SidePanel";
import { SignInBox } from "./SignInBox";
import { SIGN_IN_CSS } from "./signInStyle";

export function SignInPanel({ email, onClose }: { email?: string; onClose: () => void }) {
  const { settings } = useSiteData();
  const design = settings?.design;
  return (
    <SidePanel design={design} titleId="fm-signin-title" target="copy:Customer account|style:accounts" studioName="Sign-in panel" css={SIGN_IN_CSS} onClose={onClose}>
      <SignInBox design={design} email={email} onSignedIn={() => { window.dispatchEvent(new Event(SIGNED_IN_EVENT)); onClose(); }}
        close={<button type="button" onClick={onClose} className="fm-acct-u">{getCopy(design, "accountSignInClose")}</button>} />
    </SidePanel>
  );
}
