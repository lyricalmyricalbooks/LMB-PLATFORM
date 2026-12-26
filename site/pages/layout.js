// What every public page shares: the head, the white bar on top, the green "Try it free" tile and the footer, in
// English and French. Each page (front.js, pricing.js, …) gives its own words and tiles. Styles: waitlist/site.css.
import { SITE_URL } from "../seo.js";
import { ICONS } from "./icons.js";
import { ON_A_PHONE, WEBSITES } from "./websiteList.js";

/** Each page's address in both languages. */
export const PATHS = Object.freeze({
  front: { en: "/", fr: "/fr/" },
  helper: { en: "/helper", fr: "/fr/helper/" },
  pricing: { en: "/pricing", fr: "/fr/pricing/" },
  websites: { en: "/websites", fr: "/fr/websites/" },
  services: { en: "/services", fr: "/fr/services/" },
  bookshops: { en: "/bookshops/", fr: "/fr/bookshops/" },
  retail: { en: "/retail/", fr: "/fr/retail/" },
  report: { en: "/report/", fr: "/fr/report/" },
});

const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><circle cx="17" cy="7" r="4.5"/><rect x="2.5" y="12" width="19" height="10" rx="4"/></svg>';

/** A page's tools: its language, its links and its amounts. `t(en, fr)` picks the words. */
export function pageTools({ lang = "en", prices, helper = false, demo = false }) {
  const fr = lang === "fr";
  const t = (en, french) => (fr ? french : en);
  /** 553 -> "$5.53" or "5,53 $"; 500 -> "$5". */
  const money = (cents, { whole = true } = {}) => moneyText(cents, fr, whole);
  /** An amount the page's script can put right if the control room's price has changed since the page was built. */
  const price = (name, cents, options) => `<span data-price="${name}">${money(cents, options)}</span>`;
  return { lang, fr, t, money, price, prices, helper, demo, to: (page) => PATHS[page][lang] };
}

export function moneyText(cents, fr, whole = true) {
  const text = (cents / 100).toFixed(whole && cents % 100 === 0 ? 0 : 2);
  return fr ? `${text.replace(".", ",")}\u00a0$` : `$${text}`;
}

/** A picture in waitlist/pictures/. Pictures below the first screen load when they are near. */
export const picture = (name, alt, width, height, { cls = "", first = false } = {}) =>
  `<img${cls ? ` class="${cls}"` : ""} src="/waitlist/pictures/${name}.webp" alt="${alt}" width="${width}" height="${height}"${first ? "" : ' loading="lazy"'}>`;

/** Where "Start your shop" goes: the front door, in the page's language and with the kind of shop when the page is about one. */
export function joinLink({ fr }, type = "") {
  const query = [type && `type=${type}`, fr && "lang=fr"].filter(Boolean).join("&amp;");
  return `/join/${query ? `?${query}` : ""}`;
}

export const startButton = (tools, { type = "", cls = "" } = {}) =>
  `<a class="btn${cls ? ` ${cls}` : ""}" data-start href="${joinLink(tools, type)}">${tools.t("Start your shop", "Créer ma boutique")}</a>`;

/** Shown by the page's script only while making new shops is paused (the platform says so in /api/plans). */
export const pausedNote = ({ t }) =>
  `<p class="paused" data-paused hidden>${t("New shops are paused for now. You can save your details, and your free days start when your shop is made.", "La création de boutiques est suspendue. Vous pouvez enregistrer vos renseignements. Vos jours gratuits commenceront à la création de votre boutique.")}</p>`;

/** Coloured squares with a line drawing, a name and, when given, a line under it: [icon, colour, name, line]. */
export const iconList = (items, cls = "") => `<ul class="what${cls ? ` ${cls}` : ""}">${items.map(([icon, colour, name, line]) => {
  if (!ICONS[icon]) throw new Error(`No drawing called ${icon}`);
  return `<li><span class="${colour}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg></span>${line ? `<b>${name}</b><small>${line}</small>` : name}</li>`;
}).join("")}</ul>`;

/** Three months as bars: the black part is Colophon's fee, the white part what the shop cost to run. */
export function bars({ t, prices, price }) {
  const most = Math.max(...prices.examples.map((e) => e.totalCents));
  const names = { quiet: [t("Quiet", "Calme"), t("500 visits", "500 visites")], typical: [t("Typical", "Moyen"), t("40 orders", "40 commandes")], busy: [t("Busy", "Occupé"), t("300 orders", "300 commandes")] };
  return `<ul class="bars">${prices.examples.map((e) => `<li><b>${price(`${e.id}-total`, e.totalCents, { whole: false })}</b><span class="bar2" aria-hidden="true"><i data-bar="${e.id}-running" style="--r:${(e.runningCents / most).toFixed(3)}"></i><u data-bar="${e.id}-fee" style="--r:${(prices.feeCents / most).toFixed(3)}"></u></span><strong>${names[e.id][0]}</strong><small>${names[e.id][1]}</small></li>`).join("")}</ul>`;
}

/** Four of the websites as tall phone screens. */
export const phones = ({ t }, first = false) => `<div class="phones">${ON_A_PHONE.map((id) => {
  const name = WEBSITES.find((w) => w[0] === id)[1];
  return picture(`website-${id}-phone`, t(`A sample shop in the ${name} website, on a phone`, `Une boutique fictive avec le site ${name}, sur un téléphone`), 640, 1477, { first });
}).join("")}</div>`;

function menu(tools, current) {
  const { t, helper, to } = tools;
  const link = (page, words) => `<a href="${to(page)}"${page === current ? ' aria-current="page"' : ""}>${words}</a>`;
  return [
    ...(helper ? [link("helper", t("The Helper", "L’Assistant"))] : []),
    link("pricing", t("Pricing", "Tarifs")),
    link("websites", t("Websites", "Sites Web")),
    `<a href="/account/">${t("Sign in", "Connexion")}</a>`,
  ].join("");
}

const top = (tools, current, type) => {
  const { t, to } = tools;
  const links = menu(tools, current);
  return `<header class="bar"><a class="wm" href="${to("front")}">${LOGO}Colophon</a>
