// What the newsletter sign-up boxes may promise: the shop's welcome offer (settings/website › welcomeOffer, written by
// Newsletter › Welcome offer in the admin). The boxes sit deep in the page with no settings of their own, so useSiteData
// hands each fresh settings here, like the app blocks (appBlocks.ts). Nothing is promised until the shop has a postal
// address: the email with the code has to carry one, and doesn't go without it (functions/welcomeOfferJobs.js).
import { useSyncExternalStore } from "react";
import { cartOffer, offerWords, type CartOffer } from "../../../shared/cartReminders";
import { currencySign } from "../../../shared/shopCurrency";
import { shopCurrency } from "../../../lib/shopProfile";
import { getCopy } from "./storeCopy";

type Settings = { welcomeOffer?: CartOffer | null; location?: Record<string, unknown> } | null | undefined;

export function welcomeOfferFrom(settings: Settings): CartOffer | null {
  const placed = ["street", "city", "state", "zip", "country"].some((k) => String(settings?.location?.[k] ?? "").trim());
  return placed && settings?.welcomeOffer ? cartOffer({ offer: settings.welcomeOffer }) : null;
}

/** "10% off your first order", in the shop's own words (Text & labels › Newsletter). */
export function welcomeLine(design: any, offer: CartOffer): string {
  if (offer.type === "freeship") return getCopy(design, "newsletterOfferShip");
  const sign = currencySign(shopCurrency()).replace(/^[A-Z]+(?=\W)/, "");
  return getCopy(design, "newsletterOffer", { offer: offerWords(offer, sign, design?.language === "fr") });
}

let current: CartOffer | null = null;
const listeners = new Set<() => void>();
export function shareWelcomeOffer(settings: Settings) {
  const next = welcomeOfferFrom(settings);
  if (next?.type === current?.type && next?.value === current?.value) return;
  current = next;
  listeners.forEach((tell) => tell());
}
const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
export const useWelcomeOffer = (): CartOffer | null => useSyncExternalStore(subscribe, () => current, () => null);
