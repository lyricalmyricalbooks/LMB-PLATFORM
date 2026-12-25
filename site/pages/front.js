// The front page: the price first, then the real admin in large pieces (design round four, approved 23 December 2026).
import { bars, iconList, layout, pausedNote, phones, picture, startButton } from "./layout.js";
import { helperSection } from "./helper.js";

const PRODUCTS = [
  ["product-pouch", "Pink pouch, $34, 21 left", "Pochette rose, 34 $, 21 en stock"],
  ["product-kombucha", "Bottled kombucha, $13, sold out", "Kombucha en bouteille, 13 $, épuisé"],
  ["product-cardigan", "Crochet cardigan, $148, 6 left", "Cardigan au crochet, 148 $, 6 en stock"],
  ["product-bowls", "Serving bowls, $56, 9 left", "Bols de service, 56 $, 9 en stock"],
];

export function frontPage(tools) {
  const { t, price, prices, helper, to } = tools;
  const fee = price("fee", prices.feeCents);
  const get = [
    ["palette", "lil", t("A website you can change", "Un site que vous pouvez modifier")],
    ["package", "apr", t("Orders and parcels", "Commandes et colis")],
    ["credit-card", "mint", t("Card payments", "Paiements par carte")],
    ["megaphone", "sky", t("Newsletters and discounts", "Infolettres et rabais")],
    ["calendar-days", "mint", t("Appointments and classes", "Rendez-vous et cours")],
    ["scan-barcode", "sky", t("A till and a stock count", "Une caisse et le suivi des stocks")],
    ["receipt-text", "lil", t("Invoices and bookkeeping", "Factures et comptabilité")],
    ["languages", "apr", t("French and English", "Français et anglais")],
  ];
  const body = `<section class="hero"><div class="t ink poster"><h1>${t(`An online shop for ${fee} a month`, `Une boutique en ligne pour ${fee} par mois`)}</h1><div><p class="lead">${t("Plus what it costs to run, at the price we pay.", "Plus ses frais d’utilisation, au prix que nous payons.")}</p>${startButton(tools, { cls: "green" })}${pausedNote(tools)}</div></div>
${picture("admin-today", t("From the admin: $226 taken today, with the last two weeks as bars", "Dans l’admin : 226 $ de ventes aujourd’hui et les deux dernières semaines en barres"), 1290, 783, { cls: "tile", first: true })}
${picture("admin-best-sellers", t("From the admin: this week’s best sellers", "Dans l’admin : les meilleures ventes de la semaine"), 1290, 843, { cls: "tile", first: true })}</section>
<div class="stack">
${helper ? helperSection(tools, { asks: ["newsletter", "size", "refund"], more: true }) : ""}
<section class="t apr price"><div><h2>${t("What a month costs", "Le coût d’un mois")}</h2><p>${t(`The black part is Colophon. It is ${fee} every month. The white part is what your shop cost to run.`, `La partie noire, c’est Colophon : ${fee} chaque mois. La partie blanche, c’est ce que votre boutique a coûté.`)}</p><a class="lk" href="${to("pricing")}">${t("How the bill works", "Comprendre la facture")}</a></div>${bars(tools)}</section>
<section class="sell"><h2>${t("Sell anything", "Vendez de tout")}</h2><div class="cards">${PRODUCTS.map(([name, en, fr]) => picture(name, t(`In the admin: ${en}`, `Dans l’admin : ${fr}`), 720, 820)).join("")}</div></section>
<div class="two"><section class="t cal"><h2>${t("Take bookings", "Prenez des rendez-vous")}</h2><p>${t("Classes and appointments sit in one week. In beta.", "Les cours et les rendez-vous dans une même semaine. En version bêta.")}</p>${picture("admin-bookings", t("A week of bookings in the admin", "Une semaine de réservations dans l’admin"), 1491, 1224)}</section>
<section class="t mint post"><h2>${t("Send parcels", "Expédiez vos colis")}</h2><p>${t("See what to pack and what is on its way.", "Voyez ce qu’il faut emballer et ce qui est en route.")}</p>${picture("admin-orders", t("The latest orders in the admin, with what still has to ship", "Les dernières commandes dans l’admin et ce qui reste à expédier"), 1656, 1041)}</section></div>
<section class="t sky sites"><div class="hd"><div><h2>${t("Pick a website", "Choisissez un site")}</h2><p>${t("Start from a finished design. Change any word, colour or photo.", "Partez d’un modèle déjà prêt. Changez les mots, les couleurs et les photos.")}</p></div><a class="lk" href="${to("websites")}">${t("See them all", "Voir tous les modèles")}</a></div>${phones(tools)}</section>
<section class="stories" id="stories" data-from="/api/stories" hidden><h2>${t("Shops on Colophon", "Des boutiques sur Colophon")}</h2><div></div></section>
<section class="t"><h2>${t("What you get", "Ce qui est inclus")}</h2>${iconList(get)}</section>
</div>`;
  const amount = tools.money(prices.feeCents);
  return layout(tools, {
    page: "front",
    title: t(`Colophon: an online shop for ${amount} a month`, `Colophon : une boutique en ligne pour ${amount} par mois`),
    description: t(`Colophon is an online shop for any small business. ${amount} a month plus what your shop costs to run, at the price we pay. Free for ${prices.trialDays} days, no card needed.`,
      `Colophon, une boutique en ligne pour toutes les petites entreprises. ${amount} par mois plus les frais d’utilisation, au prix coûtant. Essai gratuit de ${prices.trialDays} jours, sans carte.`),
    body,
  });
}
