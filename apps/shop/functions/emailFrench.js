// Customer emails in French (code plan 25.9). A shopper whose browser was in French at checkout (the order's `locale`,
// saved by checkoutPayment.js) gets their order emails in French. The owner edits both versions in Settings ›
// Notifications: the French words are saved beside the English ones, as `<template>.fr` ({ subject, body, buttonText,
// signoff }); an empty French field falls back to the French default here, never to English. The switch (`enabled`)
// is shared, so turning an email off turns off both. Emails with no order behind them (welcome, contact reply,
// abandoned cart) have no order language to go by: they follow the shop's own language (Studio › Text & labels ›
// Shop language), so a shop written in French sends them in French.
"use strict";

const { EMAIL_LANGUAGES } = require("./emailLanguages");
const { LANGUAGE_LOCALES } = require("./shared/shopLanguages");
const { sellsBooks } = require("./shared/shopSells");
const { CART_REMINDER_WORDS_FR } = require("./shared/cartReminders");
const { WELCOME_OFFER_WORDS_FR } = require("./shared/welcomeOffer");
const { BIRTHDAY_WORDS_FR } = require("./shared/birthdayTreat");

/** "fr" when the shop is written in French (settings/website design.language), else "en". Never throws. */
async function shopLanguage(db) {
  const website = await db.collection("settings").doc("website").get().then(d => d.data?.() || {}).catch(() => ({}));
  return website?.design?.language === "fr" ? "fr" : "en";
}

/** The language an order was placed in: "fr", "es", "de", else "en". */
function emailLanguage(order) {
  return /^(fr|es|de)\b/i.exec(String(order?.locale || ""))?.[1].toLowerCase() || "en";
}

const SIGN = "Merci,\nL'équipe {{shop_name}}";
const SIGN_BEST = "Bonne journée,\nL'équipe {{shop_name}}";

