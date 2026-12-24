// GENERATED from src/shared/welcomeOffer.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WELCOME_OFFER_WORDS_FR = exports.WELCOME_OFFER_WORDS = exports.bodyWithoutLastDay = exports.welcomeTest = exports.LONGEST_WELCOME_DAYS = exports.USUAL_WELCOME = void 0;
exports.welcomeChoice = welcomeChoice;
exports.welcomeOnWebsite = welcomeOnWebsite;
exports.welcomeWords = welcomeWords;
exports.lastDayWords = lastDayWords;
// The welcome offer (Newsletter › Welcome offer): someone who joins the newsletter and confirms their email gets a code of
// their own, for a first order. Saved in settings/notifications as `welcome_offer`, beside its words, and off until the
// owner turns it on. What the sign-up box may say is copied to settings/website as `welcomeOffer`, which shoppers can read.
const cartReminders_1 = require("./cartReminders");
exports.USUAL_WELCOME = { enabled: false, offer: { type: "percentage", value: 10 }, days: 14 };
/** A code can't be asked to work for longer than this; "Any time" is null. */
exports.LONGEST_WELCOME_DAYS = 365;
/** What the shop chose, with anything missing or senseless put back to the usual. */
function welcomeChoice(saved) {
    const days = saved?.days;
    return {
        enabled: saved?.enabled === true,
        offer: (0, cartReminders_1.cartOffer)({ offer: saved?.offer || exports.USUAL_WELCOME.offer }) || exports.USUAL_WELCOME.offer,
        days: days === null ? null : Number.isInteger(days) && days >= 1 && days <= exports.LONGEST_WELCOME_DAYS ? days : exports.USUAL_WELCOME.days,
    };
}
/** What a test email needs to show the choices on screen, saved or not. */
const welcomeTest = (saved) => { const { offer, days } = welcomeChoice(saved); return { offer, days }; };
exports.welcomeTest = welcomeTest;
/** What the website may say, or null for nothing. (The website also waits for the shop's postal address, which the email has to carry.) */
function welcomeOnWebsite(saved) {
    const choice = welcomeChoice(saved);
    return choice.enabled ? choice.offer : null;
}
/** The offer inside a sentence: "10% off", "$5 off", "free shipping". */
function welcomeWords(offer, sign = "$", french = false) {
    const words = (0, cartReminders_1.offerWords)(offer, sign, french);
    return offer.type === "freeship" && !french ? words.toLowerCase() : words;
}
/** "Use it by January 7." from a last day like 2027-01-07, or "" for a code with no last day. */
function lastDayWords(lastDay, french = false) {
    if (!lastDay)
        return "";
    const day = new Date(`${lastDay}T12:00:00Z`).toLocaleDateString(french ? "fr-CA" : "en-US", { month: "long", day: "numeric", timeZone: "UTC" });
    return french ? `Utilisez-le d'ici le ${day}.` : `Use it by ${day}.`;
}
/** With no last day, the line about it goes. */
const bodyWithoutLastDay = (body) => String(body || "").split(/\n{2,}/).filter((part) => !/^\s*\{\{\s*expires\s*\}\}\s*$/.test(part)).join("\n\n");
exports.bodyWithoutLastDay = bodyWithoutLastDay;
exports.WELCOME_OFFER_WORDS = {
    subject: "Welcome. Here's your {{offer}}",
    body: "Thank you for joining us. This code is yours alone, and it works once.\n\n{{code}}\n\n{{expires}}",
    buttonText: "Start shopping",
    signoff: "The {{shop_name}} team",
};
exports.WELCOME_OFFER_WORDS_FR = {
    subject: "Bienvenue. {{offer}} pour votre première commande",
    body: "Merci de vous joindre à nous. Ce code personnel fonctionne une seule fois.\n\n{{code}}\n\n{{expires}}",
    buttonText: "Commencer mes achats",
    signoff: "L'équipe {{shop_name}}",
};
