import { answersFor, anyBooked } from "../signup/kinds.js";

// Only translate supplied interface copy. Run once before authentication, form inputs or merchant data are inserted.
export const frenchWords = Object.freeze({
  // Around every screen
  "Start your shop · Colophon": "Créer votre boutique · Colophon",
  "Skip to content": "Aller au contenu",
  "Sign in": "Connexion",
  "Sign out": "Se déconnecter",
  "Start a shop": "Créer une boutique",
  "Back": "Retour",
  "Skip": "Passer",
  "Continue": "Continuer",
  "Close": "Fermer",
  "Try again": "Réessayer",
  "Back to Colophon": "Retour à Colophon",
  "or": "ou",
  // Sign in
  "Start your shop": "Créez votre boutique",
  "Sign in to your shop": "Accédez à votre boutique",
  "Free for 14 days. No card needed.": "Gratuit pendant 14 jours. Aucune carte requise.",
  "Use the email you signed up with.": "Utilisez le courriel de votre inscription.",
  "Save your answers now. Your free trial starts when your shop is made.": "Enregistrez vos réponses maintenant. L’essai gratuit commence à la création de votre boutique.",
  "Continue with Google": "Continuer avec Google",
  "Email": "Courriel",
  "you@example.com": "vous@example.com",
  "Email me a code": "Recevoir un code par courriel",
  "I agree to the": "J’accepte les",
  "terms, privacy policy and data agreement": "conditions, la politique de confidentialité et l’entente sur les données",
  "In short: you're the seller and look after your own taxes, refunds and shipping. Our responsibility is limited. Disagreements go to one arbitrator or small claims court, not a group action.": "En bref : vous êtes le vendeur et vous vous occupez de vos taxes, remboursements et livraisons. Notre responsabilité est limitée. Les différends vont devant un arbitre ou à la cour des petites créances, pas en action collective.",
  "Tick this to carry on.": "Cochez cette case pour continuer.",
  "Change": "Modifier",
  "Where is your shop?": "Où se trouve votre boutique?",
  "Choose a country": "Choisir un pays",
  "Choose where your shop is.": "Choisissez le pays de votre boutique.",
  "Enter your email address.": "Entrez votre adresse courriel.",
  "Your browser blocked the Google window. Type your email to get a code instead.": "Votre navigateur a bloqué la fenêtre Google. Entrez votre courriel pour recevoir un code.",
  "Google sign-in didn't finish. Try again, or use your email.": "La connexion avec Google a échoué. Réessayez ou utilisez votre courriel.",
  // The code
  "Check your email": "Vérifiez vos courriels",
  "We sent a code to": "Nous avons envoyé un code à",
  "6 numbers": "6 chiffres",
  "Code from the email": "Code reçu par courriel",
  "Send a new code": "Envoyer un nouveau code",
  "Use another email": "Utiliser un autre courriel",
  "Enter the six numbers from the email.": "Entrez les six chiffres reçus par courriel.",
  "That code didn't match. Check it, or ask for a new one.": "Ce code ne correspond pas. Vérifiez-le ou demandez un nouveau code.",
  "We've sent a few codes already. Check your inbox and spam, or try again in an hour.": "Plusieurs codes ont déjà été envoyés. Vérifiez votre boîte de réception et vos courriels indésirables ou réessayez dans une heure.",
  "Too many wrong codes. Wait an hour, or continue with Google.": "Trop de codes incorrects. Attendez une heure ou continuez avec Google.",
  // More than one shop
  "Which shop?": "Quelle boutique?",
  "You have more than one with this email.": "Ce courriel est associé à plusieurs boutiques.",
  "Not named yet": "Sans nom",
  "Not started": "À commencer",
  "Being set up": "En préparation",
  "Open": "Ouverte",
  "Setup ran out": "Configuration expirée",
  // What do you sell?
  "What do you sell?": "Que vendez-vous?",
  "Pick everything that fits.": "Choisissez tout ce qui convient.",
  "Clothing": "Vêtements",
  "Homeware": "Articles pour la maison",
  "Food and drink": "Aliments et boissons",
  "Furniture": "Meubles",
  "Books and prints": "Livres et estampes",
  "Hair and beauty": "Coiffure et beauté",
  "Classes": "Cours",
  "Something else": "Autre chose",
  "I sell books, zines or comics": "Je vends des livres, des zines ou des bandes dessinées",
  "What is it?": "De quoi s’agit-il?",
  "Say it in a word or two": "En un mot ou deux",
  "People book a time for it": "On prend rendez-vous pour cela",
  "I already sell online": "Je vends déjà en ligne",
  // Bringing an old shop
  "Where do you sell now?": "Où vendez-vous maintenant?",
  "We read your names, prices, photos and stock. Your old shop stays as it is.": "Nous lisons les noms, les prix, les photos et les stocks. Votre boutique actuelle ne change pas.",
  "yourshop.com": "votreboutique.com",
  "Address of your shop": "Adresse de votre boutique",
  "Or another way": "Ou une autre façon",
  "I have a file": "J’ai un fichier",
  "I sell on a marketplace": "Je vends sur une place de marché",
  "Choose the file": "Choisir le fichier",
  "Find my products": "Trouver mes produits",
  "A CSV file with your products in it, up to 5 MB.": "Un fichier CSV contenant vos produits, de 5 Mo au maximum.",
  "Marketplaces don't let other sites read your shop. Download your listings file there and choose it here.": "Les places de marché ne nous laissent pas lire votre boutique. Téléchargez-y le fichier de vos annonces, puis choisissez-le ici.",
  "Carry on for now. Inside your shop you can add products one at a time, paste a list or bring a file.": "Continuez pour l’instant. Dans votre boutique, vous pourrez ajouter des produits un à un, coller une liste ou importer un fichier.",
  "Type your shop's web address, like yourshop.com.": "Entrez l’adresse Web de votre boutique, comme votreboutique.com.",
  "Type your old shop's web address, like yourshop.com.": "Entrez l’adresse Web de votre boutique, comme votreboutique.com.",
  "We couldn't read the products at that address. Download the product file from your old shop instead, and choose it here.": "Impossible de lire les produits à cette adresse. Téléchargez plutôt le fichier de produits de votre boutique et choisissez-le ici.",
  "We couldn't reach that address. Check it and try again, or choose your old shop's product file instead.": "Impossible de joindre cette adresse. Vérifiez-la et réessayez, ou choisissez le fichier de produits de votre boutique.",
  "Big marketplaces don't let other sites read your shop. Download your listings file there and choose it here instead.": "Les places de marché ne nous laissent pas lire votre boutique. Téléchargez-y le fichier de vos annonces, puis choisissez-le ici.",
  "Looking…": "Recherche…",
  "Reading…": "Lecture…",
  "Choose a CSV file. In a spreadsheet, use Save as or Download, then CSV.": "Choisissez un fichier CSV. Dans une feuille de calcul, utilisez Enregistrer sous ou Télécharger, puis CSV.",
  "That file is over 5 MB. Bring it in from inside your shop, in smaller files.": "Ce fichier dépasse 5 Mo. Importez-le depuis votre boutique, en fichiers plus petits.",
  "That file has over 2,000 lines. Bring it in from inside your shop, in smaller files.": "Ce fichier compte plus de 2 000 lignes. Importez-le depuis votre boutique, en fichiers plus petits.",
  "There are no products in that file. Choose another one.": "Ce fichier ne contient aucun produit. Choisissez-en un autre.",
  "Untick anything you want to leave behind.": "Décochez ce que vous ne voulez pas apporter.",
  "Bring these": "Apporter ces produits",
  "Bringing them…": "Importation…",
  "Your products couldn't be sent. Try again.": "L’envoi de vos produits a échoué. Réessayez.",
  // Its name
  "What's your shop called?": "Comment s’appelle votre boutique?",
  "You can change it any time.": "Vous pourrez changer le nom en tout temps.",
  "Shop name": "Nom de la boutique",
  "Decide later": "Décider plus tard",
  "Go to my shop": "Aller à ma boutique",
  "Save my answers": "Enregistrer mes réponses",
  "One moment…": "Un instant…",
  // The shop is made
  "Making your shop": "Création de votre boutique",
  "About a minute. You can close this page: we'll email you the way in.": "Environ une minute. Vous pouvez fermer cette page : nous vous enverrons le lien par courriel.",
  "It's next in line. You can close this page: we'll email you the way in.": "C’est bientôt votre tour. Vous pouvez fermer cette page : nous vous enverrons le lien par courriel.",
  "Your shop is ready": "Votre boutique est prête",
  "Taking you in.": "Nous vous y amenons.",
  "Your shop is saved": "Votre boutique est enregistrée",
  "Securing your web address": "Sécurisation de votre adresse Web",
  "It's built. We'll email you the moment it opens.": "Elle est créée. Nous vous écrirons dès son ouverture.",
  "Your shop is taking a while": "La création prend plus de temps que prévu",
  "Your web address": "Votre adresse Web",
  "Your store": "Votre boutique",
  "Your stockroom": "Votre gestion des stocks",
  "Done": "Terminé",
  "Working…": "En cours…",
  "Waiting": "En attente",
  "Trying again…": "Nouvelle tentative…",
  // Not yet
  "We'll save your place": "Nous gardons votre place",
  "New shops open in small groups. We'll email you when it's your turn.": "Les boutiques ouvrent par petits groupes. Nous vous écrirons quand ce sera votre tour.",
  "Your email": "Votre courriel",
  "I have an invite": "J’ai une invitation",
  "Save my place": "Garder ma place",
  "Saving…": "Enregistrement…",
  "Sending…": "Envoi…",
  "Checking…": "Vérification…",
  "Your place is saved": "Votre place est réservée",
  "We'll email you when it's your turn. You can close this page.": "Nous vous écrirons quand ce sera votre tour. Vous pouvez fermer cette page.",
  "Your answers are saved too. We'll email you when it's your turn.": "Vos réponses sont aussi enregistrées. Nous vous écrirons quand ce sera votre tour.",
  "We'll email you the day we open in": "Nous vous écrirons dès l’ouverture de Colophon dans votre pays :",
  "your country": "votre pays",
  ". For now it's": ". Pour l’instant, il est offert ici :",
  "Canada and the United States": "Canada et États-Unis",
  "Change my country": "Changer de pays",
  "Your answers are saved": "Vos réponses sont enregistrées",
  "New shops can't be made right now. Your free trial hasn't started, so you lose no days.": "La création de boutiques est suspendue. Votre essai gratuit n’a pas commencé : vous ne perdez aucun jour.",
  "Sign in with": "Connectez-vous avec",
  "to carry on.": "pour continuer.",
  "Keep setting up": "Poursuivre la configuration",
  "your email": "votre courriel",
  "We couldn't reach Colophon. Check your connection and try again.": "Impossible de joindre Colophon. Vérifiez votre connexion et réessayez.",
  "Something went wrong. Try again.": "Une erreur est survenue. Réessayez."
});
export function localizeJoin(doc, url, preferred) {
  const lang = url.searchParams.get("lang");
  const french = lang === "fr" || (lang !== "en" && /^fr\b/i.test(preferred));
  const toggle = doc.querySelector("#join-language");
  url.searchParams.set("lang", french ? "en" : "fr");
  toggle.href = url.href;
  if (!french) return false;
  toggle.textContent = "English";
  toggle.lang = "en";
  doc.documentElement.lang = "fr-CA";
  doc.title = frenchWords[doc.title] || doc.title;
  doc.querySelector('meta[name="description"]').content = "Créez une boutique sur Colophon. Essai gratuit, aucune carte requise.";
  const walker = doc.createTreeWalker(doc.body, 4);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const key = node.data.trim();
    if (Object.hasOwn(frenchWords, key)) node.data = node.data.replace(key, frenchWords[key]);
  }
  for (const name of ["aria-label", "placeholder"]) for (const node of doc.querySelectorAll(`[${name}]`)) {
    const key = node.getAttribute(name);
    if (Object.hasOwn(frenchWords, key)) node.setAttribute(name, frenchWords[key]);
  }
  for (const link of doc.querySelectorAll('a[href="/"]')) link.href = "/fr/";
  // Quebec: the French words come first, with the English a step away.
  const terms = doc.querySelector("#terms-link"), other = doc.querySelector("#terms-other");
  if (terms && other) {
    terms.setAttribute("href", "../terms/?lang=fr");
    other.setAttribute("href", "../terms/");
    other.textContent = "In English";
    other.lang = other.hreflang = "en";
  }
  return true;
}

