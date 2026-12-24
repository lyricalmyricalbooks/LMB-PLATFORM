// Waits for someone to ask to sign in (openSignIn.ts), then shows the panel over the page they are on. A customer who is
// already signed in goes straight to their account. Mounted once in App.tsx.
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { restoredUser } from "../../../../lib/authSession";
import { SIGN_IN_EVENT, type SignInAsk } from "./openSignIn";

const loadPanel = () => import("./SignInPanel");
const SignInPanel = lazy(() => loadPanel().then(m => ({ default: m.SignInPanel })));

export function SignInHost() {
  const [ask, setAsk] = useState<SignInAsk | null>(null);
  const navigate = useNavigate();
  useEffect(() => {
    const onAsk = async (e: Event) => {
      const wanted = (e as CustomEvent<SignInAsk>).detail || {};
      const user = await restoredUser(3000).catch(() => null);
      if (user && wanted.from === "header") { navigate("/account"); return; }
      // Panel or Auth can't be fetched (offline, an old page after an update): the account page has the same box.
      if (await loadPanel().then(() => true, () => false)) setAsk(wanted);
      else if (wanted.from === "header") navigate("/account");
    };
    window.addEventListener(SIGN_IN_EVENT, onAsk);
    return () => window.removeEventListener(SIGN_IN_EVENT, onAsk);
  }, [navigate]);
  if (!ask) return null;
  return <Suspense fallback={null}><SignInPanel email={ask.email} onClose={() => setAsk(null)} /></Suspense>;
}
