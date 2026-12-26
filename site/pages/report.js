// "Report a shop": anyone who bought from a shop made with Colophon, or found their own work in one, can say what is wrong.
// The terms promise it (terms/terms.js "reports"). waitlist/report.js sends it; the control room's desk is Inbox › Reports.
import { OTHER, REPORT_KINDS } from "../../waitlist/reportKinds.js";
import { iconList, layout } from "./layout.js";

export function reportPage(tools) {
  const { t, fr } = tools;
  const field = (id, label, control, hint = "") => `<div class="f"><label for="report-${id}">${label}</label>${hint ? `<small id="report-${id}-hint">${hint}</small>` : ""}${control}<p class="error" id="report-${id}-error" hidden></p></div>`;
  const input = (id, more = "") => `<input id="report-${id}" name="${id}" ${more}>`;
  const kinds = `<fieldset class="f"><legend>${t("What’s wrong?", "Quel est le problème?")}</legend><div class="opts">${REPORT_KINDS.map((k) => `<label><input type="radio" name="kind" value="${k.id}"${k.id === OTHER ? ' id="report-kind-other"' : ""}><span>${fr ? k.fr : k.en}</span></label>`).join("")}</div>
<div id="report-other-box" hidden>${field("other", t("In a few words", "En quelques mots"), input("other", 'maxlength="120" autocomplete="off"'))}</div><p class="error" id="report-kind-error" hidden></p></fieldset>`;
  const form = `<form id="report" class="t rep" novalidate>
${field("shop", t("Which shop?", "Quelle boutique?"), input("shop", 'maxlength="300" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="report-shop-hint"'), t("Its web address is best. Its name works too.", "Son adresse Web, de préférence. Son nom convient aussi."))}
${kinds}
${field("words", t("What happened?", "Que s’est-il passé?"), '<textarea id="report-words" name="words" rows="6" maxlength="4000" aria-describedby="report-words-hint"></textarea>', t("Dates, an order number or the name of the work all help. Leave out card numbers.", "Les dates, un numéro de commande ou le nom de l’œuvre aident. N’écrivez pas de numéro de carte."))}
${field("page", t("The page it’s on, if there is one", "La page en question, s’il y en a une"), input("page", 'maxlength="500" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false"'))}
<div class="pairs">${field("name", t("Your name, if you like", "Votre nom, si vous le souhaitez"), input("name", 'maxlength="100" autocomplete="name"'))}
${field("email", t("Your email", "Votre courriel"), input("email", 'type="email" maxlength="200" autocomplete="email" inputmode="email"'))}</div>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="trap">
<p class="error" id="report-error" role="alert" hidden></p>
<button class="btn" type="submit">${t("Send the report", "Envoyer le signalement")}</button>
<noscript><p>${t('This form needs JavaScript. You can also write to us: the address is in our <a href="/terms/#reports">terms</a>.', 'Ce formulaire a besoin de JavaScript. Vous pouvez aussi nous écrire : l’adresse est dans nos <a href="/terms/?lang=fr#reports">conditions</a>.')}</p></noscript></form>
<section class="t mint rep-done" id="report-done" tabindex="-1" hidden><h2>${t("Thank you. We have it.", "Merci. Nous l’avons reçu.")}</h2><p>${t("An email is on its way to say so. We’ll write again when we’ve decided what to do.", "Un courriel vous le confirmera. Nous vous écrirons de nouveau quand nous aurons décidé quoi faire.")}</p></section>`;
  const after = `<aside class="stack"><section class="t sky"><h2>${t("What happens next", "Et ensuite")}</h2>${iconList([
    ["users", "w", t("A person looks", "Une personne regarde"), t("At every report.", "Chaque signalement.")],
    ["store", "w", t("We ask the shop", "Nous parlons à la boutique"), t("It gets to tell its side.", "Elle donne sa version.")],
    ["bell", "w", t("We write to you", "Nous vous écrivons"), t("With what we decided.", "Avec notre décision.")],
  ], "steps")}</section>
<section class="t"><h2>${t("Will the shop know it was you?", "La boutique saura-t-elle que c’est vous?")}</h2><p>${t("We tell it what you said, not who you are. When a shop copied your work, we pass on your name as well, because the law asks us to.", "Nous lui disons ce que vous avez écrit, pas qui vous êtes. Si elle a copié votre travail, nous lui donnons aussi votre nom, car la loi le demande.")}</p></section>
<section class="t"><h2>${t("Waiting for an order?", "Vous attendez une commande?")}</h2><p>${t("Write to the shop first. Its email is in your receipt, and it can send your money back. We can’t.", "Écrivez d’abord à la boutique. Son courriel est dans votre reçu, et elle peut vous rembourser. Nous ne le pouvons pas.")}</p></section></aside>`;
  return layout(tools, {
    page: "report", title: t("Report a shop | Colophon", "Signaler une boutique | Colophon"),
    description: t("Tell us when something is wrong with a shop made with Colophon.", "Dites-nous quand quelque chose ne va pas dans une boutique faite avec Colophon."),
    body: `<div class="rep-top"><h1>${t("Report a shop", "Signaler une boutique")}</h1><p>${t("Something wrong with a shop made with Colophon? Tell us, and we’ll look into it.", "Quelque chose ne va pas dans une boutique faite avec Colophon? Dites-le-nous et nous regarderons.")}</p></div>
<div class="rep-two"><div>${form}</div>${after}</div>`,
    end: false, scripts: ["/waitlist/report.js"],
  });
}
