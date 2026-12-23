// French for the small account pages a shop owner lands on from an email or their admin: Keep your app, Chit Chats,
// Mailchimp and the app permission page. French when the address says ?lang=fr, the person chose French on their account
// page, or their browser is in French; a link at the top switches back and the choice is remembered. Only the interface
// copy listed here is translated, never anything a shop or an app wrote. Messages the server sends stay as written.

const SAVED = "colophon.day.language"; // the same choice as the account page (accounts/app.js)

/** Should this page be in French? ?lang= wins, then the saved choice, then the browser's language. */
export function pageIsFrench({ search = "", saved = "", preferred = "" } = {}) {
  const asked = new URLSearchParams(search).get("lang");
  const choice = asked === "fr" || asked === "en" ? asked : saved === "fr" || saved === "en" ? saved : preferred;
  return /^fr\b/i.test(choice ?? "");
}

/** t("English words", { n: 2 }): the French when the page is French and the words are listed, else the English. */
export const translator = (words, french) => (english, values = {}) => {
  const text = french ? COMMON_FR[english] ?? words[english] ?? english : english;
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all));
};

/**
 * Puts the page in the right language before anything a person or shop typed is on it, adds the switch link, and
 * returns { french, locale, t } for the words the page script writes later.
 */
export function localizePage(words, { doc = document, at = location, preferred = navigator.language, storage, carry = () => at.search } = {}) {
  const store = storage ?? (() => { try { return localStorage; } catch { return null; } })();
  let saved = "";
  try { saved = store?.getItem(SAVED) ?? ""; } catch { /* no storage: the address and browser decide */ }
  const french = pageIsFrench({ search: at.search, saved, preferred });
  const asked = new URLSearchParams(at.search).get("lang");
  if (asked === "fr" || asked === "en") try { store?.setItem(SAVED, asked); } catch { /* this visit only */ }
  const t = translator(words, french);

  const bar = doc.querySelector(".rp-topbar");
  if (bar) {
    const link = doc.createElement("a");
    link.className = "cp-kicker";
    link.id = "page-language";
    link.textContent = french ? "English" : "Français";
    link.lang = link.hreflang = french ? "en" : "fr";
    link.style.cssText = "min-height:44px;display:inline-flex;align-items:center;margin-left:auto";
    // Worked out when pressed: the page may have tidied a used code out of the address since it opened.
    const other = () => {
      const query = new URLSearchParams(carry());
      query.set("lang", french ? "en" : "fr");
      return `${at.pathname}?${query}`;
    };
    link.href = other();
    link.addEventListener("click", (event) => {
      event.preventDefault();
      at.assign(other());
    });
    bar.style.display = "flex";
    bar.style.alignItems = "center";
    bar.style.gap = "16px";
    bar.style.flexWrap = "wrap";
    bar.append(link);
  }
  if (!french) return { french, locale: "en-CA", t };

  const all = { ...words, ...COMMON_FR };
  const swap = (text) => (Object.hasOwn(all, text.trim()) ? text.replace(text.trim(), all[text.trim()]) : text);
  doc.documentElement.lang = "fr-CA";
  doc.title = swap(doc.title);
  const walker = doc.createTreeWalker(doc.body, 4); // text nodes
  while (walker.nextNode()) {
    const node = walker.currentNode;
    node.data = swap(node.data);
  }
  for (const node of doc.querySelectorAll("[title], [aria-label]")) {
    for (const name of ["title", "aria-label"]) if (node.hasAttribute(name)) node.setAttribute(name, swap(node.getAttribute(name)));
  }
  return { french, locale: "fr-CA", t };
}

/** Words every one of these pages shares. */
export const COMMON_FR = Object.freeze({
  "Skip to content": "Aller au contenu",
  "Colophon · Your account": "Colophon · Votre compte",
  "← Back to shop admin": "← Retour à l’administration",
  "Loading…": "Chargement…",
  "Sign in": "Connexion",
  "Continue with Google": "Continuer avec Google",
  "Or get an email sign-in link on your shops page": "Ou recevez un lien de connexion par courriel à partir de la page de vos boutiques",
  "Something's not right": "Un problème est survenu",
  "Try again": "Réessayer",
  "Your shops": "Vos boutiques",
  "Opens soon": "Bientôt disponible",
  "Cancel": "Annuler",
  "Disconnected": "Déconnectée",
  "Connect again": "Reconnecter",
  "Disconnect": "Déconnecter",
  "Connected": "Connectée",
  "Connected.": "Connectée.",
  "Something went wrong.": "Une erreur est survenue.",
  "We couldn't reach Colophon. Check your connection and try again.": "Impossible de joindre Colophon. Vérifiez votre connexion et réessayez.",
  "Google sign-in didn't finish. Try again, or use an email link from your shops page.": "La connexion avec Google n’a pas abouti. Réessayez ou utilisez un lien reçu par courriel à partir de la page de vos boutiques.",
});