/** Explain the current picks, including when the owner returns to a saved answer. */
export function setupGuidance(picks, french) {
  const say = (en, fr) => french ? fr : en;
  if (!picks.length) return {
    hint: say("You can also skip this for now.", "Vous pouvez aussi passer cette étape."),
    next: say("Next, set up your shop", "Ensuite, préparez votre boutique"),
  };
  if (answersFor(picks).sellsProducts) return {
    hint: say("You’ll get a product list and a booking calendar.", "Vous aurez une liste de produits et un calendrier de réservations."),
    next: say("Next, add a product or service", "Ensuite, ajoutez un produit ou un service"),
  };
  if (anyBooked(picks)) return {
    hint: say("You’ll get a booking calendar.", "Vous aurez un calendrier de réservations."),
    next: say("Next, add your first service", "Ensuite, ajoutez votre premier service"),
  };
  if (picks.includes("books")) return {
    hint: say("You can list authors and ISBNs.", "Vous pourrez indiquer les auteurs et les ISBN."),
    next: say("Next, add your first book", "Ensuite, ajoutez votre premier livre"),
  };
  return {
    hint: say("You’ll be able to add products and track stock.", "Vous pourrez ajouter des produits et suivre vos stocks."),
    next: say("Next, add your first product", "Ensuite, ajoutez votre premier produit"),
  };
}
