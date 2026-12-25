// The pricing page: a visitor sets how busy their shop is and sees its bill, line by line, at the price we pay. Built with
// a typical month worked out, so it reads right without its script (waitlist/estimate.js, the same functions).
import { MONTHS } from "../../waitlist/bill.js";
import { LOTS, STEPS, keepWords, lotCents, lotWords, monthBill } from "../../waitlist/estimate.js";
import { layout } from "./layout.js";
import { helperCost } from "./helper.js";

const NOW = "40";

export function pricingPage(tools) {
  const { t, fr, price, prices, helper, money } = tools;
  const cents = { whole: false };
  const month = MONTHS.typical;
  const bill = monthBill({ month, feeCents: prices.feeCents, french: fr });
  const total = `<b data-total>${money(bill.totalCents, cents)}</b>`;
  const alert = price("alert", prices.alertCents);

  const sliders = [
    ["visits", t("Visits a month", "Visites par mois")], ["orders", t("Orders a month", "Commandes par mois")],
    ["products", t("Things you sell", "Articles en vente")], ["newsletters", t("Newsletter emails a month", "Courriels d’infolettre par mois")],
  ].map(([id, label]) => {
    const [at, max] = [STEPS[id].indexOf(month[id]), STEPS[id].length - 1];
    const words = month[id].toLocaleString(fr ? "fr-CA" : "en-CA");
    return `<label class="slide" for="${id}"><span>${label}<output for="${id}">${words}</output></span><input type="range" id="${id}" min="0" max="${max}" value="${at}" aria-valuetext="${words}" style="--at:${(at / max) * 100}%"></label>`;
  }).join("");
  const months = [["quiet", t("Quiet", "Calme")], ["typical", t("Typical", "Moyen")], ["busy", t("Busy", "Occupé")]]
    .map(([id, name]) => `<button type="button" data-month="${id}" aria-pressed="${id === "typical"}">${name}</button>`).join("");

  const rows = {
    plan: [t("Shop plan", "Forfait Boutique"), t("Website, admin and stock", "Site, admin et stocks"), "var(--ink)"],
    visitors: [t("Visitors", "Visiteurs"), (used) => t(`${used} of pages and photos`, `${used} de pages et de photos`), "#7fc0f5"],
    records: [t("Records", "Données"), t("Products, orders and customers", "Produits, commandes et clients"), "#f3a56a"],
    upkeep: [t("Upkeep", "Entretien"), t("Backups and background work", "Sauvegardes et tâches de fond"), "#d58fe3"],
    emails: [t("Emails", "Courriels"), (used) => t(`${used} sent`, `${used} envoyés`), "#6cc697"],
    photos: [t("Photos kept", "Photos conservées"), (used) => used, "#b9b4a8"],
  };
  const receipt = `<div class="rec"><h2>${t("What’s in it", "Ce que vous payez")}</h2>
<div class="whole" aria-hidden="true">${bill.rows.map(({ id, cents: c }) => `<i data-part="${id}" style="--c:${c};--bg:${rows[id][2]}"></i>`).join("")}</div>
<dl>${bill.rows.map(({ id, cents: c, used }) => {
    const line = rows[id][1];
    return `<div><i style="--bg:${rows[id][2]}"></i><dt>${rows[id][0]}<small>${used ? line(`<span data-used="${id}">${used}</span>`) : line}</small></dt><dd data-cents="${id}">${money(c, cents)}</dd></div>`;
  }).join("")}</dl>
<p class="sum" aria-live="polite"><span>${t("A month, before tax", "Par mois, avant taxes")}</span>${total}</p>
<div class="pick" role="group" aria-label="${t("Currency", "Devise")}" data-live hidden><button type="button" data-currency="CAD" aria-pressed="true">${t("Canadian dollars", "Dollars canadiens")}</button><button type="button" data-currency="USD" aria-pressed="false">${t("US dollars", "Dollars américains")}</button></div></div>`;

  const lots = {
    pages: t("Pages and photos shown, 1 GB", "Pages et photos affichées, 1 Go"), photos: t("Photos kept, 1 GB a month", "Photos conservées, 1 Go par mois"),
    lookups: t("Records looked up, 100,000", "Données consultées, 100 000"), saves: t("Records saved, 100,000", "Données enregistrées, 100 000"),
    kept: t("Records kept, 1 GB a month", "Données conservées, 1 Go par mois"), work: t("Background work, 1,000 tasks", "Tâches de fond, 1 000"), emails: t("Emails, 100", "Courriels, 100"),
  };
  const same = `<table class="same"><thead><tr><th scope="col">${t("What your shop uses", "Ce que votre boutique utilise")}</th><th scope="col">${t("We pay", "Nous payons")}</th><th scope="col">${t("You pay", "Vous payez")}</th></tr></thead>
<tbody>${LOTS.map(([id]) => {
    const cell = `<td data-lot="${id}">${lotWords(lotCents(id, "CAD"), fr)}</td>`;
    return `<tr><th scope="row">${lots[id]}</th>${cell}${cell}</tr>`;
  }).join("")}</tbody></table>`;

  const cardFields = [[t("Orders a month", "Commandes par mois"), month.orders, "numeric"], [t("Average order ($)", "Commande moyenne ($)"), "", "decimal"], [t("Card fee (%)", "Frais de carte (%)"), "", "decimal"], [t("Plus, per order ($)", "Plus, par commande ($)"), "", "decimal"]];
  const cards = `<details class="own" id="own" hidden><summary>${t("Add your card fees", "Ajoutez vos frais de carte")}</summary><div class="fields">${cardFields.map(([label, value, mode]) => `<label>${label}<input inputmode="${mode}" maxlength="10" value="${value}"></label>`).join("")}</div><output aria-live="polite"></output></details>`;

  const questions = [
    ...(helper ? [[t("What does the Helper cost?", "Combien coûte l’Assistant?"), helperCost(tools)]] : []),
    [t("Which currency will I pay in?", "Dans quelle devise vais-je payer?"), t("Canadian dollars in Canada, US dollars in the United States.", "En dollars canadiens au Canada et en dollars américains aux États-Unis.")],
    [t("When do I pay?", "Quand est-ce que je paie?"), t("Each bill has the month’s plan and what your shop used the month before. Your free days cost nothing.", "Chaque facture comprend le forfait du mois et ce que votre boutique a utilisé le mois précédent. Vos jours gratuits ne coûtent rien.")],
    [t("What happens after the free days?", "Et après les jours gratuits?"), t("Add a card to keep your shop open. If you don’t, it pauses and nothing is charged.", "Ajoutez une carte pour garder votre boutique ouverte. Sinon, elle est mise en pause et rien n’est facturé.")],
  ];
  const body = `<div class="stack first"><section class="t apr calc" id="calc" data-fees='${JSON.stringify(prices.fees)}'><div><h1>${t(`Your shop would cost about ${total} a month`, `Votre boutique coûterait environ ${total} par mois`)}</h1>
<div class="pick" role="group" aria-label="${t("Example months", "Exemples de mois")}" data-live hidden>${months}</div>${sliders}</div>${receipt}</section>
<section class="t mint now"><label for="now">${t("What do you pay for your shop now, a month?", "Combien payez-vous maintenant pour votre boutique, par mois?")}<span>${fr ? "" : "$"}<input id="now" inputmode="decimal" autocomplete="off" maxlength="7" value="${NOW}">${fr ? "$" : ""}</span></label><p id="keep" aria-live="polite">${keepWords(NOW, bill.totalCents, fr)}</p></section>
<section class="t"><h2>${t("You pay what we pay", "Vous payez ce que nous payons")}</h2>${same}<p>${t("Google runs the computers. When its prices change, yours change the same way. Emails are your share of the mailbox that sends them.", "Google fait tourner les ordinateurs. Quand ses prix changent, les vôtres changent de la même façon. Les courriels sont votre part de la boîte qui les envoie.")}</p></section>
<div class="two"><section class="t sky"><h2>${t("An email before it’s too much", "Un courriel avant que ce soit trop")}</h2><p>${t(`We write to you when a month may pass ${alert}. Pick your own number.`, `Nous vous écrivons quand un mois risque de dépasser ${alert}. Choisissez votre propre montant.`)}</p></section>
<section class="t lil"><h2>${t("No part of your sales", "Aucune part de vos ventes")}</h2><p>${t("Stripe takes its own card fee from each sale.", "Stripe prélève ses propres frais de carte sur chaque vente.")}</p>${cards}</section></div>
<section class="t"><h2>Questions</h2><dl class="qa">${questions.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join("")}</dl></section></div>`;
  return layout(tools, {
    page: "pricing", title: t("Colophon pricing", "Tarifs de Colophon"), scripts: ["/waitlist/estimate.js"],
    description: t(`Colophon costs ${money(prices.feeCents)} a month plus what your shop costs to run, at the price we pay. Work out your own bill. Free for ${prices.trialDays} days.`, `Colophon coûte ${money(prices.feeCents)} par mois plus les frais d’utilisation, au prix coûtant. Calculez votre facture. Essai gratuit de ${prices.trialDays} jours.`),
    body,
  });
}