export const KEEP_FR = Object.freeze({
  "Keep your app · Colophon": "Conserver votre application · Colophon",
  "Your plan": "Votre forfait",
  "Keep your app": "Conserver votre application",
  "When you changed your plan, you left out an app. It stays open until the end of the month you've paid for, then closes. Keep it, and your plan goes back to what it was, at the same price as before.": "En changeant de forfait, vous avez retiré une application. Elle reste ouverte jusqu’à la fin du mois payé, puis se ferme. Conservez-la et votre forfait redevient ce qu’il était, au même prix qu’avant.",
  "Keep it": "La conserver",
  "See your plan": "Voir votre forfait",
  "Keeping it…": "Un instant…",
  "This link is missing a part. Sign in and open Plan & billing to keep it.": "Il manque une partie à ce lien. Connectez-vous et ouvrez Forfait et facturation pour la conserver.",
  "Kept. Nothing closes, and your plan is back to what it was. We've emailed you the details.": "C’est fait. Rien ne se ferme et votre forfait est redevenu ce qu’il était. Les détails vous ont été envoyés par courriel.",
});

export const CHITCHATS_FR = Object.freeze({
  "Chit Chats · Colophon": "Chit Chats · Colophon",
  "Shipping app": "Application d’expédition",
  "Paid orders go to Chit Chats for cheap postage. Tracking comes back to each order.": "Les commandes payées sont envoyées à Chit Chats pour un affranchissement à bas prix. Le suivi revient sur chaque commande.",
  "Chit Chats isn't ready on Colophon yet. Check back soon.": "Chit Chats n’est pas encore offert dans Colophon. Revenez bientôt.",
  "Your Chit Chats account": "Votre compte Chit Chats",
  "Client ID": "Identifiant client",
  "Access token": "Jeton d’accès",
  "Both are in Chit Chats under Settings › Developer.": "Vous trouverez les deux dans Chit Chats, sous Settings › Developer.",
  "No account yet?": "Pas encore de compte ?",
  "Your usual parcel": "Votre colis habituel",
  "Grams": "Grammes",
  "Length cm": "Longueur (cm)",
  "Width cm": "Largeur (cm)",
  "Height cm": "Hauteur (cm)",
  "Change any order's parcel in Chit Chats before you buy postage.": "Vous pouvez modifier le colis d’une commande dans Chit Chats avant d’acheter l’affranchissement.",
  "Connect Chit Chats": "Connecter Chit Chats",
  "Save": "Enregistrer",
  "Paid orders show in Chit Chats, ready for postage.": "Les commandes payées apparaissent dans Chit Chats, prêtes à affranchir.",
  "Once a parcel is on its way, the order is marked sent and the customer gets tracking.": "Quand un colis est en route, la commande est marquée comme expédiée et le client reçoit le suivi.",
  "Email me when an order waits 3 days or Chit Chats refuses one": "M’écrire quand une commande attend depuis 3 jours ou que Chit Chats en refuse une",
  "Open Chit Chats": "Ouvrir Chit Chats",
  "Change details": "Modifier les renseignements",
  "New orders no longer go to Chit Chats. Orders already there stay.": "Les nouvelles commandes ne sont plus envoyées à Chit Chats. Celles qui y sont déjà restent.",
  "Remove it any time in Settings › Apps.": "Retirez-la à tout moment dans Paramètres › Applications.",
  "Open Chit Chats from Settings › Apps in your shop.": "Ouvrez Chit Chats à partir de Paramètres › Applications dans votre boutique.",
  "1 order is waiting for postage.": "1 commande attend son affranchissement.",
  "{n} orders are waiting for postage.": "{n} commandes attendent leur affranchissement.",
  "Client {id}": "Client {id}",
  "Chit Chats stopped accepting your details{why}. Press Change details to enter them again.": "Chit Chats n’accepte plus vos renseignements{why}. Appuyez sur Modifier les renseignements pour les saisir de nouveau.",
  "Checking with Chit Chats…": "Vérification auprès de Chit Chats…",
  "We'll email you when an order needs you.": "Nous vous écrirons quand une commande aura besoin de vous.",
  "No more emails about waiting orders.": "Plus de courriels sur les commandes en attente.",
  "Disconnect Chit Chats?": "Déconnecter Chit Chats ?",
  "New orders stop going there. Orders already there stay.": "Les nouvelles commandes n’y seront plus envoyées. Celles qui y sont déjà restent.",
});

