// The trust page in French, for Quebec (/trust/?lang=fr). Same ids as trust.js, which holds the proof for each promise;
// trust.test.js fails when one language says something the other doesn't.
import { BACKUP_KEEP_DAYS, SHUTDOWN_NOTICE_DAYS } from "../terms/terms.js";

export const PAGE_FR = Object.freeze({
  title: "Pouvez-vous nous confier votre boutique?",
  lede: "Où sont vos données, qui peut les voir, qui d'autre les traite, et ce qui arrive si Colophon ferme un jour. Des réponses courtes, en mots simples.",
  other: "Read in English",
  running: "Comment nous gardons les boutiques ouvertes",
  runningLede: "Ce que nous faisons pour que votre boutique continue de vendre, et ce qui se passe quand quelque chose brise. Voyez-le en direct sur la",
  statusLink: "page d'état",
  companies: "Qui d'autre traite vos données",
  companiesLede: "Ce sont tous. Si cette liste change, nous vous le disons d'abord.",
  ask: "Posez-nous vos questions",
  askLede: "Pour toute question sur vos données, écrivez à",
  askEnd: "Une personne vous répondra.",
});

export const PROMISES_FR = Object.freeze({
  "own-copy": ["Votre boutique est séparée de toutes les autres", "Les produits, les commandes et les clients de chaque boutique sont dans un espace bien à part. Ils ne sont jamais mêlés à ceux d'une autre boutique, et personne d'une autre boutique ne peut y accéder."],
  canada: ["Votre boutique est conservée surtout au Canada", "Les commandes, les clients et les photos de chaque boutique sont gardés à Montréal. Les renseignements de connexion et certains dossiers d'inventaire sont gardés aux États-Unis. Certaines entreprises qui nous aident, comme celles qui envoient les courriels ou font fonctionner l'IA, travaillent aux États-Unis ou dans d'autres pays. Elles reçoivent seulement ce que leur tâche demande."],
  cards: ["Nous ne voyons jamais les numéros de carte de vos clients", "Les données de carte vont directement à l'entreprise de paiement. Colophon ne les reçoit pas et ne les garde pas."],
  backups: ["Votre boutique est sauvegardée chaque nuit", `Une copie de votre boutique est enregistrée chaque nuit et gardée ${BACKUP_KEEP_DAYS} jours. Une fois par mois, nous en restaurons une dans une copie d'essai pour prouver que ça marche, puis nous l'effaçons.`],
  "keep-times": ["Nous ne gardons pas les dossiers plus longtemps qu'il le faut", "Les vieux journaux et demandes sont effacés selon un calendrier. Les commandes et les factures sont gardées au moins six ans, parce que l'impôt peut les demander."],
  "sales-count": ["Nous comptons vos commandes, jamais vos clients", "Nous voyons le nombre de commandes de votre boutique, le montant de chaque paiement par carte et deux totaux pour la journée, pour pouvoir offrir notre aide quand une boutique ralentit. Qui a acheté et quoi n'en fait jamais partie."],
  "staff-sign-in": ["Seule notre équipe peut regarder dans une boutique", "Elle regarde pour vous aider, régler un problème, ou vérifier qu'une boutique est sûre et respecte les règles. Elle se reconnecte avec Google toutes les 12 heures, et changer quoi que ce soit demande d'abord votre accord. Chaque visite est inscrite au journal de votre boutique."],
  closing: ["Si Colophon ferme un jour, vous avez une porte de sortie", `Vous recevez au moins ${SHUTDOWN_NOTICE_DAYS} jours de préavis, votre boutique continue de fonctionner entre-temps, vous pouvez télécharger tous vos produits, commandes et clients, et vous pouvez prendre en main votre propre copie de la boutique.`],
});

