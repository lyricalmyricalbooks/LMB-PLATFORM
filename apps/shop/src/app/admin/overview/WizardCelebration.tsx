import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import { suppressTourForVisit } from "./firstStep";
import "./onboardingWizard.css";

/**
 * The one opening moment (one setup path plan): shown on Home whichever button opened the shop. The address to visit and
 * copy, and one line on what comes next: Home's Grow your shop list, so there is one list, not a second set of tiles.
 */
export function WizardCelebration({
  address,
  shopName,
  services = false,
  onDone,
}: {
  address: string;
  shopName?: string | null;
  services?: boolean;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState("");
  const shown = address.replace(/^https?:\/\//, "");
  const title = shopName?.trim() ? `${shopName.trim()} is open!` : "Your shop is open!";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied("Link copied. Share it anywhere people follow you.");
    } catch {
      setCopied(`Copy this address: ${address}`);
    }
  };

  const finishToAdmin = () => {
    suppressTourForVisit();
    onDone();
  };

  return (
    <div className="rp-celebrate" data-wizard-celebration="">
      <section className="rp-celebrate-hero" aria-labelledby="wizard-celebrate-title">
        <p className="rp-wizard-kicker">Live to shoppers</p>
        <h3 id="wizard-celebrate-title" className="rp-sb-title" style={{ margin: 0 }}>
          {title}
        </h3>
        <p style={{ margin: 0 }}>
          {services ? "Clients can find you and book right now." : "Shoppers can visit your shop and buy right now."} You can close it again any time from the Shop open menu at the top.
        </p>
        <span className="rp-celebrate-url rp-mono">{shown}</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
          <PrimaryButton icon={<ExternalLink size={16} aria-hidden />} onClick={() => window.open(address, "_blank", "noopener")}>
            Visit your shop
          </PrimaryButton>
          <SecondaryButton icon={<Copy size={16} aria-hidden />} onClick={() => void copyLink()}>
            Copy link
          </SecondaryButton>
        </div>
        {copied && (
          <p role="status" className="rp-hint" style={{ margin: 0 }}>
            {copied}
          </p>
        )}
      </section>

      <p className="rp-hint" style={{ margin: 0 }}>
        {services
          ? "Next, Home shows Grow your shop: a short list to bring your first clients in."
          : "Next, Home shows Grow your shop: a short list to bring your first shoppers in."}
      </p>

      <div>
        <PrimaryButton onClick={finishToAdmin}>Continue to Home</PrimaryButton>
      </div>
    </div>
  );
}