export const MAILCHIMP_FR = Object.freeze({
  "Mailchimp · Colophon": "Mailchimp · Colophon",
  "Email marketing app": "Application de marketing par courriel",
  "Your newsletter readers in your Mailchimp audience. Unsubscribes stay in step both ways.": "Les abonnés à votre infolettre dans votre audience Mailchimp. Les désabonnements sont synchronisés dans les deux sens.",
  "Mailchimp isn't ready on Colophon yet. Check back soon.": "Mailchimp n’est pas encore offert dans Colophon. Revenez bientôt.",
  "Off to Mailchimp": "Direction Mailchimp",
  "Sign in to Mailchimp and press Allow. You'll come straight back here.": "Connectez-vous à Mailchimp et appuyez sur Allow. Vous reviendrez directement ici.",
  "One more step": "Encore une étape",
  "Sign in to Mailchimp and press Allow, so Colophon can add your readers to your audience.": "Connectez-vous à Mailchimp et appuyez sur Allow pour que Colophon ajoute vos abonnés à votre audience.",
  "No Mailchimp account yet?": "Pas encore de compte Mailchimp ?",
  "It's free to start.": "C’est gratuit pour commencer.",
  "Connect Mailchimp": "Connecter Mailchimp",
  "Which audience?": "Quelle audience ?",
  "Your Mailchimp audiences": "Vos audiences Mailchimp",
  "Readers are added here from now on.": "Les abonnés y seront désormais ajoutés.",
  "Use this audience": "Utiliser cette audience",
  "Readers added": "Abonnés ajoutés",
  "Last updated": "Dernière mise à jour",
  "Soon": "Bientôt",
  "New readers are added every 15 minutes, tagged \"Shop newsletter\".": "Les nouveaux abonnés sont ajoutés toutes les 15 minutes avec l’étiquette « Shop newsletter ».",
  "Buyers on your list are tagged \"Customer\" and with what they bought.": "Les acheteurs de votre liste reçoivent l’étiquette « Customer » et une étiquette selon leurs achats.",
  "Unsubscribe in either place and it counts in both.": "Un désabonnement d’un côté compte des deux côtés.",
  "Connect Mailchimp again": "Reconnecter Mailchimp",
  "Open Mailchimp": "Ouvrir Mailchimp",
  "Change audience": "Changer d’audience",
  "New readers no longer go to Mailchimp. Everyone already there stays.": "Les nouveaux abonnés ne sont plus envoyés à Mailchimp. Ceux qui y sont déjà restent.",
  "Only people who said yes to your newsletter are sent. Remove it any time in Settings › Apps.": "Seules les personnes qui ont accepté de recevoir votre infolettre sont envoyées. Retirez l’application à tout moment dans Paramètres › Applications.",
  "Untitled audience": "Audience sans nom",
  "1 person": "1 personne",
  "{n} people": "{n} personnes",
  "Switching starts the new audience with everyone on your list.": "En changeant, la nouvelle audience commence avec toutes les personnes de votre liste.",
  "Just now": "À l’instant",
  "Within 15 minutes": "D’ici 15 minutes",
  "Open Mailchimp from Settings › Apps in your shop.": "Ouvrez Mailchimp à partir de Paramètres › Applications dans votre boutique.",
  "Mailchimp didn't connect. Press Connect Mailchimp to try again.": "La connexion à Mailchimp a échoué. Appuyez sur Connecter Mailchimp pour réessayer.",
  "Pick an audience.": "Choisissez une audience.",
  "Saving…": "Enregistrement…",
  "Saved. Your readers are on their way.": "Enregistré. Vos abonnés sont en route.",
  "Disconnect Mailchimp?": "Déconnecter Mailchimp ?",
  "New readers stop going there. Everyone already there stays.": "Les nouveaux abonnés n’y seront plus envoyés. Ceux qui y sont déjà restent.",
});

