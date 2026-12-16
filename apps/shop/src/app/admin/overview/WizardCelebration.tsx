import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import { suppressTourForVisit } from "./firstStep";
import "./onboardingWizard.css";

function publicLink(address: string) {
  try {
    const link = new URL(address);
    if (!["https:", "http:"].includes(link.protocol) || link.username || link.password) return "";
    link.search = "";
    link.hash = "";
    return link.href;
  } catch { return ""; }
}

export function WizardCelebration({ address, shopName, services = false, mixed = false, onOpen, onDone }: {
  address: string;
  shopName?: string;
  services?: boolean;
  mixed?: boolean;
  onOpen?: (tab: string) => void;
  onDone: () => void;
}) {
  const [fr, setFr] = useState(() => typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang || navigator.language));
  const t = (en: string, french: string) => fr ? french : en;
  const [message, setMessage] = useState("");
  const [qr, setQr] = useState<{ url: string; data: string }>();
  const [busy, setBusy] = useState(false);
  const url = publicLink(address);
  const name = shopName?.trim() || t("Your shop", "Votre boutique");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t("Link copied.", "Lien copié."));
    } catch {
      setMessage(t("Select the address above to copy it.", "Sélectionnez l’adresse ci-dessus pour la copier."));
    }
  };
  const makeCode = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { default: qrcode } = await import("qrcode-generator");
      const code = qrcode(0, "M");
      code.addData(url);
      code.make();
      setQr({ url, data: code.createDataURL(12, 48) });
    } catch {
      setMessage(t("Couldn’t create the QR code. Try again or copy the link.", "Impossible de créer le code QR. Réessayez ou copiez le lien."));
    } finally { setBusy(false); }
  };
  const finish = (tab?: string) => {
    suppressTourForVisit();
    onDone();
    if (tab) onOpen?.(tab);
  };
  const actions = { display: "flex", flexWrap: "wrap" as const, gap: 10 };
  return (
    <div className="rp-celebrate" data-wizard-celebration="" lang={fr ? "fr-CA" : "en"}>
      <section className="rp-celebrate-hero" aria-labelledby="wizard-celebrate-title">
        <div style={{ ...actions, justifyContent: "space-between" }}>
          <p className="rp-wizard-kicker">{t("Website published", "Site publié")}</p>
          <button className="rp-link-btn" type="button" onClick={() => { setFr(!fr); setMessage(""); }}>{fr ? "English" : "Français"}</button>
        </div>
        <h3 id="wizard-celebrate-title" className="rp-sb-title" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {fr ? name + " est en ligne !" : name + " is open!"}
        </h3>
        <p style={{ margin: 0 }}>{t("Visit your website before sharing it. You can make it private again from the Shop open menu.", "Visitez votre site avant de le partager. Vous pouvez le rendre privé dans le menu d’ouverture de la boutique.")}</p>
        {url ? <>
          <span className="rp-celebrate-url rp-mono" style={{ overflowWrap: "anywhere", userSelect: "all" }}>{url}</span>
          <div style={actions}>
            <PrimaryButton icon={<ExternalLink size={16} aria-hidden />} onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>
              {t("Visit your shop", "Visiter votre boutique")}
            </PrimaryButton>
            <SecondaryButton icon={<Copy size={16} aria-hidden />} onClick={() => void copy()}>{t("Copy link", "Copier le lien")}</SecondaryButton>
            {qr?.url !== url && <SecondaryButton disabled={busy} onClick={() => void makeCode()}>{t("Create QR code", "Créer un code QR")}</SecondaryButton>}
          </div>
          {qr?.url === url && <div style={{ ...actions, alignItems: "center" }}>
            <img width={144} height={144} src={qr.data} alt={t("QR code for ", "Code QR pour ") + name} />
            <a className="rp-link-btn" href={qr.data} download="shop-qr.gif">{t("Download QR code", "Télécharger le code QR")}</a>
          </div>}
          {message && <p role="status" className="rp-hint">{message}</p>}
        </> : <p role="status">{t("Check your website address in Settings before sharing.", "Vérifiez votre adresse Web dans les paramètres avant de la partager.")}</p>}
      </section>
      <p className="rp-hint" style={{ margin: 0 }}>{t("Home shows your next steps. Publishing leaves your payment and subscription settings unchanged.", "L’accueil présente les prochaines étapes. La publication ne modifie ni vos paiements ni votre abonnement.")}</p>
      <div style={actions}>
        <PrimaryButton onClick={() => finish()}>{t("Continue to Home", "Retour à l’accueil")}</PrimaryButton>
        {onOpen && !services && <SecondaryButton onClick={() => finish("orders")}>{t("View orders", "Voir les commandes")}</SecondaryButton>}
        {onOpen && (services || mixed) && <SecondaryButton onClick={() => finish("bookings")}>{t("Open calendar", "Ouvrir le calendrier")}</SecondaryButton>}
        {onOpen && <SecondaryButton onClick={() => finish("payments")}>{t("Review payments", "Vérifier les paiements")}</SecondaryButton>}
      </div>
    </div>
  );
}
