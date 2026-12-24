// Three pages for people who sell in a particular way: appointments and classes, books, and over a counter.
import { iconList, layout, pausedNote, picture, startButton } from "./layout.js";

const KINDS = {
  services: ({ t }) => ({
    colour: "mint", type: "services", cls: "calendar",
    title: t("Colophon for services: take bookings online", "Services et cours : prenez des rendez-vous en ligne · Colophon"),
    description: t("Let people book appointments and classes on your own website, get reminders and pay. For salons, studios, tutors and teachers.", "Laissez vos clients réserver des rendez-vous et des cours sur votre site, recevoir des rappels et payer. Pour les salons, les studios et les professeurs."),
    h1: t("Take bookings on your own website", "Prenez des rendez-vous sur votre site"),
    lead: t("People pick a time that is free and pay for it. You see the week at a glance. Bookings are in beta.", "Vos clients choisissent une heure libre et la paient. Vous voyez la semaine d’un coup d’œil. Les réservations sont en version bêta."),
    pictures: [["admin-bookings", t("A week of bookings in the admin, with classes and appointments side by side", "Une semaine de réservations dans l’admin, cours et rendez-vous côte à côte"), 1491, 1224]],
    listTitle: t("For appointments and classes", "Pour les rendez-vous et les cours"),
    list: [
      ["bell", "apr", t("Reminders", "Rappels"), t("By email, and by text at cost.", "Par courriel, et par texto au prix coûtant.")],
      ["shield-check", "lil", t("Missed visits", "Absences"), t("Take a deposit, or keep a card and charge a fee.", "Demandez un dépôt, ou gardez une carte et facturez des frais.")],
      ["users", "sky", t("Classes", "Cours"), t("Places, weekly times and a waiting list.", "Des places, un horaire hebdomadaire et une liste d’attente.")],
      ["gift", "mint", t("Packs and gift cards", "Forfaits et cartes-cadeaux"), t("Sell five visits at once, or a gift.", "Vendez cinq visites à la fois, ou un cadeau.")],
      ["clock", "sky", t("Your team", "Votre équipe"), t("Each person has their own hours, services and rooms.", "Chaque personne a ses heures, ses services et ses salles.")],
      ["video", "apr", t("Video calls", "Appels vidéo"), t("A meeting link in every booking.", "Un lien de rencontre dans chaque réservation.")],
    ],
  }),
  bookshops: ({ t }) => ({
    colour: "lil", type: "", cls: "books",
    title: t("Bookshops and small presses · Colophon", "Librairies et maisons d’édition · Colophon"),
    description: t("Sell books online and at fairs. Authors, ISBNs, formats and what you owe each author, in one place.", "Vendez des livres en ligne et dans les salons. Auteurs, ISBN, formats et redevances au même endroit."),
    h1: t("Sell your books", "Vendez vos livres"),
    lead: t("For presses, bookshops and anyone with a table at the fair. Sell other things beside them if you like.", "Pour les maisons d’édition, les librairies et tous ceux qui ont une table au salon. Vendez aussi autre chose si vous voulez."),
    pictures: [["book-salt-hours", t("In the admin: Salt Hours by Zoe Moss, $20", "Dans l’admin : Salt Hours de Zoe Moss, 20 $"), 560, 816], ["book-paper-weather", t("In the admin: Paper Weather by R. Lane, $18", "Dans l’admin : Paper Weather de R. Lane, 18 $"), 560, 816]],
    listTitle: t("For books", "Pour les livres"),
    list: [
      ["users", "sky", t("Authors", "Auteurs"), t("Each has a page with all of their books.", "Chacun a une page avec tous ses livres.")],
      ["barcode", "apr", t("ISBNs and formats", "ISBN et formats"), t("Paperback, hardcover and ebook, each with its own price.", "Broché, relié et numérique, chacun à son prix.")],
      ["hand-coins", "mint", t("What you owe authors", "Ce que vous devez aux auteurs"), t("Shares and royalties added up from your sales.", "Les parts et les redevances calculées à partir de vos ventes.")],
      ["tent", "lil", t("Book fairs", "Salons du livre"), t("Sell from your phone, even when the signal drops.", "Vendez avec votre téléphone, même sans réseau.")],
      ["store", "sky", t("Shops that stock you", "Les points de vente"), t("What each one holds, sold and owes you.", "Ce que chacun a en stock, a vendu et vous doit.")],
      ["signature", "apr", t("Signed and numbered", "Signés et numérotés"), t("Special editions shown as what they are.", "Des éditions spéciales présentées comme telles.")],
    ],
  }),
  retail: ({ t }) => ({
    colour: "lil", type: "", cls: "shelf",
    title: t("Shops and markets · Colophon", "Magasins et marchés · Colophon"),
    description: t("Sell on your website, over the counter and at the market from one count of stock.", "Vendez sur votre site, en magasin et au marché avec un seul compte de stock."),
    h1: t("Sell online and over the counter", "Vendez en ligne et en magasin"),
    lead: t("One count of stock for your website, your shop and your market table.", "Un seul compte de stock pour votre site, votre magasin et votre table au marché."),
    pictures: [["admin-shelf", t("From the admin: 354 items on the shelf, 71% in stock, 18% running low, 12% with none left", "Dans l’admin : 354 articles, 71 % en stock, 18 % presque épuisés, 12 % épuisés"), 1614, 777], ["admin-check-first", t("From the admin: what to check first, starting with bottled kombucha, none left", "Dans l’admin : ce qu’il faut vérifier d’abord, à commencer par le kombucha, épuisé"), 807, 777]],
    listTitle: t("For shops and markets", "Pour les magasins et les marchés"),
    list: [
      ["smartphone", "mint", t("A till on any screen", "Une caisse sur tout écran"), t("Phone, tablet or computer. It keeps selling when the signal drops.", "Téléphone, tablette ou ordinateur. Elle fonctionne même sans réseau.")],
      ["scan-barcode", "sky", t("Barcodes", "Codes-barres"), t("Scan to sell and to count.", "Numérisez pour vendre et pour compter.")],
      ["ruler", "lil", t("Sizes and colours", "Tailles et couleurs"), t("Each has its own price and its own count.", "Chacune a son prix et son compte.")],
      ["triangle-alert", "apr", t("Running low", "Presque épuisé"), t("See what to order before it is gone.", "Voyez quoi commander avant la rupture.")],
      ["truck", "sky", t("Pickup and delivery", "Cueillette et livraison"), t("Let people collect, or buy a label and print it.", "Laissez les gens passer, ou achetez et imprimez une étiquette.")],
      ["import", "mint", t("Bring your shop with you", "Apportez votre boutique"), t("Move products, photos and customers from your old shop.", "Transférez les produits, les photos et les clients de votre ancienne boutique.")],
    ],
  }),
};