/** The French default words of every customer email. Same placeholders as the English ones. */
const DEFAULT_NOTIFICATIONS_FR = Object.freeze({
  order_confirmation: {
    subject: "Commande confirmée : {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nMerci pour votre achat! Nous avons bien reçu votre commande et nous la préparons pour l'envoi. Nous vous écrirons de nouveau dès qu'elle sera expédiée.",
    buttonText: "Voir votre commande",
    signoff: SIGN,
  },
  shipping_confirmation: {
    subject: "Votre commande est en route!",
    body: "Bonjour {{customer_name}},\n\nBonne nouvelle! Votre commande {{order_id}} a été expédiée avec {{tracking_carrier}} et elle est en route.\n\nNuméro de suivi : {{tracking_number}}\n\nUtilisez le bouton ci-dessous pour suivre votre colis sur le site du transporteur.",
    buttonText: "Suivre votre colis",
    signoff: SIGN_BEST,
  },
  order_cancelled: {
    subject: "Commande annulée : {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nVotre commande a été annulée et vous ne serez pas débité. Si vous avez des questions, écrivez-nous.",
    buttonText: "",
    signoff: SIGN_BEST,
  },
  order_pending_payment: {
    subject: "Commande reçue, paiement requis : {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nMerci pour votre commande! Elle vous est réservée, mais elle n'est pas encore payée. Veuillez payer {{total_price}} par {{payment_method}} en suivant les instructions ci-dessous. Nous vous confirmerons par courriel dès que votre paiement sera arrivé, puis nous préparerons votre commande.",
    buttonText: "Voir votre commande",
    signoff: SIGN,
  },
  order_refunded: {
    subject: "Commande remboursée : {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nNous avons remboursé {{total_price}} pour votre commande {{order_id}}. Le montant devrait revenir sur votre moyen de paiement d'origine d'ici 5 à 10 jours ouvrables.",
    buttonText: "",
    signoff: SIGN_BEST,
  },
  gift_card: {
    subject: "Vous avez reçu une carte-cadeau de {{amount}}",
    body: "Bonjour {{recipient_name}},\n\n{{sender_name}} vous a envoyé une carte-cadeau de {{amount}} pour {{shop_name}}.\n\n{{message}}\n\nVotre code de carte-cadeau : {{code}}\n\nEntrez-le dans la case Carte-cadeau au moment de payer. {{expires}}",
    buttonText: "Magasiner",
    signoff: "Au plaisir,\nL'équipe {{shop_name}}",
  },
  payment_link: {
    subject: "Votre commande {{order_id}} chez {{shop_name}} est prête à payer",
    body: "Bonjour {{customer_name}},\n\nVotre commande chez {{shop_name}} est prête. Le total est de {{total_price}}, et vous pouvez payer par carte jusqu'au {{expires_on}}.\n\n{{note}}",
    buttonText: "Payer maintenant",
    signoff: SIGN,
  },
  payment_link_reminder: {
    subject: "Rappel : votre commande {{order_id}} est prête à payer",
    body: "Bonjour {{customer_name}},\n\nUn petit rappel : votre commande chez {{shop_name}} attend son paiement. Le total est de {{total_price}}, et le lien de paiement reste ouvert jusqu'au {{expires_on}}.",
    buttonText: "Payer maintenant",
    signoff: SIGN,
  },
  part_shipped: {
    subject: "Une partie de votre commande {{order_id}} est en route",
    body: "Bonjour {{customer_name}},\n\nUne partie de votre commande {{order_id}} a été expédiée avec {{tracking_carrier}} :\n\n{{items_list}}\n\nNuméro de suivi : {{tracking_number}}\n\nLe reste de votre commande suivra dans un autre colis, et nous vous écrirons lors de son envoi.",
    buttonText: "Suivre ce colis",
    signoff: SIGN_BEST,
  },
  carrier_delivery_update: {
    subject: "Votre commande {{order_id}} est {{status}}",
    body: "Bonjour {{customer_name}},\n\nVotre commande {{order_id}} est {{status}}.\n\nTransporteur : {{tracking_carrier}}\nNuméro de suivi : {{tracking_number}}",
    buttonText: "Suivre votre colis",
    signoff: SIGN_BEST,
  },
  request_received: {
    subject: "Nous avons reçu votre demande pour la commande {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nMerci de nous avoir prévenus. Nous avons bien reçu votre demande pour {{request}} la commande {{order_id}}, et nous vous répondrons bientôt par courriel avec les prochaines étapes.",
    buttonText: "Voir votre commande",
    signoff: SIGN_BEST,
  },
  return_answer: {
    subject: "Au sujet de votre retour, commande {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nNous avons étudié votre demande de retour pour la commande {{order_id}}.\n\n{{answer}}",
    buttonText: "Voir votre commande",
    signoff: SIGN_BEST,
  },
  payment_failed: {
    subject: "Le paiement de votre commande {{order_id}} n'est pas passé",
    body: "Bonjour {{customer_name}},\n\nVotre banque nous a indiqué que le paiement de {{total_price}} pour la commande {{order_id}} n'est pas passé : la commande n'est donc pas encore payée.\n\nSi vous la voulez toujours, répondez à ce courriel et nous vous aiderons à payer autrement.",
    buttonText: "Voir votre commande",
    signoff: SIGN,
  },
  delivery_update: {
    subject: "Suivi de livraison : votre commande est {{status}}",
    body: "Bonjour {{customer_name}},\n\nLe suivi de votre colis a changé : {{status}}.\n\nTransporteur : {{tracking_carrier}}\nSuivi : {{tracking_number}}",
    buttonText: "Suivre le colis",
    signoff: SIGN_BEST,
  },
  order_picked_up: {
    subject: "Merci d'être passé chercher votre commande {{order_id}}",
    body: "Bonjour {{customer_name}},\n\nVous avez récupéré votre commande {{order_id}}. Merci de magasiner chez {{shop_name}}! Gardez ce courriel comme preuve d'achat.",
    buttonText: "Voir votre commande",
    signoff: SIGN,
  },
  customer_welcome: {
    subject: "Bienvenue chez {{shop_name}}!",
    body: "Bonjour {{customer_name}},\n\nMerci d'avoir créé un compte chez {{shop_name}}! Vous pouvez maintenant vous connecter pour voir vos commandes, enregistrer vos adresses de livraison et télécharger vos achats numériques.",
    buttonText: "Aller à votre compte",
    signoff: "Chaleureusement,\nL'équipe {{shop_name}}",
  },
  contact_reply: {
    subject: "Nous avons bien reçu votre message",
    body: "Bonjour {{customer_name}},\n\nMerci d'avoir écrit à {{shop_name}}! Nous avons bien reçu votre message et nous vous répondrons dès que possible.",
    buttonText: "",
    signoff: "Chaleureusement,\nL'équipe {{shop_name}}",
  },
  abandoned_cart: {
    subject: "Vous avez oublié quelque chose?",
    body: "Bonjour {{customer_name}},\n\nVous avez laissé des articles dans votre panier. Nous les avons gardés pour vous : vous pouvez terminer votre achat quand vous voulez!",
    buttonText: "Reprendre mon achat",
    signoff: SIGN,
  },
  ...CART_REMINDER_WORDS_FR,
  welcome_offer: WELCOME_OFFER_WORDS_FR,
  review_request: {
    subject: "Comment trouvez-vous votre livre?",
    body: "Bonjour {{customer_name}},\n\nNous espérons que les livres de votre commande {{order_id}} sont bien arrivés. Si vous avez un moment, nous aimerions savoir ce que vous en pensez : un court avis aide d'autres lecteurs à trouver leur prochain livre. Chaque titre ci-dessous ouvre sa page, où se trouve le formulaire d'avis.",
    buttonText: "Écrire un avis",
    signoff: "Merci de nous lire,\nL'équipe {{shop_name}}",
  },
  still_thinking: {
    subject: "Toujours en tête?",
    body: "Vous avez jeté un œil à {{item_title}}. C'est toujours ici, quand le moment vous conviendra.\n\n{{items_table}}",
    buttonText: "Revoir",
    signoff: "L'équipe {{shop_name}}",
  },
  price_drop: {
    subject: "Votre coup de cœur coûte {{price_off}} de moins",
    body: "Vous aviez gardé {{item_title}}. Prix actuel : {{item_price}}.\n\n{{items_table}}",
    buttonText: "En profiter",
    signoff: "L'équipe {{shop_name}}",
  },
  launch_joined: {
    subject: "Vous êtes sur la liste",
    body: "{{item_title}} : en vente {{launch_date}}. Nous vous écrirons à ce moment-là.\n\n{{items_table}}",
    buttonText: "Revoir",
    signoff: "L'équipe {{shop_name}}",
  },
  launch_early: {
    subject: "Avant tout le monde",
    body: "Bonjour {{customer_name}},\n\n{{item_title}} : à vous dès maintenant. En vente pour tous {{launch_date}}.\n\n{{items_table}}",
    buttonText: "Acheter maintenant",
    signoff: "L'équipe {{shop_name}}",
  },
  launch_out: {
    subject: "En vente maintenant : {{item_title}}",
    body: "Vous nous aviez demandé de vous prévenir : voilà!\n\n{{items_table}}",
    buttonText: "Obtenir le mien",
    signoff: "L'équipe {{shop_name}}",
  },
  first_hello: {
    subject: "Merci pour votre première commande, {{customer_name}}",
    body: "C'est un plaisir de vous compter parmi nous. Voici ce que vous avez choisi, si vous voulez y jeter un autre coup d'œil.\n\n{{items_table}}",
    buttonText: "Revoir",
    signoff: "L'équipe {{shop_name}}",
  },
  birthday_treat: BIRTHDAY_WORDS_FR,
  missed_you: {
    subject: "Ça fait un moment, {{customer_name}}",
    body: "Nous aimerions vous revoir. Voici ce qu'il y a de plus nouveau dans la boutique.\n\n{{items_table}}",
    buttonText: "Voir les nouveautés",
    signoff: "L'équipe {{shop_name}}",
  },
});

