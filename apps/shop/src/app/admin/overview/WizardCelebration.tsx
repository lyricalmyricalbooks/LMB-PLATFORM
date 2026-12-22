import { useId, useState } from "react";
import { shopProfile } from "../../../lib/shopProfile";
import { suppressTourForVisit } from "./firstStep";
import { useOpenerFrench, useOpenerShop } from "./openerShop";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { WizardActions } from "./WizardActions";

/** The shop's own address with nothing after it, or nothing when it isn't a web address. */
function publicLink(address: string) {
  try {
    const link = new URL(address);
    if (!["https:", "http:"].includes(link.protocol) || link.username || link.password) return "";
    link.search = "";
    link.hash = "";
    return link.href;
  } catch { return ""; }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One sheet for the window: the shop's name, a code to scan and the address. */
export async function posterHtml(url: string, name: string, scan: string): Promise<string> {
  const { default: qrcode } = await import("qrcode-generator");
  const code = qrcode(0, "M");
  code.addData(url);
  code.make();
  return `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><style>@page{margin:18mm}body{margin:0;min-height:96vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:Archivo,Helvetica,Arial,sans-serif}h1{font-size:64pt;line-height:1;letter-spacing:-.04em;margin:0 0 16mm;overflow-wrap:anywhere}img{width:95mm;height:95mm;image-rendering:pixelated}p{font-size:22pt;margin:12mm 0 0;overflow-wrap:anywhere}</style><h1>${esc(name)}</h1><img alt="" src="${code.createDataURL(12, 0)}"><p>${esc(scan)}<br><b>${esc(url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</b></p>`;
}

/** Prints a page of its own without leaving the shop. */
function printPage(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.addEventListener("afterprint", () => frame.remove());
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  };
  document.body.append(frame);
}

/** The moment the shop opens (setup pages redesign, 22 December 2026): its link to send, beside the shop itself. */
export function WizardCelebration({ address, shopName, services = false, mixed = false, onOpen, onDone }: {
  address: string;
  shopName?: string;
  services?: boolean;
  mixed?: boolean;
  onOpen?: (tab: string) => void;
  onDone: () => void;
}) {
  const [fr, toggle, t] = useOpenerFrench();
  const shop = useOpenerShop();
  const image = useLookImage();
  const linkId = useId();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const url = publicLink(address);
  const name = shopName?.trim() || shopProfile.name || t("Your shop", "Votre boutique");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t("Link copied.", "Lien copié."));
    } catch {
      setMessage(t("Select the address above to copy it.", "Sélectionnez l’adresse ci-dessus pour la copier."));
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try { await navigator.share({ title: name, url }); }
    catch (e) { if ((e as Error)?.name !== "AbortError") await copy(); }
  };
  const poster = async () => {
    setBusy(true);
    setMessage("");
    try { printPage(await posterHtml(url, name, t("Scan to visit", "Scannez pour visiter"))); }
    catch { setMessage(t("The poster couldn't be made. Try again.", "L’affiche n’a pas pu être créée. Réessayez.")); }
    finally { setBusy(false); }
  };
  const finish = (tab?: string) => {
    suppressTourForVisit();
    onDone();
    if (tab) onOpen?.(tab);
  };
  const own = (shop?.books || []).filter((b) => !b.isExample && b.status === "published");
  return (
    <div data-wizard-celebration="" lang={fr ? "fr-CA" : undefined}>
      <StageFrame title={services ? t("You are open", "Vous êtes ouvert") : t("Your shop is open", "Votre boutique est ouverte")}
        sub={url ? t(`${name} is live. Here is the link to send to your first ${services ? "client" : "customer"}.`, `${name} est en ligne. Voici le lien à envoyer à votre première personne cliente.`)
          : t(`${name} is live. Check its web address in Settings before you share it.`, `${name} est en ligne. Vérifiez son adresse dans les paramètres avant de la partager.`)}
        preview={{ tone: "mint", body: <ShopWindow {...(own.length ? { books: own } : {})} />, strip: { title: name, note: t("Open to everyone", "Ouverte à tout le monde"), image } }}>
        <div className="rp-stage-fields">
          {url && <>
            <div className="rp-stage-inset" data-button="">
              <label htmlFor={linkId} className="rp-sr-only">{t("Your shop's link", "Lien de votre boutique")}</label>
              <input id={linkId} className="rp-input" readOnly value={url.replace(/^https?:\/\//, "").replace(/\/$/, "")} onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="rp-btn rp-btn-secondary" onClick={() => void copy()}>{t("Copy link", "Copier le lien")}</button>
            </div>
            <div className="rp-stage-pills">
              <a className="rp-stage-pill" href={url} target="_blank" rel="noopener noreferrer">{t("Visit your shop", "Visiter votre boutique")}</a>
              <button type="button" className="rp-stage-pill" onClick={() => void share()}>{t("Share it", "Partager")}</button>
              <button type="button" className="rp-stage-pill" disabled={busy} onClick={() => void poster()}>{t("Print a poster", "Imprimer une affiche")}</button>
            </div>
            {message && <p role="status" className="rp-stage-note">{message}</p>}
          </>}
          {!services && <p className="rp-stage-note">{t("Next, try a practice order so you know what happens when the first real one arrives.", "Ensuite, essayez une commande pour savoir ce qui se passe à l’arrivée de la première vraie.")}
            {onOpen && <>{" "}<button type="button" className="rp-link-btn" onClick={() => finish("payments")}>{t("Try one", "Essayer")}</button></>}</p>}
          <p className="rp-stage-links">
            {onOpen && (services || mixed) && <button type="button" className="rp-link-btn" onClick={() => finish("bookings")}>{t("Open calendar", "Ouvrir le calendrier")}</button>}
            <button type="button" className="rp-link-btn" lang={fr ? "en" : "fr-CA"} onClick={() => { toggle(); setMessage(""); }}>{fr ? "English" : "Français"}</button>
          </p>
        </div>
      </StageFrame>
      <WizardActions primary={{ label: t("Go to my Home", "Aller à l’accueil"), onClick: () => finish() }} />
    </div>
  );
}