<nav class="wide" aria-label="${t("Main", "Principal")}">${links}</nav>
${startButton(tools, { type, cls: "small" })}
<details class="menu"><summary>${t("Menu", "Menu")}</summary><nav aria-label="${t("Menu", "Menu")}">${links}</nav></details></header>`;
};

/** The last tile. While sign-up is closed the page's script swaps the button for the waitlist's email box. */
const closing = (tools, type, ending = "") => {
  const { t, prices } = tools;
  return `<section class="t mint end" id="start"><h2 id="start-title">${t(`Try it free for <span data-days>${prices.trialDays}</span> days`, `Essayez-le gratuitement pendant <span data-days>${prices.trialDays}</span> jours`)}</h2>
<div id="start-open">${startButton(tools, { type })}<p>${t("No card needed.", "Aucune carte requise.")}</p>${pausedNote(tools)}</div>
<div id="start-closed" hidden><p>${t("Sign-up isn’t open yet. Leave your email and we will write when it is.", "Les inscriptions ne sont pas encore ouvertes. Laissez votre courriel et nous vous écrirons.")}</p>
<form id="waitlist" class="fld" novalidate><label class="sr" for="start-email">${t("Your email", "Votre courriel")}</label><input id="start-email" name="email" type="email" autocomplete="email" inputmode="email" placeholder="${t("Your email", "Votre courriel")}" aria-describedby="start-error start-consent" required>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="trap"><button class="btn" type="submit">${t("Join the waitlist", "Liste d’attente")}</button></form>
<p class="error" id="start-error" role="alert" hidden></p><p id="start-status" role="status"></p>
<p class="fine" id="start-consent">${t("Colophon will email you about your place and the launch, and nothing else. Reply STOP to any of our emails and we'll take you off the list at once.", "Colophon vous écrira au sujet de votre place et du lancement, et rien d’autre. Répondez STOP à un de nos courriels et nous vous retirerons aussitôt de la liste.")}</p></div>
<p id="sample-press" hidden>${t("Want to look around first?", "Vous voulez d’abord visiter?")} <a href="">${t("Try a sample shop", "Essayez une boutique fictive")}</a>. ${t("Nothing you do there is saved.", "Rien de ce que vous y faites n’est enregistré.")}</p>${ending}</section>`;
};

const foot = (tools, page) => {
  const { t, fr, to } = tools;
  const other = PATHS[page]?.[fr ? "en" : "fr"] ?? (fr ? "/" : "/fr/");
  return `<footer class="ft"><nav aria-label="${t("More", "Autres pages")}"><a href="${to("services")}">${t("Appointments and classes", "Rendez-vous et cours")}</a><a href="${to("bookshops")}">${t("Selling books", "Vendre des livres")}</a><a href="${to("retail")}">${t("Shops and markets", "Magasins et marchés")}</a><a href="${fr ? "/fr/help/" : "/help/"}">${t("Help", "Aide")}</a><a href="/trust/${fr ? "?lang=fr" : ""}">${t("Keeping your shop safe", "La sécurité de votre boutique")}</a><a href="/status/${fr ? "?lang=fr" : ""}">${t("Is everything working?", "Est-ce que tout fonctionne?")}</a><a href="/terms/${fr ? "?lang=fr" : ""}">${t("Terms and privacy", "Conditions et confidentialité")}</a><a href="${to("report")}">${t("Report a shop", "Signaler une boutique")}</a><a href="${other}" lang="${fr ? "en" : "fr-CA"}" hreflang="${fr ? "en" : "fr-CA"}">${fr ? "English" : "Français"}</a></nav>
<p>${t("Colophon is made in Canada. The shops shown are samples.", "Colophon est conçu au Canada. Les boutiques présentées sont fictives.")}</p></footer>`;
};

/**
 * A whole page. `page` is its name in PATHS (the bar marks it, and the footer links to it in the other language),
 * `title` and `description` go to search engines, `type` is the kind of shop the page is about, `listed` false hides it
 * from search engines (the not-found page).
 */
export function layout(tools, { page, title, description, body, type = "", listed = true, end = true, scripts = [], styles = [], ending = "" }) {
  const { t, fr } = tools;
  const paths = PATHS[page];
  return `<!doctype html>
<html lang="${fr ? "fr-CA" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${description ? `<meta name="description" content="${description}">` : ""}${listed ? "" : '<meta name="robots" content="noindex">'}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..700&amp;display=swap">
<link rel="stylesheet" href="/waitlist/site.css">
${styles.map((href) => `<link rel="stylesheet" href="${href}">\n`).join("")}${paths ? `<link rel="alternate" hreflang="en" href="${SITE_URL}${paths.en}">\n<link rel="alternate" hreflang="fr-CA" href="${SITE_URL}${paths.fr}">` : ""}
<script type="module" src="/waitlist/site.js"></script>
${scripts.map((src) => `<script type="module" src="${src}"></script>`).join("\n")}
</head>
<body${type ? ` data-kind="${type}"` : ""}>
<a class="skip" href="#main">${t("Skip to content", "Aller au contenu")}</a>
<div class="w">
${top(tools, page, type)}
<main id="main" tabindex="-1">
${body}
${end ? closing(tools, type, ending) : ""}
</main>
${foot(tools, page)}
</div>
</body>
</html>
`;
}