/** A shop that doesn't sell books: the French default words that differ from a books shop's (like GOODS_EMAILS). */
const GOODS_FR = Object.freeze({
  review_request: {
    subject: "Comment trouvez-vous votre commande?",
    body: "Bonjour {{customer_name}},\n\nNous espérons que votre commande {{order_id}} est bien arrivée. Si vous avez un moment, nous aimerions savoir ce que vous en pensez : un court avis aide d'autres clients à faire leur choix. Chaque article ci-dessous ouvre sa page, où se trouve le formulaire d'avis.",
    signoff: "Merci,\nL'équipe {{shop_name}}",
  },
});

/** Status and request words that fill {{status}} and {{request}}, in French. */
const VALUES_FR = Object.freeze({
  "out for delivery": "en cours de livraison",
  delivered: "livrée",
  "ready to collect": "prête à être récupérée",
  return: "retourner",
  cancel: "annuler",
});

/** The fixed words the server adds around an order email (headings, totals, delivery lines), in French. */
const PHRASES_FR = Object.freeze({
  Subtotal: "Sous-total",
  Shipping: "Livraison",
  Tax: "Taxes",
  Tip: "Pourboire",
  Total: "Total",
  Discount: "Rabais",
  "Free gift": "Cadeau",
  "Gift card": "Carte-cadeau",
  "Gift cards": "Cartes-cadeaux",
  Pickup: "Cueillette",
  "Local delivery": "Livraison locale",
  "We'll email you when your order is ready to collect.": "Nous vous écrirons quand votre commande sera prête à être récupérée.",
  "We'll email your tracking number as soon as it ships.": "Nous vous enverrons votre numéro de suivi dès l'expédition.",
  "Expected delivery:": "Livraison prévue :",
  "Pickup time:": "Heure de cueillette :",
  "Digital Library Access": "Votre bibliothèque numérique",
  "Your downloads": "Vos téléchargements",
  "Your licence codes": "Vos codes de licence",
  "Here are the licence codes we owed you for your order.": "Voici les codes de licence qui manquaient à votre commande.",
  "We'll send the rest of your codes soon.": "Nous vous enverrons bientôt le reste de vos codes.",
  "Download File": "Télécharger",
  "Available once the book is released": "Disponible à la sortie du livre",
  "Available once it is released": "Disponible à sa sortie",
  "Available from": "Disponible à partir du",
  "Payment Verified": "Paiement vérifié",
  "Payment Instructions": "Instructions de paiement",
  "Pre-order": "Précommande",
  "Keep our card on your phone": "Gardez notre carte sur votre téléphone",
  "Open your card": "Ouvrir votre carte",
  "What you told us": "Ce que vous nous avez dit",
  "Sold by": "Vendu par",
  "Keep this email as your record of the sale.": "Gardez ce courriel comme preuve de la vente.",
  "Returns and cancellations": "Retours et annulations",
  "Terms of sale": "Conditions de vente",
  Privacy: "Confidentialité",
  "Follow us": "Suivez-nous",
  Includes: "Comprend :",
  For: "Pour",
  "This is a partial refund. The rest of your order is unchanged.": "Il s'agit d'un remboursement partiel. Le reste de votre commande ne change pas.",
  "You asked for your digital items to be available straight away and agreed that this ends your 14-day right to cancel them. Your right to cancel any printed or physical items is not affected.":
    "Vous avez demandé que vos articles numériques soient disponibles tout de suite et accepté que cela mette fin à votre droit de les annuler dans les 14 jours. Votre droit d'annuler les articles imprimés ou physiques n'est pas touché.",
});

