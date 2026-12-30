// Google's own "Add to Google Wallet" button, unchanged, in the customer's language (Google's brand rules: never drawn
// again, never recoloured, at least 48 high, 8 clear on every side, English where there is none). Not shown on an iPhone,
// whose wallet is Apple's. Pressing it asks the server for this customer's link (functions/walletCards.js), then goes to
// Google, which asks them to add the card.
import { useState } from "react";
import type { CardWords } from "../../../../shared/shopCard";
import { customerAsk } from "../../../lib/customerAsk";
import { inAccountPreview } from "../account/accountPreview";
import type { Copy } from "../account/accountRules";
import de from "./google/de.svg?url";
import enCA from "./google/en-CA.svg?url";
import enUS from "./google/en-US.svg?url";
import es from "./google/es.svg?url";
import esES from "./google/es-ES.svg?url";
import frCA from "./google/fr-CA.svg?url";
import frFR from "./google/fr-FR.svg?url";

const EXACT: Record<string, string> = { "en-ca": enCA, "en-us": enUS, "fr-fr": frFR, "es-es": esES };
/** The button for a page's language: the exact place where Google makes one, else that language's. */
export const googleButton = (lang: string): string => EXACT[lang.toLowerCase()] || ({ de, es, fr: frCA } as Record<string, string>)[lang.slice(0, 2).toLowerCase()] || enCA;
/** iPhones and iPads, which say they are a Mac but have a touch screen. */
export const isApplePhone = (nav: Pick<Navigator, "userAgent" | "maxTouchPoints"> = navigator): boolean => /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

export function GoogleWalletButton({ copy, words, lang }: { copy: Copy; words: CardWords; lang: string }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  if (isApplePhone()) return null;
  const add = async () => {
    if (busy || inAccountPreview()) return;
    setBusy(true);
    setFailed(false);
    const answer = await customerAsk({ action: "accountWallet", words, lang });
    if (typeof answer?.link === "string" && answer.link.startsWith("https://pay.google.com/")) { window.location.assign(answer.link); window.setTimeout(() => setBusy(false), 4000); return; }
    setBusy(false);
    setFailed(true);
  };
  return (
    <div className="fm-card-wallet">
      <button type="button" onClick={() => void add()} aria-busy={busy} aria-label={copy("accountShopCardGoogle")}><img src={googleButton(lang)} alt="" width={283} height={50} /></button>
      <p role="status">{busy ? copy("accountPartLoading") : failed ? copy("accountShopCardGoogleFailed") : ""}</p>
    </div>
  );
}
