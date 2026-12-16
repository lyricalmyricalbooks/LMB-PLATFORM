import { PracticeBooking } from "./PracticeBooking";
import { jumpWhenShown } from "../settingsLayout";
import { useState } from "react";
import { LoadingState, SecondaryButton, SectionCard, StatusBadge } from "../riso/components";
import { openBlockers } from "../firstWeek";
import type { ReadinessItem } from "../launchReadiness";
import { openerTodoWords, type FinalCheckMarker } from "../finalCheckStage";
import { useShopWords } from "../shopWords";
import { LATER_LABEL, WizardActions } from "./WizardActions";
import type { RunStep } from "../startRun";

/**
 * Get started, the last step (plan 17.13): what is still missing, in plain words, the practice order (recommended, not required),
 * then Open my shop. `onOpenShop` takes the shop out of its private mode and resolves true when it has. "Finish later"
 * goes to the setup guide without recording anything, so the step comes back next time.
 */
/** Checks the final check suggests doing first, though they never stop the shop opening. */
const RECOMMENDED_FIRST = new Set(["sign-in"]);

/** Maps a readiness check id to its onboarding wizard step when one exists, or null for Settings/admin pages. */
export function wizardStepForBlocker(
  itemId: string,
  opts: { services?: boolean; platform?: "stripe" | "square" | null } = {},
): RunStep | null {
  if (itemId === "books") return "bring";
  if (itemId === "services") return "services";
  if (itemId === "payments") return opts.platform ? "payments" : null;
  if (itemId === "shipping") return opts.services ? null : "shipping";
  if (itemId === "contact" || itemId === "policies" || itemId === "details") return "details";
  return null;
}

const frenchTasks: Record<string, [string, string]> = {
  payments: ["Activer les paiements par carte", "Pour que votre clientèle puisse payer en ligne"],
  "card-account": ["Terminer la connexion du compte de paiement", "Pour recevoir les versements dans votre compte bancaire"],
  shipping: ["Fixer les frais de livraison", "Les frais sont affichés avant le paiement"],
  policies: ["Ajouter les politiques de la boutique", "Précisez les conditions de retour ou d’annulation"],
  books: ["Ajouter un premier article", "Choisissez un article disponible à la vente"],
  services: ["Vérifier les services", "Ajoutez un service actif avec sa durée et son prix"],
  hours: ["Définir vos heures", "Les rendez-vous seront proposés durant ces heures"],
  "booking-page": ["Activer la réservation en ligne", "Pour que votre clientèle puisse choisir un créneau"],
  contact: ["Ajouter vos coordonnées", "Indiquez comment vous joindre"],
  details: ["Vérifier les renseignements de la boutique", "Complétez votre profil"],
  "mailing-address": ["Ajouter votre adresse postale", "Elle figurera au bas de vos courriels"],
  email: ["Configurer les courriels", "Pour envoyer les reçus à votre clientèle"],
  "colophon-terms": ["Accepter les conditions de Colophon", "Cette étape est requise avant l’ouverture"],
  "sign-in": ["Vérifier la sécurité de votre compte", "Vérifiez la connexion en deux étapes et les codes de secours"],
};