export const RUNNING_FR = Object.freeze({
  target: ["Nous visons 99,5 % du temps", "C'est notre objectif chaque mois. La page d'état montre comment nous faisons et chaque problème passé, avec une courte note sur ce qui est arrivé."],
  checks: ["Chaque boutique est vérifiée toutes les 15 minutes", "Nous vérifions vos pages, votre caisse, vos paiements et la sauvegarde de la nuit. Une vérification ratée prévient une personne par courriel."],
  updates: ["Les mises à jour vont d'abord à notre boutique d'essai", "Une nouvelle version arrive dans notre boutique d'essai avant la vôtre. Si des boutiques ont des ennuis juste après, les mises à jour s'arrêtent d'elles-mêmes jusqu'à ce qu'une personne regarde."],
  outages: ["Quand quelque chose brise, nous vous le disons", "Si un problème touche votre boutique, vous recevez un courriel quand nous commençons la réparation et un autre quand c'est réglé. La page d'état dit la même chose."],
  "paid-orders": ["Aucune commande payée ne passe entre les mailles", "Si une carte est débitée mais que la commande ne s'est pas terminée, votre boutique vous écrit dans les 15 minutes, et nous revérifions chaque boutique chaque jour."],
  "bring-back": ["Vous pouvez récupérer les choses vous-même", "Des produits, des clients ou des commandes effacés par erreur? Choisissez une nuit dans les sauvegardes et ramenez-les. Rien de ce que vous avez ajouté depuis n'est enlevé."],
});

export const COMPANIES_FR = Object.freeze({
  Google: ["Google", "Le site, les dossiers et les photos de votre boutique, gardés à Montréal. Les renseignements de connexion et certains dossiers d'inventaire, gardés aux États-Unis."],
  "Stripe": ["Stripe", "Les paiements par carte de vos clients, dans votre propre compte Stripe. Colophon ne détient pas votre argent."],
  "Google's AI service (only while AI is on for your shop)": ["Le service d'IA de Google (seulement quand l'IA est activée pour votre boutique)", "Votre question à l'Assistant et ce que la tâche demande, comme un produit, une photo, un reçu ou un message à répondre. Jamais utilisés pour entraîner une IA."],
  "Our email sender": ["Notre service de courriel", "Les courriels de commande et de compte envoyés au nom de votre boutique : l'adresse du destinataire et le message."],
  "Twilio (only if you turn on text reminders)": ["Twilio (seulement si vous activez les rappels par texto)", "Le numéro de cellulaire du client et le texte du rappel."],
  "Shippo (only if you turn on shipping labels)": ["Shippo (seulement si vous activez les étiquettes d'envoi)", "L'adresse de livraison de la commande expédiée."],
  "Chit Chats (only if you turn on Chit Chats shipping)": ["Chit Chats (seulement si vous activez l'envoi par Chit Chats)", "Le nom du destinataire, l'adresse de livraison et les détails du colis."],
  "Plaid (only if you turn on bank feed)": ["Plaid (seulement si vous activez le flux bancaire)", "Les transactions bancaires en lecture seule que vous choisissez de relier pour la tenue de livres."],
  "Intuit QuickBooks (only if you turn on bookkeeping sync)": ["Intuit QuickBooks (seulement si vous activez la synchronisation comptable)", "Les ventes du jour, les remboursements, les frais de carte et les totaux versés."],
  "Mailchimp (only if you connect it)": ["Mailchimp (seulement si vous le connectez)", "Les adresses courriel des abonnés, les désabonnements et ce que ces abonnés ont acheté."],
  "Klaviyo or MailerLite (only if you connect one)": ["Klaviyo ou MailerLite (seulement si vous en connectez un)", "Les adresses courriel des abonnés et les désabonnements. Klaviyo reçoit aussi ce que ces abonnés ont acheté."],
  "Stallion Express (only if you connect it)": ["Stallion Express (seulement si vous le connectez)", "Le nom, l'adresse et les articles des commandes que vous expédiez."],
  "Make, or another app you choose (only if you connect one)": ["Make, ou une autre application de votre choix (seulement si vous en connectez une)", "Vos commandes, avec le nom, les coordonnées et l'adresse du client."],
  "Discord or Slack (only if you connect one)": ["Discord ou Slack (seulement si vous en connectez un)", "Le numéro, les articles et le total de chaque commande. Jamais les coordonnées de vos clients."],
  "tawk.to (only if you add live chat)": ["tawk.to (seulement si vous ajoutez le clavardage)", "La page que regarde un visiteur et ce qu'il écrit, une fois qu'il a accepté les témoins."],
  "Meta, Pinterest or TikTok (only if you turn on social channels)": ["Meta, Pinterest ou TikTok (seulement si vous activez les réseaux sociaux)", "Votre catalogue public et les publications que vous choisissez."],
  "Zapier (only if you connect Zapier)": ["Zapier (seulement si vous reliez Zapier)", "Vos commandes, avec le nom, les coordonnées et l'adresse du client, pour les étapes que vous y configurez."],
});
