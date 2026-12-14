// Public, server-rendered guides. All text comes from this catalogue, never from merchant input.
import { SITE_URL } from "./seo.js";

const words = {
  en: {
    pricing: "Pricing", signin: "Sign in", demo: "Explore a sample shop", more: "Explore Colophon", help: "Help", status: "Status", terms: "Terms and privacy",
    bookshops: ["Bookshops and small presses", "Give every edition its place.", "Build a catalogue that works online and at the book fair.",
      ["Build your list", "Add authors, ISBNs and cover images. Give each format its own price and stock count."],
      ["Publish a collection", "Group the books in a new series and preview the shop on your phone before sharing it."],
      ["Pack for the fair", "Record sales at your table and check the stockroom before taking another order."]],
    retail: ["Independent retail", "One shop, wherever you sell.", "Take your collection from a market table to an online storefront.",
      ["Organize your range", "Keep sizes, colours and prices together. Give each variation its own stock count."],
      ["Make it yours", "Choose a storefront, arrange collections and preview the result on a phone."],
      ["Fill each order", "Offer pickup or shipping and follow orders from payment to handoff."]],
    services: ["Services and classes", "Make room for bookings.", "Offer appointments and classes alongside your products.",
      ["Describe a service", "Set a price and duration for each appointment or lesson."],
      ["Set your hours", "Choose who is available and when customers can book."],
      ["Manage changes", "Review upcoming bookings and help customers reschedule."]],
  },
  "fr-CA": {
    pricing: "Tarifs", signin: "Connexion", demo: "Visiter une boutique démo", more: "Découvrir Colophon", help: "Aide", status: "État du service", terms: "Conditions et confidentialité",
    bookshops: ["Librairies et maisons d’édition", "Une place pour chaque édition.", "Gérez votre catalogue en ligne et au salon du livre.",
      ["Créez votre catalogue", "Ajoutez les auteurs, les ISBN et les couvertures. Fixez le prix et les stocks de chaque format."],
      ["Publiez une collection", "Regroupez les titres d’une série et prévisualisez la boutique sur votre téléphone."],
      ["Préparez le salon", "Enregistrez les ventes au kiosque et vérifiez les stocks avant de prendre une nouvelle commande."]],
    retail: ["Commerce de détail", "Votre boutique vous suit.", "Vendez vos créations au marché et en ligne.",
      ["Organisez vos produits", "Regroupez les tailles, les couleurs et les prix. Suivez les stocks de chaque variante."],
      ["Personnalisez la boutique", "Choisissez un modèle, organisez vos collections et vérifiez le résultat sur un téléphone."],
      ["Préparez les commandes", "Offrez la cueillette ou la livraison et suivez chaque commande du paiement à la remise."]],
    services: ["Services et cours", "Place aux réservations.", "Proposez des rendez-vous et des cours en plus de vos produits.",
      ["Décrivez un service", "Fixez le tarif et la durée de chaque rendez-vous ou cours."],
      ["Définissez vos horaires", "Indiquez les disponibilités de votre équipe et les heures de réservation."],
      ["Gérez les changements", "Consultez les réservations et aidez vos clients à déplacer un rendez-vous."]],
  },
};

export function businessPages({ demo }) {
  const pages = {};
  for (const kind of ["bookshops", "retail", "services"]) {
    const en = kind === "services" ? "/services" : "/" + kind + "/";
    const fr = "/fr/" + kind + "/";
    for (const locale of ["en", "fr-CA"]) {
      const french = locale === "fr-CA";
      if (!french && kind === "services") continue; // Existing interactive services guide.
      const w = words[locale];
      const [name, title, description, ...steps] = w[kind];
      const sample = kind === "bookshops" ? "juniper-catalogue&amp;style=acid&amp;sells=books&amp;kind=products"
        : kind === "services" ? "starter-salon&amp;style=sage&amp;sells=beauty&amp;kind=services"
        : "aurel-editorial&amp;style=cobalt&amp;sells=clothing&amp;kind=products";
      pages[(french ? fr : en) + "index.html"] = `<!doctype html>
<html lang="${locale}" class="rp cp-page cl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} · Colophon</title><meta name="description" content="${description}">
<link rel="alternate" hreflang="en" href="${SITE_URL}${en}">
<link rel="alternate" hreflang="fr-CA" href="${SITE_URL}${fr}">
${["adminThemes","pressroom","colophon","platform-pages"].map(file => '<link rel="stylesheet" href="/waitlist/look/' + file + '.css">').join("\n")}
<style>
.guide{padding:clamp(32px,6vw,84px) 0}.guide h1{max-width:16ch;font-size:clamp(2.4rem,6.6vw,6rem);letter-spacing:-.05em;line-height:1.02;margin:.35em 0;text-wrap:balance}
.guide .path{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));margin:2.5rem 0}
.path article{padding:clamp(20px,3vw,38px);border-radius:24px;background:#d6f1df;color:#161b18}
.path article:nth-child(2){background:#ffe0bf}.path article:nth-child(3){background:#e1deff}
.path h2{margin:2rem 0 .6rem;font-size:1.55rem;line-height:1.15;letter-spacing:-.03em}.path p{line-height:1.55}
.guide-nav{display:flex;align-items:center;gap:1rem;flex-wrap:wrap;padding:20px 0}.guide-nav a:first-child{margin-right:auto}
</style></head>
<body class="cp cp-front"><div class="cp-wrap"><header class="guide-nav"><a class="cp-word" href="${french ? "/fr/" : "/"}">Colophon</a>
<a lang="${french ? "en" : "fr-CA"}" href="${french ? en : fr}">${french ? "English" : "Français"}</a>
<a href="${french ? "/fr/pricing/" : "/pricing"}">${w.pricing}</a><a href="/account/">${w.signin}</a></header>
<main class="guide"><p class="cp-fp-eyebrow">${name}</p><h1>${title}</h1><p class="cp-lede">${description}</p>
<div class="path">${steps.map(([label, body], i) => `<article><strong>0${i+1}</strong><h2>${label}</h2><p>${body}</p></article>`).join("")}</div>
<div class="cp-fp-actions">
${demo ? `<a class="button primary" href="/demo/?starter=${sample}&amp;lang=${french ? "fr" : "en"}">${w.demo}</a>` : ""}
<a class="button" href="${french ? "/fr/" : kind === "services" ? "/services" : "/#start"}">${w.more} →</a></div></main>
<footer class="guide-nav"><a href="${french ? "/fr/help/" : "/help/"}">${w.help}</a><a href="/status/">${w.status}</a><a href="/terms/">${w.terms}</a></footer>
</div></body></html>`;
    }
  }
  return pages;
}