export function FinalCheckStage({
  readiness,
  address,
  onOpen,
  onOpenShop,
  onDone,
  onFinishLater,
  onJumpStep,
  stepNumber,
  services = false,
  mixed = false,
  platform = null,
}: {
  readiness: ReadinessItem[] | null;
  /** The shop's web address (its free one, or a name the press connected), shown so the press knows where it opens. */
  address?: string;
  onOpen?: (tab: string) => void;
  onOpenShop: () => Promise<boolean>;
  onDone: (finalCheck: FinalCheckMarker) => Promise<void>;
  onFinishLater: () => void;
  onJumpStep?: (step: RunStep) => void;
  /** The step's number in this shop's opener, so a fix reads "Go to step 4". */
  stepNumber?: (step: RunStep) => number | null;
  services?: boolean;
  mixed?: boolean;
  platform?: "stripe" | "square" | null;
}) {
  const w = useShopWords();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [fr, setFr] = useState(() => typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang || navigator.language));
  const t = (en: string, french: string) => fr ? french : en;
  const title = t("Open your shop", "Ouvrir votre boutique");
  if (readiness === null) return <SectionCard title={title} collapsible={false}><LoadingState label={t("Checking your shop…", "Vérification de votre boutique…")} /></SectionCard>;

  const blockers = openBlockers(readiness);
  // Not required to open, but worth doing first: today, protecting the owner's own sign-in.
  const recommended = readiness.filter(item => RECOMMENDED_FIRST.has(item.id) && item.status === "warn");

  const open = async () => {
    if (busy) return;
    setBusy(true); setError("");
    // Once the shop is open, a failed save of the step must not say it wasn't, and a retry only saves the step.
    if (!isOpen) {
      try {
        if (!(await onOpenShop())) throw new Error("not opened");
        setIsOpen(true);
      } catch {
        setError(t("Your shop couldn't be opened yet. Check the list above and try again.", "Impossible d’ouvrir votre boutique. Vérifiez la liste et réessayez."));
        setBusy(false);
        return;
      }
    }
    try {
      await onDone({ at: new Date().toISOString(), opened: true });
    } catch {
      setError(t("Your shop is open, but this step couldn't be saved. Check your connection and press the button again.", "Votre boutique est ouverte. Pour enregistrer cette étape, vérifiez votre connexion et réessayez."));
      setBusy(false);
    }
  };

  const fixItem = (item: ReadinessItem) => {
    const target = onJumpStep ? wizardStepForBlocker(item.id, { services, platform }) : null;
    if (target && onJumpStep) onJumpStep(target);
    else onOpen?.(item.tab);
  };

  const todoRow = (item: ReadinessItem) => {
    const translated = fr && frenchTasks[item.id];
    const words = translated ? { title: translated[0], why: translated[1] } : openerTodoWords(item, services, w);
    const target = onJumpStep ? wizardStepForBlocker(item.id, { services, platform }) : null;
    const n = target && stepNumber ? stepNumber(target) : null;
    return (
      <li key={item.id} data-final-todo={item.id}>
        <span><strong>{words.title}</strong>{words.why && <span className="rp-hint">{words.why}</span>}</span>
        <SecondaryButton size="sm" onClick={() => fixItem(item)}>{n ? t(`Go to step ${n}`, `Aller à l’étape ${n}`) : t(item.action, "Vérifier")}</SecondaryButton>
      </li>
    );
  };
  const intro = fr ? (blockers.length ? "Avant d’ouvrir, terminez les étapes ci-dessous." : "Tout est prêt. Votre site deviendra public à l’ouverture.")
    : services ? (blockers.length ? "Complete these steps before clients can book." : "You’re ready to open for bookings.")
    : blockers.length === 0
    ? "Everything you need is in place. Shoppers can buy as soon as you open."
    : `${blockers.length === 1 ? "One thing" : `${blockers.length} things`} before shoppers can buy. Everything else can wait.`;

  return (
    <SectionCard title={blockers.length ? t("Almost there", "Encore quelques étapes") : title} description={intro} collapsible={false}>
      <div style={{ display: "grid", gap: 18 }}>
        <button type="button" className="rp-link-btn" style={{ justifySelf: "end" }} onClick={() => setFr(!fr)} lang={fr ? "en" : "fr-CA"}>{fr ? "English" : "Français"}</button>
        {blockers.length > 0
          ? <ul className="rp-run-todo" aria-label={t("Still to do before you open", "À faire avant l’ouverture")}>{blockers.map(todoRow)}</ul>
          : <StatusBadge tone="success">{t("Ready to open", "Tout est prêt")}</StatusBadge>}

        {recommended.length > 0 && (
          <section aria-label={t("Worth doing first", "Avant de commencer")}>
            <h3 className="rp-card-title" style={{ fontSize: "var(--rp-text-base)", margin: "0 0 8px" }}>{t("Worth doing first", "Avant de commencer")}</h3>
            <ul className="rp-run-todo">{recommended.map(todoRow)}</ul>
          </section>
        )}

        {address && (
          <div className="rp-run-fact">
            <span style={{ minWidth: 0 }}><span className="rp-run-fact-label">{t("Opens at", "Adresse de la boutique")}</span><span className="rp-mono" style={{ overflowWrap: "anywhere" }}>{address.replace(/^https?:\/\//, "")}</span></span>
            <SecondaryButton size="sm" onClick={() => { onOpen?.("general"); window.location.hash = "#settings/general/details"; jumpWhenShown("gs-domain"); }}>{t("Change", "Modifier")}</SecondaryButton>
          </div>
        )}

        {(services || mixed) && <PracticeBooking locale={fr ? "fr-CA" : "en-CA"} t={t} onEdit={() => onOpen?.("bookings")} />}
        {!services && <p className="rp-hint" style={{ margin: 0 }} data-practice-tip="">
          {t("Tip: try a practice order first. No money moves.", "Essayez une commande d’essai sans frais avant d’ouvrir.")}{" "}
          <button type="button" className="rp-link-btn" onClick={() => { onOpen?.("payments"); window.location.hash = "#settings/payments/status"; jumpWhenShown("pay-test"); }}>{t("Try one", "Essayer une commande")}</button>
        </p>}
        <p className="rp-hint" style={{ margin: 0 }}>{t("Opening makes your storefront public. Manage your subscription separately in Billing.", "L’ouverture rend votre vitrine publique. Gérez votre abonnement séparément dans Facturation.")}</p>

        {error && <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>{error}</p>}
      </div>
      <WizardActions
        primary={{ label: busy ? t("Opening…", "Ouverture…") : isOpen ? t("Save progress", "Enregistrer la progression") : t("Open my shop", "Ouvrir ma boutique"), disabled: busy || blockers.length > 0, onClick: () => void open() }}
        later={{ label: t(LATER_LABEL, "Plus tard"), disabled: busy, onClick: onFinishLater }}
      />
    </SectionCard>
  );
}
