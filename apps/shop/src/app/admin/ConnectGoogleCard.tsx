import { useState } from "react";
import toast from "react-hot-toast";
import { GoogleSignInButton } from "../components/brand/BrandLogo";
import { friendlyError } from "./settingsLayout";
import { GOOGLE_BUTTON_WORDS, RECONNECT_WORDS, googleConnectApi, takeGoogleOutcome, useGoogleConnect, type GoogleExtra, type GoogleStatus } from "./googleConnect";
import { useShopWords } from "./shopWords";

// Connect Google (plan 6.17): one sign-in links Analytics, search, Google Shopping and the shop's email. Every part, the
// extras and Disconnect live on Settings › Google (GoogleSettings.tsx). This slim line at the foot of Home shows the
// button until Google is connected; a shop not run by Colophon shows nothing here.

// Google sends the press back with ?google=…; read it once per page load, whichever card shows first.
let outcome: ReturnType<typeof takeGoogleOutcome> | undefined;
const outcomeOnce = () => (outcome === undefined ? (outcome = takeGoogleOutcome()) : outcome);

const OUTCOME_WORDS = {
  connected: { tone: "success", text: "✓ Google is connected. Settings › Google shows how each part went." },
  denied: { tone: "neutral", text: "Nothing was changed. You can connect Google any time." },
  failed: { tone: "danger", text: "✕ Google didn't finish connecting. Press Connect Google to try again." },
  other_account: { tone: "danger", text: "✕ That was a different Google account from your shop's. Nothing was changed. Sign in with the one your shop already uses." },
} as const;

function useConnect() {
  const [busy, setBusy] = useState(false);
  const go = async (extras: GoogleExtra[]) => {
    setBusy(true);
    try {
      const url = await googleConnectApi.connectLink(extras);
      window.location.assign(url);
    } catch (err: any) {
      toast.error(friendlyError(err, "open Google's sign-in"));
      setBusy(false);
    }
  };
  return { busy, go };
}

export function ConnectGoogleCard() {
  const google = useGoogleConnect();
  if (google.mode === "own") return null;
  return <GooglePrompt status={google.status} />;
}

function OutcomeLine() {
  const found = outcomeOnce();
  if (!found) return null;
  const { tone, text } = OUTCOME_WORDS[found];
  const colour = tone === "neutral" ? "--rp-text" : tone === "success" ? "--rp-success" : "--rp-danger";
  return <p role="status" className="rp-hint" style={{ margin: 0, color: `var(${colour})` }}>{text}</p>;
}

function GooglePrompt({ status }: { status: GoogleStatus | null }) {
  const w = useShopWords();
  const connect = useConnect();
  if (!status?.enabled || (status.connected && !status.needsReconnect)) return null;
  const again = !!status.needsReconnect;
  return (
    <section className="rp-home-card rp-home-slim" aria-labelledby="home-google">
      <div>
        <h2 className="rp-home-h2" id="home-google">{again ? RECONNECT_WORDS.title : "Connect Google"}</h2>
        <span className="rp-home-line rp-home-muted">{again ? RECONNECT_WORDS.text : w("See where visitors come from, and show your books on Google search and Shopping.")}</span>
        <OutcomeLine />
      </div>
      <GoogleSignInButton disabled={connect.busy} aria-busy={connect.busy || undefined} onClick={() => connect.go(status.extrasChosen ?? [])}>{GOOGLE_BUTTON_WORDS}</GoogleSignInButton>
    </section>
  );
}

