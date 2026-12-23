// The websites to pick from: one sample shop in eight designs, and a look at the visitor's own shop in one.
import { layout, phones, picture } from "./layout.js";

/** Picture, name, the design's id in the sample shops (/demo/starters/<id>), and what it suits. */
const DESIGNS = [
  ["gallery", "Gallery", "starter-gallery", "Large photos, few words", "De grandes photos et peu de texte"],
  ["larder", "Larder", "starter-larder", "Food, drink and anything with many flavours", "Aliments, boissons et tout ce qui se décline en saveurs"],
  ["catalogue", "Catalogue", "juniper-catalogue", "Prints, paper and small ranges", "Affiches, papeterie et petites gammes"],
  ["warehouse", "Warehouse", "starter-warehouse", "Long ranges, sizes and sale prices", "De grandes gammes, des tailles et des soldes"],
  ["slowseason", "Slow Season", "juniper-slow-season", "A small range that changes through the year", "Une petite gamme qui change au fil de l’année"],
  ["commission", "Commission", "starter-commission", "Work made to order", "Le travail sur commande"],
  ["workshop", "Workshop", "starter-workshop", "Classes, kits and supplies", "Des cours, des trousses et du matériel"],
  ["toolroom", "Toolroom", "starter-toolroom", "Tools, parts and hardware", "Des outils, des pièces et de la quincaillerie"],
];

const ownShop = ({ t, fr }) => `<section class="t own-shop"><div><h2>${t("See your own shop in one", "Voyez votre propre boutique")}</h2><p>${t("Already have a website? Type its address and we show your products in a Colophon design. Nothing to sign up for.", "Vous avez déjà un site? Entrez son adresse et nous montrons vos produits dans un modèle Colophon. Aucune inscription.")}</p></div>
<div><form class="fld" id="see" novalidate><label class="sr" for="see-address">${t("Your website’s address", "L’adresse de votre site")}</label><input id="see-address" name="a" type="text" inputmode="url" autocapitalize="none" autocomplete="url" spellcheck="false" placeholder="${t("yourshop.com", "votreboutique.com")}" aria-describedby="see-error"><button class="btn" type="submit">${t("Show me", "Voir")}</button></form>
<p class="error" id="see-error" role="alert" hidden></p><a class="lk" href="/see-your-shop/${fr ? "?lang=fr" : ""}#new">${t("I don’t have a website yet", "Je n’ai pas encore de site")}</a></div></section>`;

export function websitesPage(tools) {
  const { t, demo } = tools;
  const around = (id, name) => (demo ? `<a class="lk" href="/demo/starters/${id}" aria-label="${t(`Look around ${name}`, `Visiter ${name}`)}">${t("Look around", "Visiter")}</a>` : "");
  const body = `<div class="stack first"><section class="t sky sites"><h1>${t("Pick a website", "Choisissez un site")}</h1><p>${t("One sample shop in eight designs. Change any word, colour or photo, and switch whenever you like.", "Une boutique fictive en huit modèles. Changez les mots, les couleurs et les photos, et changez de modèle quand vous voulez.")}</p>${phones(tools, true)}</section></div>
<div class="cat">${DESIGNS.map(([pic, name, id, en, fr]) => `<figure>${picture(`website-${pic}`, t(`The sample shop Fern &amp; Kiln in the ${name} website`, `La boutique fictive Fern &amp; Kiln avec le site ${name}`), 1500, 1055)}<figcaption><span><b>${name}</b>${t(en, fr)}</span>${around(id, name)}</figcaption></figure>`).join("")}</div>
<div class="stack"><section class="t lil mix"><h2>${t("Made with your own products", "Avec vos propres produits")}</h2><p>${t("Pick a feel and some colours in your admin. You get three websites made with your own products, and choose one.", "Choisissez un style et des couleurs dans votre admin. Vous obtenez trois sites avec vos propres produits et vous en choisissez un.")}</p><div class="shot">${picture("admin-designs", t("The website chooser in the shop admin", "Le choix du site dans l’admin de la boutique"), 1896, 586, { cls: "big" })}${picture("admin-designs-phone", t("The website chooser in the shop admin", "Le choix du site dans l’admin de la boutique"), 780, 881, { cls: "phone" })}</div></section>
${ownShop(tools)}</div>`;
  return layout(tools, {
    page: "websites", title: t("Websites to pick from · Colophon", "Des sites à choisir · Colophon"),
    description: t("Eight shop websites to start from. Change any word, colour or photo, or see your own shop in one before you sign up.", "Huit modèles de site pour commencer. Changez les mots, les couleurs et les photos, ou voyez votre propre boutique avant de vous inscrire."),
    body, scripts: ["/waitlist/seeShop.js"],
  });
}
