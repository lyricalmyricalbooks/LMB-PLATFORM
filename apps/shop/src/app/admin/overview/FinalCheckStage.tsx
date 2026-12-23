import { PracticeBooking } from "./PracticeBooking";
import { jumpWhenShown } from "../settingsLayout";
import { useState } from "react";
import { Check } from "lucide-react";
import { LoadingState, PrimaryButton, SecondaryButton } from "../riso/components";
import { providerName } from "../platformPayments";
import { starterTheme } from "../websiteChoice";
import { useOpenerFrench, useOpenerShop } from "./openerShop";
import { ShopWindow, StageFrame, useLookImage } from "./StageFrame";
import { StageError } from "./StageParts";
import { openBlockers } from "../firstWeek";
import type { ReadinessItem } from "../launchReadiness";
import { openerTodoWords, type FinalCheckMarker } from "../finalCheckStage";
import { useShopWords } from "../shopWords";
import { LATER_LABEL, WizardActions } from "./WizardActions";
import type { RunStep } from "../startRun";

/**
 * Get started, the last step (plan 17.13; setup pages redesign, 22 December 2026): what is still missing in plain words,
 * everything that is done with a way to change it, the practice order (recommended, not required), then Open my shop. `onOpenShop` takes the shop out of its private mode and resolves true when it has. "Finish later"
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
  if (itemId === "payments" || itemId === "card-account") return opts.platform ? "payments" : null;
  if (itemId === "shipping") return opts.services ? null : "shipping";
  if (itemId === "contact" || itemId === "policies" || itemId === "details" || itemId === "mailing-address") return "details";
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
  services?: boolean;
  mixed?: boolean;
  platform?: "stripe" | "square" | null;
}) {
  const w = useShopWords();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [fr, toggle, t] = useOpenerFrench();
  const shop = useOpenerShop();
  const image = useLookImage();
  if (readiness === null) return <StageFrame title={t("Open your shop", "Ouvrir votre boutique")}><LoadingState label={t("Checking your shop…", "Vérification de votre boutique…")} /></StageFrame>;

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
    else { onOpen?.(item.tab); if (item.anchor) jumpWhenShown(item.anchor); }
  };

  // The first thing still missing gets the black button, since Open my shop waits until the list is empty.
  const todoRow = (item: ReadinessItem, first = false) => {
    const translated = fr && frenchTasks[item.id];
    const words: { title: string; why: string; go?: string } = translated ? { title: translated[0], why: translated[1] } : openerTodoWords(item, services, w);
    const Go = first ? PrimaryButton : SecondaryButton;
    return (
      <li key={item.id} className="rp-stage-row" data-final-todo={item.id}>
        <span className="rp-stage-row-words"><strong>{words.title}</strong>{words.why && <small>{words.why}</small>}</span>
        <Go onClick={() => fixItem(item)}>{t(words.go || item.action, "Vérifier")}</Go>
      </li>
    );
  };

  // What is done, each with a way back to its page. A row shows only once its own check passes.
  const passed = (...ids: string[]) => ids.some((id) => readiness.some((r) => r.id === id && r.status !== "block")) && !ids.some((id) => readiness.some((r) => r.id === id && r.status === "block"));
  const count = (shop?.books || []).filter((b) => !b.isExample && b.status === "published").length;
  const noun = w(count === 1 ? "book" : "books");
  const look = shop?.look ? starterTheme(shop.look.theme, null)?.name ?? t("Chosen", "Choisi") : "";
  const rows: { step: RunStep; name: string; value: string }[] = [
    ...(look ? [{ step: "look" as const, name: t("Website", "Site web"), value: look }] : []),
    ...(!services && passed("books") && count ? [{ step: "bring" as const, name: t(noun === "book" || noun === "books" ? "Books" : "Products", "Articles"), value: fr ? String(count) : `${count} ${noun}` }] : []),
    ...(passed("services") ? [{ step: (services ? "services" : "bring") as RunStep, name: t("Services", "Services"), value: t("Ready to book", "Prêts à réserver") }] : []),
    ...(passed("policies") ? [{ step: "details" as const, name: services ? t("Contact and policies", "Coordonnées et politiques") : t("Contact and returns", "Coordonnées et retours"), value: String(shop?.settings?.info?.email || "") }] : []),
    ...(!services && passed("shipping") ? [{ step: "shipping" as const, name: t("Delivery", "Livraison"), value: t("Prices set", "Frais fixés") }] : []),
    ...(platform && passed("card-account") ? [{ step: "payments" as const, name: t("Payments", "Paiements"), value: providerName(platform) }] : []),
  ];
  const name = shop?.name || t("Your shop", "Votre boutique");
  const left = blockers.length;
  const title = left ? (left === 1 ? t("One thing left", "Il reste une étape") : t(`${left} things left`, `Il reste ${left} étapes`)) : t(`${name} is ready`, `${name} est prête`);
  const sub = left ? t(`${left === 1 ? "Finish this" : "Finish these"} and ${name} can open. Everything else can wait.`, `Terminez ${left === 1 ? "cette étape" : "ces étapes"} pour ouvrir ${name}.`)
    : t("Take one last look, then open the doors.", "Un dernier coup d’œil, puis ouvrez les portes.");
  const own = (shop?.books || []).filter((b) => !b.isExample && b.status === "published");

  return (
    <StageFrame title={title} sub={sub} preview={{
      tone: "apricot", caption: t("Exactly what visitors will see", "Exactement ce que verront vos visiteurs"),
      body: <ShopWindow {...(own.length ? { books: own } : {})} />,
      strip: { title: t("See your shop", "Voir votre boutique"), note: t("Exactly what visitors will see", "Ce que verront vos visiteurs"), image },
    }}>
      <div className="rp-stage-fields" lang={fr ? "fr-CA" : undefined}>
        {left > 0 && <ul className="rp-stage-card" data-tone="todo" aria-label={t("Still to do before you open", "À faire avant l’ouverture")}>{blockers.map((item, i) => todoRow(item, i === 0))}</ul>}
        {rows.length > 0 && (
          <ul className="rp-stage-card" data-summary="" aria-label={t("Done", "Terminé")}>
            {rows.map((r) => (
              <li key={r.step + r.name} className="rp-stage-row">
                <span className="rp-stage-tick"><Check size={16} strokeWidth={3} aria-hidden /></span>
                <span className="rp-stage-row-words"><strong>{r.name}</strong>{r.value && <small>{r.value}</small>}</span>
                {onJumpStep && <button type="button" className="rp-link-btn" aria-label={`${t("Change", "Modifier")} ${r.name.toLowerCase()}`} onClick={() => onJumpStep(r.step)}>{t("Change", "Modifier")}</button>}
              </li>
            ))}
          </ul>
        )}
        {recommended.length > 0 && <ul className="rp-stage-card" aria-label={t("Worth doing first", "Avant de commencer")}>{recommended.map((item) => todoRow(item))}</ul>}
        {(services || mixed) && <PracticeBooking locale={fr ? "fr-CA" : "en-CA"} t={t} onEdit={() => onOpen?.("bookings")} />}
        <p className="rp-stage-links">
          {address && <span>{t("Opens at", "Adresse :")} {address.replace(/^https?:\/\//, "").replace(/\/$/, "")}. <button type="button" className="rp-link-btn" onClick={() => { onOpen?.("general"); window.location.hash = "#settings/general/details"; jumpWhenShown("gs-domain"); }}>{t("Change", "Modifier")}</button></span>}
          {!services && <span data-practice-tip="">{t("Want to see it work first?", "Envie de l’essayer d’abord ?")}{" "}
            <button type="button" className="rp-link-btn" onClick={() => { onOpen?.("payments"); window.location.hash = "#settings/payments/status"; jumpWhenShown("pay-test"); }}>{t("Try a practice order", "Essayer une commande")}</button></span>}
          <button type="button" className="rp-link-btn" onClick={toggle} lang={fr ? "en" : "fr-CA"}>{fr ? "English" : "Français"}</button>
        </p>
        {error && <StageError>{error}</StageError>}
      </div>
      <WizardActions
        primary={{ label: busy ? t("Opening…", "Ouverture…") : isOpen ? t("Save progress", "Enregistrer la progression") : t("Open my shop", "Ouvrir ma boutique"), disabled: busy || left > 0, onClick: () => void open() }}
        later={{ label: t(LATER_LABEL, "Plus tard"), disabled: busy, onClick: onFinishLater }}
      />
    </StageFrame>
  );
}