/** A function that turns the server's fixed English words into the email's language: `say("Subtotal")`, `say.language`. */
function sayer(language) {
  const phrases = language === "fr" ? PHRASES_FR : EMAIL_LANGUAGES[language]?.phrases;
  return Object.assign((text) => phrases?.[text] ?? text, { language });
}

/** One line of an email the server writes itself, in the order's language: `inWords(language, { en, fr, es, de })`. */
const inWords = (language, lines) => lines[language] ?? lines.en;

/** What dates in an email follow. */
const emailLocale = (language) => (language === "en" ? "en-CA" : LANGUAGE_LOCALES[language] || "en-CA");

/**
 * The words to send for `templateId` in `language`. Spanish and German are ready-made; in French, the owner's own (`settings[templateId].fr`), each empty
 * field filled from the French default. Null when this email has none in that language (send the English).
 */
function translatedTemplate(templateId, settings, language) {
  if (language !== "fr") return EMAIL_LANGUAGES[language]?.templates[templateId] || null;
  const books = DEFAULT_NOTIFICATIONS_FR[templateId];
  if (!books) return null;
  // A shop that doesn't sell books gets its own default words, and a saved field still holding the books default
  // (the editor saves every field) reads as that too.
  const goods = sellsBooks(settings?.sells ?? null) ? null : GOODS_FR[templateId];
  const fallback = goods ? { ...books, ...goods } : books;
  const saved = settings?.[templateId]?.fr || {};
  const pick = (field) => (typeof saved[field] === "string" && (saved[field].trim() || field === "buttonText") && !(goods?.[field] && saved[field] === books[field]) ? saved[field] : fallback[field]);
  return { subject: pick("subject"), body: pick("body"), buttonText: pick("buttonText"), signoff: pick("signoff") };
}

