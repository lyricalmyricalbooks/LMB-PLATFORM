// The pricing page: the bill as bars, then line by line, then the questions people ask.
import { bars, layout } from "./layout.js";
import { helperCost } from "./helper.js";

function bill({ t, price, prices }) {
  const names = { quiet: [t("Quiet", "Calme"), t("500 visits", "500 visites")], typical: [t("Typical", "Moyen"), t("2,000 visits, 40 orders", "2 000 visites, 40 commandes")], busy: [t("Busy", "Occupé"), t("15,000 visits, 300 orders", "15 000 visites, 300 commandes")] };
  const row = (label, cell) => `<tr><th scope="row">${label}</th>${prices.examples.map((e) => `<td>${cell(e)}</td>`).join("")}</tr>`;
  const cents = { whole: false };
  return `<table class="bill"><thead><tr><th scope="col">${t("In a month", "En un mois")}</th>${prices.examples.map((e) => `<th scope="col">${names[e.id][0]}<small>${names[e.id][1]}</small></th>`).join("")}</tr></thead>
<tbody>${row("Colophon", () => price("fee-cents", prices.feeCents, cents))}${row(t("Running cost", "Frais d’utilisation"), (e) => price(`${e.id}-running`, e.runningCents, cents))}</tbody>
<tfoot>${row(t("You pay", "Vous payez"), (e) => price(`${e.id}-total`, e.totalCents, cents))}</tfoot></table>`;
}

/** The estimator (waitlist/estimate.js), folded away until someone wants it. The page's script fills and shows it. */
const estimator = ({ t }) => `<details class="own" id="own" hidden><summary>${t("Work out your own month", "Calculez votre propre mois")}</summary>
<div id="estimate"><p data-word="note"></p>
<div class="fields"><label><span data-word="market"></span><select id="market"><option value="CAD" data-word="canada"></option><option value="USD" data-word="us"></option></select></label>
<label><span data-word="cost"></span><input id="usage-cost" inputmode="decimal" maxlength="10" value="0"></label></div>
<p data-base></p><output for="market usage-cost" aria-live="polite"></output></div></details>`;

export function pricingPage(tools) {
  const { t, price, prices, helper, money } = tools;
  const fee = price("fee", prices.feeCents);
  const alert = price("alert", prices.alertCents);
  const questions = [
    [t("What is running cost?", "Que sont les frais d’utilisation?"), t("Storage, visits, emails and backups for your shop that month. We pass it on at the price we pay.", "Le stockage, les visites, les courriels et les sauvegardes de votre boutique ce mois-là. Nous vous les facturons au prix que nous payons.")],
    [t("Can a bill surprise me?", "Puis-je avoir une mauvaise surprise?"), t(`We email you when a month looks set to pass ${alert}. You can change that number.`, `Nous vous écrivons quand un mois risque de dépasser ${alert}. Vous pouvez changer ce montant.`)],
    [t("Do you take part of my sales?", "Prenez-vous une part de mes ventes?"), t("No. Stripe or Square take their own card fee from each sale.", "Non. Stripe ou Square prélèvent leurs propres frais de carte sur chaque vente.")],
    ...(helper ? [[t("What does the Helper cost?", "Combien coûte l’Assistant?"), helperCost(tools)]] : []),
    [t("Which currency?", "Quelle devise?"), t("Canadian dollars in Canada, US dollars in the United States. These examples are Canadian, before tax.", "En dollars canadiens au Canada et en dollars américains aux États-Unis. Ces exemples sont en dollars canadiens, avant taxes.")],
    [t("What happens after the free days?", "Et après les jours gratuits?"), t("Add a card to keep your shop open. If you don’t, it pauses and nothing is charged.", "Ajoutez une carte pour garder votre boutique ouverte. Sinon, elle est mise en pause et rien n’est facturé.")],
  ];
  const body = `<div class="stack first"><section class="t apr price"><div><h1>${t(`${fee} a month, plus running cost`, `${fee} par mois, plus les frais d’utilisation`)}</h1><p>${t("The black part is Colophon. The white part is what your shop cost to run, at the price we pay.", "La partie noire, c’est Colophon. La partie blanche, c’est ce que votre boutique a coûté, au prix que nous payons.")}</p><p class="founding" data-founding hidden></p></div>${bars(tools)}</section>
<section class="t"><h2>${t("The same three months, line by line", "Les trois mêmes mois, ligne par ligne")}</h2>${bill(tools)}${estimator(tools)}</section>
<section class="t"><h2>Questions</h2><dl class="qa">${questions.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join("")}</dl></section></div>`;
  return layout(tools, {
    page: "pricing", title: t("Colophon pricing", "Tarifs de Colophon"),
    description: t(`Colophon costs ${money(prices.feeCents)} a month plus what your shop costs to run, at the price we pay. See three example bills. Free for ${prices.trialDays} days.`, `Colophon coûte ${money(prices.feeCents)} par mois plus les frais d’utilisation, au prix coûtant. Voyez trois exemples de factures. Essai gratuit de ${prices.trialDays} jours.`),
    body,
  });
}
