import { useState } from "react";
import { Compass, Copy, ExternalLink, Palette, Plus } from "lucide-react";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { suppressTourForVisit } from "./firstStep";
import "./onboardingWizard.css";

/**
 * In-wizard celebration screen shown right after the owner clicks "Open my shop".
 */
export function WizardCelebration({
  address,
  shopName,
  services = false,
  onDone,
  onOpen,
  onStartTour,
}: {
  address: string;
  shopName?: string | null;
  services?: boolean;
  onDone: () => void;
  onOpen?: (tab: string) => void;
  onStartTour?: () => void;
}) {
  const w = useShopWords();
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
          Shoppers can visit your shop and buy right now. You can close it again anytime in Settings.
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

      <section aria-label="Optional next moves">
        <p className="rp-wizard-kicker" style={{ marginBottom: 10 }}>
          Good next moves
        </p>
        <div className="rp-celebrate-grid">
          <button
            type="button"
            className="rp-celebrate-next"
            onClick={() => {
              finishToAdmin();
              window.location.hash = "designer?yours=1";
            }}
          >
            <Palette size={18} aria-hidden />
            <strong>Customize in Studio</strong>
            <span className="rp-hint">Add your logo, words, and colours.</span>
          </button>

          <button
            type="button"
            className="rp-celebrate-next"
            onClick={() => {
              finishToAdmin();
              onOpen?.(services ? "bookings" : "catalog");
            }}
          >
            <Plus size={18} aria-hidden />
            <strong>{services ? "Add more services" : w("Add more books")}</strong>
            <span className="rp-hint">
              {services ? "Set up extra treatments or times." : w("Fill out your shelves with more items.")}
            </span>
          </button>

          {onStartTour && (
            <button
              type="button"
              className="rp-celebrate-next"
              onClick={() => {
                finishToAdmin();
                onStartTour();
              }}
            >
              <Compass size={18} aria-hidden />
              <strong>Take admin tour</strong>
              <span className="rp-hint">A 1-minute look around your admin.</span>
            </button>
          )}
        </div>
      </section>

      <div>
        <PrimaryButton onClick={finishToAdmin}>Go to my admin</PrimaryButton>
      </div>
    </div>
  );
}
