// The front page: the price as something to play with, then the real admin in large pieces (design round four, 23 December
// 2026; the moving price parts, 25 December 2026). The drawings are scenes.js; waitlist/front.js works the sliders.
import { belt, daysScene, pigScene, pilesScene, scaleScene, shopScene, truck } from "./scenes.js";
import { MONTHS } from "../../waitlist/bill.js";
import { iconList, layout, pausedNote, phones, picture, startButton } from "./layout.js";
import { helperSection } from "./helper.js";

const PRODUCTS = [
  ["product-pouch", "Pink pouch, $34, 21 left", "Pochette rose, 34 $, 21 en stock"],
  ["product-kombucha", "Bottled kombucha, $13, sold out", "Kombucha en bouteille, 13 $, épuisé"],
  ["product-cardigan", "Crochet cardigan, $148, 6 left", "Cardigan au crochet, 148 $, 6 en stock"],
  ["product-bowls", "Serving bowls, $56, 9 left", "Bols de service, 56 $, 9 en stock"],
];

export function frontPage(tools) {
  const { t, fr, price, prices, helper, to } = tools;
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
  const typical = prices.examples.find((e) => e.id === "typical");
  const cents = { whole: false };
  const NOW = 40;
  const yearly = Math.round((NOW * 100 - typical.totalCents) * 12 / 100);
  const visits = MONTHS.typical.visits.toLocaleString(fr ? "fr-CA" : "en-CA");
  const thousand = tools.money(prices.thousandCents, cents);
  const slider = (id, label, max, now, words) => `<label class="slide" for="${id}"><span>${label}<output for="${id}">${words}</output></span><input type="range" id="${id}" min="0" max="${max}" value="${now}" aria-valuetext="${words}"></label>`;
  const body = `<section class="hero play"><div class="t ink poster"><h1>${t(`An online shop for ${fee} a month`, `Une boutique en ligne pour ${fee} par mois`)}</h1><div><p class="lead">${t("Plus what it costs to run, at the price we pay.", "Plus ses frais d’utilisation, au prix que nous payons.")}</p>${startButton(tools, { cls: "green" })}${pausedNote(tools)}</div></div>
<div class="t apr street" id="street" data-moves><div class="sum"><h2>${t("A shop this busy pays", "Une boutique comme celle-ci paie")}</h2><p class="total"><b id="total">${price("typical-total", typical.totalCents, cents)}</b> ${t("a month", "par mois")}</p></div>
${shopScene(t("People walking into a shop", "Des gens entrent dans une boutique"))}
${slider("visits", t("Visits a month", "Visites par mois"), 11, 4, visits)}
<p class="split"><span><i class="k"></i>${t("Shop plan", "Forfait Boutique")} <b>${price("fee-cents", prices.feeCents, cents)}</b></span><span><i></i>${t("To run it", "Utilisation")} <b id="running">${price("typical-running", typical.runningCents, cents)}</b></span><a class="lk" href="${to("pricing")}">${t("Work out yours", "Calculez la vôtre")}</a></p></div></section>
<div class="stack three">
<section class="t mint one" data-moves><h2>${t("What we take from each sale", "Notre part de chaque vente")}</h2><p class="num">${tools.money(0)}</p><p>${t("Stripe’s card fee still applies.", "Les frais de carte de Stripe s’appliquent.")}</p>${pilesScene(t("All the coins on your side, none on ours", "Toutes les pièces de votre côté, aucune du nôtre"), t("You", "Vous"), t("Us", "Nous"))}</section>
<section class="t sky one" data-moves><h2>${t("What 1,000 visits cost", "Le coût de 1 000 visites")}</h2><p class="num" data-thousand>${thousand}</p><p>${t("We pay it, you pay it. Nothing added.", "Nous le payons, vous le payez. Rien de plus.")}</p>${scaleScene(t(`A level scale: we pay ${thousand}, you pay ${thousand}`, `Une balance à l’équilibre : nous payons ${thousand}, vous payez ${thousand}`), thousand, t("We pay", "Nous"), t("You pay", "Vous"))}</section>
<section class="t lil one" data-moves><h2>${t("Free to start", "Gratuit au début")}</h2><p class="num">${t(`<span data-days>${prices.trialDays}</span> days`, `<span data-days>${prices.trialDays}</span> jours`)}</p><p>${t("No card needed.", "Aucune carte requise.")}</p>${daysScene(t("A calendar of free days", "Un calendrier de jours gratuits"), prices.trialDays)}</section></div>
<section class="t keep" data-moves><div><h2 id="keep" aria-live="polite">${t(`You’d keep about $${yearly} a year`, `Vous garderiez environ ${yearly}\u00a0$ par an`)}</h2>${slider("now", t("What you pay for your shop now, a month", "Ce que vous payez maintenant, par mois"), 150, NOW, tools.money(NOW * 100))}<p class="fine">${t("Compared with the shop you set above.", "Par rapport à la boutique choisie plus haut.")}</p></div>${pigScene(t("A piggy bank", "Une tirelire"))}</section>
<div class="stack">
${helper ? helperSection(tools, { asks: ["newsletter", "size", "refund"], more: true }) : ""}
<div class="two">${picture("admin-today", t("From the admin: $226 taken today, with the last two weeks as bars", "Dans l’admin : 226 $ de ventes aujourd’hui et les deux dernières semaines en barres"), 1290, 843, { cls: "tile" })}
${picture("admin-best-sellers", t("From the admin: this week’s best sellers", "Dans l’admin : les meilleures ventes de la semaine"), 1290, 843, { cls: "tile" })}</div>
<section class="sell"><div class="hd"><h2>${t("Sell anything", "Vendez de tout")}</h2><button type="button" class="still-btn" id="still" aria-pressed="false" hidden><span>${t("Stop moving", "Arrêter")}</span></button></div>${belt()}<div class="cards">${PRODUCTS.map(([name, en, fr]) => picture(name, t(`In the admin: ${en}`, `Dans l’admin : ${fr}`), 720, 820)).join("")}</div></section>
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
    body, styles: ["/waitlist/front.css"], scripts: ["/waitlist/front.js"], ending: truck(),
  });
}
