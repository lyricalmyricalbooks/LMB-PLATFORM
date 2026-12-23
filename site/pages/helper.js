// The Helper: its section on the front page and its own page. Both stay off until switches.js says it is open.
import { iconList, layout, picture } from "./layout.js";

const FACE = '<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M32 9c15 0 26 9.5 26 23S47 55 32 55c-3.5 0-6.8-.5-9.8-1.5L9 59l3.8-11.5C8.5 43.4 6 38 6 32 6 18.5 17 9 32 9Z"/><g fill="#fff"><ellipse cx="23.5" cy="31" rx="3.6" ry="4.8"/><ellipse cx="40.5" cy="31" rx="3.6" ry="4.8"/><path d="M52 1c1.2 6 3 7.8 9 9-6 1.2-7.8 3-9 9-1.2-6-3-7.8-9-9 6-1.2 7.8-3 9-9Z"/></g><path class="smile" d="M26.5 40.5c3 3.6 8 3.6 11 0"/><g class="cheeks"><ellipse cx="16.5" cy="39" rx="3.6" ry="2.4"/><ellipse cx="47.5" cy="39" rx="3.6" ry="2.4"/></g></svg>';

/** What you can press: its id (and picture), the words on it, and what the picture shows. */
const ASKS = {
  newsletter: ["Write a newsletter", "Écrire une infolettre", "The Helper shows the subject and words of a newsletter and how many people get it, above a Send button", "L’Assistant montre l’objet, le texte et le nombre de destinataires d’une infolettre, au-dessus d’un bouton Envoyer"],
  size: ["Add a size", "Ajouter une taille", "The Helper adds the size Large at $34 with 12 in stock, above a Yes, do it button", "L’Assistant ajoute la taille Large à 34 $, 12 en stock, au-dessus d’un bouton pour accepter"],
  refund: ["Give a refund", "Faire un remboursement", "The Helper shows the order, the amount to give back and the reason, above a Refund button", "L’Assistant montre la commande, le montant à rembourser et la raison, au-dessus d’un bouton Rembourser"],
  sale: ["Start a sale", "Lancer un solde", "The Helper lists both candles with their new sale prices and an end date, above a Yes, do it button", "L’Assistant montre les deux bougies, leurs prix réduits et la date de fin, au-dessus d’un bouton pour accepter"],
  month: ["How was November?", "Et novembre?", "The Helper answers that November came to $1,284 from 31 orders", "L’Assistant répond que novembre a rapporté 1 284 $ avec 31 commandes"],
};

export function helperSection(tools, { asks, more = false, heading = "h2" }) {
  const { t, to } = tools;
  return `<section class="t lil duo" data-asks><div>${FACE}<${heading}>${t("Ask the Helper", "Demandez à l’Assistant")}</${heading}><p>${t("Say what you want done. It shows you the change first, and does it when you say yes.", "Dites ce que vous voulez faire. Il vous montre d’abord le changement et le fait quand vous acceptez.")}</p>
<div class="chips" role="group" aria-label="${t("Examples", "Exemples")}">${asks.map((id, i) => `<button type="button" aria-pressed="${i === 0}" data-ask="${id}">${t(ASKS[id][0], ASKS[id][1])}</button>`).join("")}</div>${more ? `<a class="lk" href="${to("helper")}">${t("More about the Helper", "En savoir plus sur l’Assistant")}</a>` : ""}</div>
<div class="chat">${asks.map((id, i) => picture(`helper-${id}`, t(ASKS[id][2], ASKS[id][3]), 1275, 1650).replace("<img ", `<img data-answer="${id}"${i ? " hidden" : ""} `)).join("")}</div></section>`;
}

export function helperPage(tools) {
  const { t } = tools;
  const can = [
    ["package", "apr", t("Orders", "Commandes"), t("Find one, hold it, mark it sent or give money back.", "En trouver une, la mettre en attente, la marquer expédiée ou la rembourser.")],
    ["tag", "lil", t("Products", "Produits"), t("Add one from photos, change a price, start a sale.", "En ajouter à partir de photos, changer un prix, lancer un solde.")],
    ["users", "mint", t("Customers", "Clients"), t("Answer messages and returns, approve reviews.", "Répondre aux messages et aux retours, approuver les avis.")],
    ["megaphone", "sky", "Marketing", t("Write a newsletter, make a discount code.", "Écrire une infolettre, créer un code de rabais.")],
    ["calendar-days", "mint", t("Bookings", "Réservations"), t("See what is booked this week, or close a day.", "Voir les réservations de la semaine ou fermer une journée.")],
    ["chart-column", "apr", "Questions", t("How a month went and what sold best.", "Comment s’est passé un mois et ce qui s’est le mieux vendu.")],
  ];
  const body = `<div class="stack first">${helperSection(tools, { asks: Object.keys(ASKS), heading: "h1" })}
<section class="t"><h2>${t("What you can ask for", "Ce que vous pouvez demander")}</h2>${iconList(can, "can")}</section>
<div class="two"><section class="t ink"><h2>${t("What it leaves to you", "Ce qu’il vous laisse faire")}</h2><p>${t("Passwords, bank and card details, who owns the shop, and closing it. It never sees your customers’ names or addresses.", "Les mots de passe, les renseignements bancaires, la propriété de la boutique et sa fermeture. Il ne voit jamais le nom ni l’adresse de vos clients.")}</p></section>
<section class="t apr"><h2>${t("What it costs", "Ce qu’il coûte")}</h2><p>${helperCost(tools)}</p></section></div></div>`;
  return layout(tools, {
    page: "helper", title: t("The Helper · Colophon", "L’Assistant · Colophon"),
    description: t("Tell the Helper what you want done in your shop. It shows you the change first and does it when you say yes.", "Dites à l’Assistant ce que vous voulez faire dans votre boutique. Il vous montre le changement et le fait quand vous acceptez."),
    body,
  });
}

export const helperCost = ({ t, money }) => t(`It is off until you switch it on. You pay what it uses, at cost, and it stops at ${money(500)} a month unless you change that.`,
  `Il est désactivé tant que vous ne l’activez pas. Vous payez son utilisation au prix coûtant, jusqu’à ${money(500)} par mois, sauf si vous changez cette limite.`);