/** The English stand-ins for a missing name, in French ("Bonjour there," reads "Bonjour à vous,"). */
const NAME_FALLBACKS_FR = Object.freeze({ customer_name: ["there", "à vous"], recipient_name: ["there", "à vous"], sender_name: ["Someone", "Quelqu'un"] });

/** The currency marks emailMoney.js writes, as a French Canadian reads them after the amount. */
const CURRENCY_FR = Object.freeze({ "CA$": "$", "US$": "$ US", "€": "€", "$": "$" });

/**
 * An amount as the shop's emails write it ("CA$1,234.50", "US$12.00", "-€5.00", "GBP 9.00") the French way
 * ("1 234,50 $", "12,00 $ US", "-5,00 €", "9,00 GBP"). Anything else comes through as it was.
 */
function frenchMoney(text) {
  const m = String(text ?? "").trim().match(/^(-?)([A-Z]{3} |[^\d\s,.-]+)(-?)(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d+))?$/);
  if (!m) return text;
  const mark = m[2].trim();
  const whole = m[4].replace(/,/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  return `${m[1] || m[3]}${whole}${m[5] ? `,${m[5]}` : ""}\u00a0${CURRENCY_FR[mark] ?? mark}`;
}

/** "CA$1,234.50" as Spanish and German write it: "1.234,50 CA$". */
function euroMoney(text, language) {
  const french = frenchMoney(text);
  if (french === text) return text;
  const mark = String(text).trim().match(/^-?([A-Z]{3} |[^\d\s,.-]+)/)?.[1]?.trim() || "";
  const number = String(french).split("\u00a0")[0].replace(/\u202f/g, language === "es" ? "\u202f" : ".");
  return `${number}\u00a0${mark}`;
}

/** The values that hold an amount (emailMoney.js), shown the French way in a French email. */
const MONEY_KEYS = Object.freeze(["total_price", "amount"]);

/** The same for Spanish and German: an amount reads as there ("12,50 €", "12,00 CA$"). */
function valuesIn(vars, words, language) {
  const out = { ...vars };
  for (const key of ["status", "request"]) out[key] = words.values[out[key]] ?? out[key];
  for (const [key, [english, own]] of Object.entries(words.names)) if (out[key] === english) out[key] = own;
  for (const key of MONEY_KEYS) if (typeof out[key] === "string") out[key] = euroMoney(out[key], language);
  return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== undefined));
}

/** {{status}}, {{request}} and the stand-ins for a missing name in French for a French email; every other value as it was. */
function translatedValues(vars, language) {
  if (language !== "fr") return valuesIn(vars, EMAIL_LANGUAGES[language], language);
  const out = { ...vars };
  for (const key of ["status", "request"]) if (typeof out[key] === "string" && VALUES_FR[out[key]]) out[key] = VALUES_FR[out[key]];
  for (const [key, [english, french]] of Object.entries(NAME_FALLBACKS_FR)) if (out[key] === english) out[key] = french;
  for (const key of MONEY_KEYS) if (typeof out[key] === "string") out[key] = frenchMoney(out[key]);
  return out;
}

module.exports = { DEFAULT_NOTIFICATIONS_FR, GOODS_FR, frenchMoney, PHRASES_FR, VALUES_FR, emailLanguage, emailLocale, inWords, shopLanguage, translatedTemplate, translatedValues, sayer };