export function kindPage(tools, page) {
  const { t, price, prices, to } = tools;
  const k = KINDS[page](tools);
  const fee = price("fee", prices.feeCents);
  const body = `<div class="stack first"><section class="kind ${k.cls}"><div class="t ${k.colour} words"><h1>${k.h1}</h1><div><p class="lead">${k.lead}</p>${startButton(tools, { type: k.type })}${pausedNote(tools)}</div></div>${k.pictures.map(([name, alt, w, h]) => picture(name, alt, w, h, { cls: "tile", first: true })).join("")}</section>
<section class="t"><h2>${k.listTitle}</h2>${iconList(k.list, "can")}</section>
<div class="two"><section class="t apr go"><h2>${t(`${fee} a month`, `${fee} par mois`)}</h2><p>${t("Plus what your shop costs to run, at the price we pay.", "Plus les frais d’utilisation, au prix que nous payons.")}</p><a class="lk" href="${to("pricing")}">${t("How the bill works", "Comprendre la facture")}</a></section>
<section class="t sky go"><h2>${t("Pick a website", "Choisissez un site")}</h2><p>${t("Start from a design and change any word, colour or photo.", "Partez d’un modèle et changez les mots, les couleurs et les photos.")}</p><a class="lk" href="${to("websites")}">${t("See them all", "Voir tous les modèles")}</a></section></div></div>`;
  return layout(tools, { page, title: k.title, description: k.description, body, type: k.type });
}
