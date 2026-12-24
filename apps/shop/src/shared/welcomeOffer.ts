// The welcome offer (Newsletter › Welcome offer): someone who joins the newsletter and confirms their email gets a code of
// their own, for a first order. Saved in settings/notifications as `welcome_offer`, beside its words, and off until the
// owner turns it on. What the sign-up box may say is copied to settings/website as `welcomeOffer`, which shoppers can read.
import { cartOffer, offerWords, type CartOffer } from "./cartReminders";

export type WelcomeOfferSettings = { enabled?: boolean; offer?: CartOffer | null; days?: number | null };
export type WelcomeChoice = { enabled: boolean; offer: CartOffer; days: number | null };

export const USUAL_WELCOME: WelcomeChoice = { enabled: false, offer: { type: "percentage", value: 10 }, days: 14 };
/** A code can't be asked to work for longer than this; "Any time" is null. */
export const LONGEST_WELCOME_DAYS = 365;

/** What the shop chose, with anything missing or senseless put back to the usual. */
export function welcomeChoice(saved?: WelcomeOfferSettings | null): WelcomeChoice {
  const days = saved?.days;
  return {
    enabled: saved?.enabled === true,
    offer: cartOffer({ offer: saved?.offer || USUAL_WELCOME.offer }) || USUAL_WELCOME.offer,
    days: days === null ? null : Number.isInteger(days) && days! >= 1 && days! <= LONGEST_WELCOME_DAYS ? days! : USUAL_WELCOME.days,
  };
}

/** What a test email needs to show the choices on screen, saved or not. */
export const welcomeTest = (saved?: WelcomeOfferSettings | null) => { const { offer, days } = welcomeChoice(saved); return { offer, days }; };

/** What the website may say, or null for nothing. (The website also waits for the shop's postal address, which the email has to carry.) */
export function welcomeOnWebsite(saved?: WelcomeOfferSettings | null): CartOffer | null {
  const choice = welcomeChoice(saved);
  return choice.enabled ? choice.offer : null;
}

/** The offer inside a sentence: "10% off", "$5 off", "free shipping". */
export function welcomeWords(offer: CartOffer, sign = "$", french = false): string {
  const words = offerWords(offer, sign, french);
  return offer.type === "freeship" && !french ? words.toLowerCase() : words;
}

/** "Use it by January 7." from a last day like 2027-01-07, or "" for a code with no last day. */
export function lastDayWords(lastDay: string | null, french = false): string {
  if (!lastDay) return "";
  const day = new Date(`${lastDay}T12:00:00Z`).toLocaleDateString(french ? "fr-CA" : "en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  return french ? `Utilisez-le d'ici le ${day}.` : `Use it by ${day}.`;
}

/** With no last day, the line about it goes. */
export const bodyWithoutLastDay = (body: string) => String(body || "").split(/\n{2,}/).filter((part) => !/^\s*\{\{\s*expires\s*\}\}\s*$/.test(part)).join("\n\n");

export const WELCOME_OFFER_WORDS = {
  subject: "Welcome. Here's your {{offer}}",
  body: "Thank you for joining us. This code is yours alone, and it works once.\n\n{{code}}\n\n{{expires}}",
  buttonText: "Start shopping",
  signoff: "The {{shop_name}} team",
};
export const WELCOME_OFFER_WORDS_FR: typeof WELCOME_OFFER_WORDS = {
  subject: "Bienvenue. {{offer}} pour votre première commande",
  body: "Merci de vous joindre à nous. Ce code personnel fonctionne une seule fois.\n\n{{code}}\n\n{{expires}}",
  buttonText: "Commencer mes achats",
  signoff: "L'équipe {{shop_name}}",
};