/** accounts/connect-ai.html, and what services/helper/ownAi.js answers there. */
export const CONNECT_AI_FR = Object.freeze({
  "Connect your AI · Colophon": "Connecter votre IA · Colophon",
  "Connect {app} · Colophon": "Connecter {app} · Colophon",
  "Connect your AI": "Connecter votre IA",
  "Connect {app}": "Connecter {app}",
  "Your shop": "Votre boutique",
  "It looks and prepares. You say yes in your shop.": "Elle regarde et prépare. Vous dites oui dans votre boutique.",
  "We couldn't connect it": "Impossible de la connecter",
  "Which shop?": "Quelle boutique ?",
  "Next": "Suivant",
  "It can": "Elle pourra",
  "It can't": "Elle ne pourra pas",
  "See your products, prices and stock": "Voir vos produits, vos prix et votre stock",
  "See how much you sold, as numbers": "Voir combien vous avez vendu, en chiffres",
  "Prepare changes that wait for your yes in the Helper": "Préparer des changements qui attendent votre oui dans l’Assistant",
  "See your customers, their orders or their messages": "Voir vos clients, leurs commandes ou leurs messages",
  "Change anything by itself, refund, charge or delete": "Changer quoi que ce soit seule, rembourser, facturer ou supprimer",
  "Connect": "Connecter",
  "Check again": "Vérifier de nouveau",
  "Only press Connect if you just started this in your AI. Disconnect any time in the Helper's settings.": "Appuyez sur Connecter seulement si vous venez de le demander dans votre IA. Déconnectez-la à tout moment dans les paramètres de l’Assistant.",
  "Connects {app} on this computer.": "Connecte {app} sur cet ordinateur.",
  "Takes you back to {site}.": "Vous ramène à {site}.",
  "Connecting…": "Connexion en cours…",
  "Connected. Taking you back…": "Connectée. Retour en cours…",
  "This link is missing something. Go back to your AI and connect again.": "Il manque une partie à ce lien. Retournez à votre IA et connectez-la de nouveau.",
  "Only a shop's owner can connect an AI. Ask your shop's owner to do it.": "Seul le propriétaire d’une boutique peut connecter une IA. Demandez-lui de le faire.",
  "Only the shop's owner can connect an AI.": "Seul le propriétaire de la boutique peut connecter une IA.",
  "We don't know the app that sent you here, so we stopped.": "Nous ne connaissons pas l’application qui vous a envoyé ici, alors nous avons arrêté.",
  "The shop helper isn't open for this shop yet.": "L’Assistant n’est pas encore offert à cette boutique.",
  "This shop is paused or has a bill to pay first.": "Cette boutique est en pause ou a d’abord une facture à payer.",
  "Turn on the Helper in this shop first. You'll find it in the shop's menu.": "Activez d’abord l’Assistant dans cette boutique. Il se trouve dans le menu de la boutique.",
});
export const INSTALL_FR = Object.freeze({
  "Add an app · Colophon": "Ajouter une application · Colophon",
  "Add {app} · Colophon": "Ajouter {app} · Colophon",
  "Add an app": "Ajouter une application",
  "Add {app}": "Ajouter {app}",
  "Not on the store yet: only you can try it.": "Pas encore dans la boutique d’applications : vous seul pouvez l’essayer.",
  "Testing": "À l’essai",
  "Added": "Ajoutée",
  "Loading the app…": "Chargement de l’application…",
  "We couldn't open this app": "Impossible d’ouvrir cette application",
  "Which shop?": "Quelle boutique ?",
  "Next": "Suivant",
  "It can": "Elle pourra",
  "Only the shop's owner can add apps.": "Seul le propriétaire de la boutique peut ajouter des applications.",
  "Add app": "Ajouter l’application",
  "Update access": "Mettre à jour l’accès",
  "Remove it any time in Settings › Apps.": "Retirez-la à tout moment dans Paramètres › Applications.",
  "Help": "Aide",
  "Personal details": "Renseignements personnels",
  "Your shop": "Votre boutique",
  "Adding…": "Ajout en cours…",
  "Added. Taking you back to the app…": "Ajoutée. Retour à l’application…",
  "This link is missing something. Go back to the app and press Install again.": "Il manque une partie à ce lien. Retournez à l’application et appuyez de nouveau sur Install.",
  "Only a shop's owner can add apps. Ask your shop's owner to connect it.": "Seul le propriétaire d’une boutique peut ajouter des applications. Demandez-lui de la connecter.",
  "See your shop's name, address and currency": "Voir le nom, l’adresse et la devise de votre boutique",
  "See your products, prices and photos": "Voir vos produits, vos prix et vos photos",
  "Add and change your products, prices and photos": "Ajouter et modifier vos produits, vos prix et vos photos",
  "See how many of each product you have": "Voir vos quantités en stock",
  "Change how many of each product you have": "Modifier vos quantités en stock",
  "See your orders, what was in them and where they ship to": "Voir vos commandes, leur contenu et leur adresse de livraison",
  "Add tracking and mark orders as sent": "Ajouter le suivi et marquer des commandes comme expédiées",
  "See your customers' names, emails and addresses": "Voir les noms, courriels et adresses de vos clients",
  "Add and change your customers' details": "Ajouter et modifier les renseignements de vos clients",
  "See your discount codes": "Voir vos codes de réduction",
  "Make and change discount codes": "Créer et modifier des codes de réduction",
  "See your website's pages and blog posts": "Voir les pages et les billets de blogue de votre site",
  "Add and change your website's pages and blog posts": "Ajouter et modifier les pages et les billets de blogue de votre site",
});
