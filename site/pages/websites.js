// The websites to pick from, each as its own sample shop, and a look at the visitor's own shop in one.
import { layout, phones, picture } from "./layout.js";
import { WEBSITES } from "./websiteList.js";

const ownShop = ({ t, fr }) => `<section class="t own-shop"><div><h2>${t("See your own shop in one", "Voyez votre propre boutique")}</h2><p>${t("Already have a website? Type its address and we show your products in a Colophon design. Nothing to sign up for.", "Vous avez déjà un site? Entrez son adresse et nous montrons vos produits dans un modèle Colophon. Aucune inscription.")}</p></div>
<div><form class="fld" id="see" novalidate><label class="sr" for="see-address">${t("Your website’s address", "L’adresse de votre site")}</label><input id="see-address" name="a" type="text" inputmode="url" autocapitalize="none" autocomplete="url" spellcheck="false" placeholder="${t("yourshop.com", "votreboutique.com")}" aria-describedby="see-error"><button class="btn" type="submit">${t("Show me", "Voir")}</button></form>
<p class="error" id="see-error" role="alert" hidden></p><a class="lk" href="/see-your-shop/${fr ? "?lang=fr" : ""}#new">${t("I don’t have a website yet", "Je n’ai pas encore de site")}</a></div></section>`;

export function websitesPage(tools) {
  const { t, fr, demo } = tools;
  const around = (id, name) => (demo ? `<a class="lk" href="/demo/starters/${id}${fr ? "?lang=fr" : ""}" aria-label="${t(`Look around ${name}`, `Visiter ${name}`)}">${t("Look around", "Visiter")}</a>` : "");
  const body = `<div class="stack first"><section class="t sky sites"><h1>${t("Pick a website", "Choisissez un site")}</h1><p>${t("Each one is shown as a sample shop. Change any word, colour or photo, and switch whenever you like.", "Chaque modèle est présenté avec une boutique fictive. Changez les mots, les couleurs et les photos, et changez de modèle quand vous voulez.")}</p>${phones(tools, true)}</section></div>
<div class="cat">${WEBSITES.map(([id, name, suits, convient]) => `<figure data-website="${id}">${picture(`website-${id}`, t(`A sample shop in the ${name} website`, `Une boutique fictive avec le site ${name}`), 1500, 1055)}<figcaption><span><b>${name}</b>${t(suits, convient)}</span>${around(id, name)}</figcaption></figure>`).join("")}</div>
<div class="stack"><section class="t lil mix"><h2>${t("Made with your own products", "Avec vos propres produits")}</h2><p>${t("Pick a feel and some colours in your admin. You get three websites made with your own products, and choose one.", "Choisissez un style et des couleurs dans votre admin. Vous obtenez trois sites avec vos propres produits et vous en choisissez un.")}</p><div class="shot">${picture("admin-designs", t("In the admin: pick a feel and colours, and choose from three finished websites", "Dans l’admin : choisissez un style et des couleurs, puis l’un des trois sites"), 2000, 880, { cls: "big" })}${picture("admin-designs-phone", t("In the admin: pick a feel and colours, and choose from three finished websites", "Dans l’admin : choisissez un style et des couleurs, puis l’un des trois sites"), 900, 1188, { cls: "phone" })}</div></section>
${ownShop(tools)}</div>`;
  return layout(tools, {
    page: "websites", title: t("Websites to pick from · Colophon", "Des sites à choisir · Colophon"),
    description: t("Shop websites to start from. Change any word, colour or photo, or see your own shop in one before you sign up.", "Des modèles de site pour commencer. Changez les mots, les couleurs et les photos, ou voyez votre propre boutique avant de vous inscrire."),
    body, scripts: ["/waitlist/seeShop.js", "/waitlist/offeredWebsites.js"],
  });
}
