// La version française des conditions (Julian, 3 novembre 2026, « also for Quebec »). La Charte de la langue française
// demande qu'un contrat d'adhésion offert à une entreprise du Québec soit d'abord remis en français : la page des
// conditions s'ouvre en français pour le Québec (?lang=fr) et l'inscription montre le lien français en premier.
//
// Mêmes parties, même nombre de paragraphes et même version que terms.js (terms.test.js le vérifie) : changer un mot
// ici ou là-bas, c'est une nouvelle TERMS_VERSION.
import {
  BACKUP_KEEP_DAYS, CHANGE_NOTICE_DAYS, DOWNLOAD_DAYS, OPERATOR_NAME, PAUSED_DAYS, PRIVACY_CONTACT, REPORT_CONTACT,
  SHUTDOWN_NOTICE_DAYS,
} from "./terms.js";

/** L'adresse de l'entreprise, écrite à la française. */
export const OPERATOR_ADDRESS_FR = "456, avenue Montrose, Toronto (Ontario) M6G 3H1, Canada";
export const GOVERNING_LAW_FR = "la province de l'Ontario et les lois du Canada qui s'y appliquent";

/** Les entreprises qui nous aident, dans le même ordre que HELPERS. */
export const HELPERS_FR = Object.freeze([
  "Google Cloud et Google Workspace : gardent chaque boutique en ligne, conservent ses renseignements, gèrent la connexion et envoient les courriels de votre boutique et les nôtres. Travaillent depuis le Canada (Montréal). La connexion, certains dossiers d'inventaire, le courriel et quelques autres services sont aux États-Unis.",
  "Le service d'IA de Google : fait fonctionner l'Assistant et les outils de rédaction, seulement quand l'IA est activée pour votre boutique. Voit la question et ce que la tâche demande. Travaille depuis les centres de données de Google dans le monde.",
  "Stripe : reçoit les paiements par carte pour votre boutique et pour votre forfait Colophon. Travaille depuis les États-Unis et le Canada.",
  "Twilio : envoie les rappels de réservation par texto, seulement pour les boutiques et les clients qui les activent. Voit le numéro de cellulaire et le message. Travaille depuis les États-Unis.",
  "Shippo et Postes Canada : tarifs et étiquettes d'expédition, seulement si vous les activez. Voient l'adresse et le colis. Travaillent depuis les États-Unis et le Canada.",
  "Plaid : apporte vos transactions bancaires pour la tenue de livres, seulement si vous reliez votre banque. Travaille depuis les États-Unis.",
]);

/** Les titres de la page elle-même. */
export const PAGE_FR = Object.freeze({
  title: "Nos engagements",
  lede: "Ce que nous promettons à votre boutique, ce que nous faisons de vos données et ce qui arrive à votre boutique si Colophon ferme un jour. Le tout sur une page, en mots simples.",
  version: "Quand ce texte change, la version change, et nous vous écrivons avant que les nouveaux mots s'appliquent.",
  contents: "Sur cette page",
  other: "Read in English",
});

/** @type {readonly import("./terms.js").Section[]} */
export const SECTIONS_FR = Object.freeze([
  {
    id: "terms",
    title: "Conditions d'utilisation",
    paragraphs: [
      `Ces conditions vous lient à ${OPERATOR_NAME}, l'entreprise qui exploite Colophon, au ${OPERATOR_ADDRESS_FR}. « Vous » désigne l'entreprise à qui appartient la boutique. La personne qui accepte, à l'inscription ou dans l'administration, le fait au nom de cette entreprise.`,
      "Aucune boutique ne commence sur Colophon avant que son propriétaire accepte ces conditions, la politique de confidentialité et l'entente sur les données de cette page. Nous gardons la trace de qui a accepté, quand, et quels mots.",
      "La personne qui accepte confirme avoir au moins 18 ans et le droit de signer pour l'entreprise. Elle confirme que ses renseignements sont exacts, et les tient à jour.",
      "Colophon donne à votre entreprise un seul forfait qui comprend tout : un site web, une réserve, les réservations et toutes les façons de vendre. Le service est fait pour les entreprises du Canada et des États-Unis, pas pour des personnes qui achètent pour elles-mêmes.",
      "Votre boutique est votre propre affaire. Votre entreprise est le vendeur auprès de vos clients, fixe ses prix et ses politiques, et respecte les lois sur la vente, la vie privée et les taxes des endroits où elle vend.",
      "Vous êtes responsable de ce que vous vendez et des textes et images de votre boutique. N'utilisez pas Colophon pour vendre quoi que ce soit d'illégal là où vous êtes ou là où sont vos acheteurs.",
      "En ouvrant votre boutique, vous confirmez avoir le droit de vendre ce que vous y affichez. Vous confirmez aussi que vous vous occupez vous-même de vos taxes de vente, remboursements et expéditions.",
      "Une nouvelle boutique commence avec des textes, des photos et des produits d'exemple, pour montrer à quoi elle peut ressembler. Modifiez-les ou retirez-les avant d'ouvrir : ce qui reste dans votre boutique relève de vous.",
      "Les paiements par carte de vos clients vont directement dans le compte Stripe de votre entreprise. Colophon ne détient jamais votre argent, et les conditions de Stripe régissent votre compte chez elle.",
      "Certaines façons de vendre ont leurs propres règles : abonnements et autres paiements répétés, réservations, cours et événements, locations et dépôts, dons, et téléchargements numériques. Votre entreprise fixe ces conditions, les montre avant qu'un acheteur paie et respecte les lois qui s'appliquent.",
      "Quand vous apportez des clients, des commandes ou une liste d'infolettre d'ailleurs, vous confirmez en avoir le droit, et que les personnes de la liste ont accepté d'avoir de vos nouvelles.",
      "Quand vous nous demandez de lire une ancienne boutique ou un ancien site, ou d'en apporter les produits, les textes ou les images ici, vous confirmez qu'ils sont à vous ou que vous en avez la permission.",
      "Si votre boutique envoie des rappels de réservation par texto, elle ne les envoie qu'aux clients qui les ont demandés, et un client peut les arrêter en tout temps en répondant STOP.",
      "Les courriels et textos de marketing de votre boutique respectent les lois anti-pourriel des endroits où sont vos clients : envoyez-les seulement avec permission, avec un moyen de les arrêter. Votre entreprise répond de ce qu'elle envoie.",
      "Vos produits, vos textes et vos images restent à vous. Vous nous permettez de les copier et de les montrer seulement pour faire fonctionner votre boutique, et cela prend fin quand elle est supprimée.",
      "Le logiciel, les modèles de départ, les photos d'exemple et l'apparence de Colophon restent à nous. Utilisez-les seulement pour votre propre boutique sur Colophon. Ne copiez pas, ne revendez pas et ne démontez pas le logiciel.",
      "L'Assistant et les outils de rédaction utilisent l'IA, et l'IA fait des erreurs. Vérifiez ce qu'ils écrivent, proposent ou calculent avant de vous y fier. Un changement que vous approuvez, ou que vous laissez l'Assistant faire pour vous, est votre changement.",
      "Nous n'utilisons pas les textes de votre boutique pour entraîner une IA, et l'entreprise qui fait tourner l'IA non plus. Les idées que vous nous envoyez, nous pouvons les utiliser librement.",
      "Si vous reliez votre propre assistant IA, il peut voir et faire ce que vous lui permettez. Les conditions de cette entreprise régissent ce qu'elle fait de vos renseignements.",
      "Vos publicités, publications et canaux de vente passent par vos propres comptes chez ces entreprises, selon leurs règles. Vous répondez de ce que disent vos publicités, de qui les voit et de ce qu'elles coûtent.",
      "Si vous invitez une autre boutique à Colophon, envoyez l'invitation vous-même, seulement à des gens que vous connaissez, et jamais comme courriel non sollicité. La récompense est celle affichée sur votre page Refer a shop. Nous pouvons la refuser pour des boutiques inventées ou qui sont à vous.",
      "Gardez votre connexion en sécurité et dites-nous tout de suite si vous croyez que quelqu'un d'autre l'a utilisée.",
      "Votre entreprise répond de toutes les personnes qu'elle laisse entrer dans son administration, et de ce qu'elles y font.",
      "Nous pouvons fermer une boutique qui vend quelque chose d'illégal, reçoit des paiements frauduleux, envoie des courriels non sollicités ou met d'autres boutiques en danger. Nous vous en donnons la raison par écrit, et la façon de demander un réexamen. En cas d'urgence, nous agissons d'abord et vous prévenons tout de suite après.",
      "Nous pouvons aussi mettre fin à un forfait pour une autre raison, avec 30 jours d'avis. Nous remboursons alors tout mois déjà payé et pas encore utilisé.",
      `Si nous modifions ces conditions, nous vous écrivons au moins ${CHANGE_NOTICE_DAYS} jours avant, en disant ce qui change et quand. Garder votre boutique après ce jour veut dire que vous acceptez. Si vous n'acceptez pas, vous pouvez annuler avant ce jour sans rien payer de plus.`,
    ],
  },
  {
    id: "use",
    title: "Ce qui ne peut pas être vendu sur Colophon",
    paragraphs: [
      "Certaines choses ne peuvent pas du tout être vendues sur Colophon, où que soit votre boutique. Stripe a aussi sa propre liste, et votre boutique la respecte également.",
      "Interdits : les armes, les munitions et leurs pièces; les drogues illégales et le matériel pour les consommer; le cannabis, le tabac et les produits de vapotage; les médicaments d'ordonnance; et tout produit rappelé ou dangereux.",
      "Aussi interdits : les contrefaçons, ou les copies de la marque ou de l'œuvre de quelqu'un d'autre; les services sexuels et les vidéos pour adultes explicites; les jeux d'argent; et tout ce qui incite à la haine ou à la violence envers des personnes.",
      "Aussi interdits : les ventes pyramidales et les promesses d'enrichissement rapide, les prêts, le commerce de devises ou de cryptomonnaies, les renseignements personnels d'autrui, et tout ce qui est illégal là où vous ou vos acheteurs êtes.",
      "Aussi interdits : les faux avis ou les avis payés, et la collecte de renseignements sur des enfants de moins de 13 ans sans la permission d'un parent.",
      "N'utilisez pas Colophon dans un pays, une région ou pour une personne visés par des sanctions du Canada ou des États-Unis, ni pour leur vendre.",
      "Certains produits demandent un permis, comme l'alcool, les aliments, les appareils médicaux ou les services réglementés. Votre entreprise détient le permis que la loi exige avant de les vendre.",
      "N'utilisez pas Colophon pour envoyer des courriels non sollicités, recueillir des renseignements sans le dire, entrer dans d'autres boutiques ou ralentir le service pour tout le monde.",
      "Nous pouvons masquer un produit ou mettre en pause une boutique qui enfreint ces règles, et la fermer si cela continue. Nous vous en donnons la raison par écrit, et la façon de demander un réexamen.",
    ],
  },
  {
    id: "limits",
    title: "Ce dont nous répondons, et ce dont nous ne répondons pas",
    paragraphs: [
      "Colophon fournit un logiciel à votre entreprise et le garde en marche. Nous répondons du bon fonctionnement et de la sécurité de vos données, comme le disent ces conditions. Votre entreprise répond de ses propres affaires.",
      "Votre entreprise est le vendeur. Elle répond de ce qu'elle vend, de ses prix, textes et images, de ses taxes de vente, remboursements, retours, rétrofacturations, expéditions, réservations et dépôts, et de sa façon de traiter ses clients.",
      "Colophon ne fait pas partie des ventes entre votre entreprise et ses clients. Nous ne sommes ni le vendeur, ni le fabricant, ni l'expéditeur de ce que vend votre boutique, et nous ne réglons pas leurs différends.",
      "Colophon n'est pas une place de marché. Chaque boutique vend avec son propre compte de paiement, et Colophon ne perçoit, ne déclare ni ne verse de taxe de vente pour aucune boutique.",
      "Les outils de Colophon aident avec les taux de taxe, les prix et étiquettes d'expédition, les rapports, les traductions et la rédaction. Ce sont des aides, pas des conseils. Votre entreprise vérifie ce qu'ils donnent avant de s'y fier.",
      "Colophon est fourni tel quel et selon sa disponibilité. Dans la mesure permise par la loi, nous ne promettons pas qu'il convient à votre entreprise, qu'il apporte des ventes ou qu'il ne se trompe jamais.",
      "Les fonctions marquées Bêta sont nouvelles. Elles sont fournies telles quelles, peuvent changer ou s'arrêter, et votre entreprise les utilise en le sachant.",
      "Nous travaillons à rendre les modèles de départ faciles à utiliser pour tous, y compris les personnes handicapées. Votre entreprise répond de sa propre boutique, de ses textes et images, et des lois sur l'accessibilité qui s'appliquent à elle.",
      "Stripe, Google, les transporteurs et les autres entreprises qu'utilise votre boutique offrent leurs propres services selon leurs propres conditions. Nous ne sommes pas responsables quand l'une d'elles fait défaut, change ou s'arrête.",
      "Nous visons à garder Colophon en marche 99,5 % du temps chaque mois. Notre page d'état montre comment il va et les problèmes passés. C'est un objectif, pas une promesse de remboursement.",
      "Nous ne sommes pas responsables des retards ou défaillances causés par des événements hors de notre contrôle, comme une panne d'électricité ou de réseau, la panne d'une autre entreprise, une catastrophe naturelle, une guerre, une grève ou un ordre gouvernemental.",
      "Dans la mesure permise par la loi, notre responsabilité totale envers votre entreprise, pour toutes les réclamations ensemble, se limite à ce que vous nous avez payé dans les 12 mois précédant la première, ou à 100 $ CA, selon le plus élevé.",
      "Dans la mesure permise par la loi, nous ne sommes jamais responsables des ventes, profits, données ou clientèle perdus, ni d'autres pertes indirectes.",
      "Rien dans ces conditions ne limite ce que la loi nous interdit de limiter, comme la responsabilité pour une fraude, pour une faute lourde ou intentionnelle, ou pour une blessure causée à quelqu'un.",
      "Votre entreprise couvre nos frais, y compris des frais juridiques raisonnables, quand quelqu'un nous poursuit à cause de ce que votre boutique vend, dit ou fait, de ses taxes ou de sa façon de traiter ses clients. Il en va de même pour une réclamation sur ce que fait son équipe, ou sur un manquement de l'entreprise à ces conditions ou à une loi.",
      "Dans ce cas, nous prévenons votre entreprise rapidement et la laissons aider à traiter la réclamation. Nous ne la réglons pas d'une façon qui blâme votre entreprise sans lui demander d'abord.",
      "Votre entreprise est indépendante : elle n'est pas notre associée, mandataire ou employée. Aucune de nous ne peut faire de promesses au nom de l'autre.",
    ],
  },
  {
    id: "disputes",
    title: "Si nous ne sommes pas d'accord",
    paragraphs: [
      "Si un problème survient entre vous et nous, écrivez-nous d'abord. Nous avons chacun 30 jours pour tenter de le régler de bonne foi avant toute autre démarche.",
      "S'il n'est pas réglé, un arbitre unique tranche à Toronto, selon la loi ontarienne sur l'arbitrage, en français ou en anglais. Chacun de nous peut tout de même porter une réclamation devant la Cour des petites créances.",
      "L'arbitrage se tient par vidéo ou par téléphone, pour que personne n'ait à se déplacer. Nous payons chacun la moitié des honoraires de l'arbitre. L'arbitre peut nous en faire payer davantage quand la moitié vous empêcherait de présenter votre réclamation.",
      "Vous pouvez refuser l'arbitrage en nous écrivant dans les 30 jours suivant votre premier accord à ces conditions. Chacun de nous peut tout de même demander à un tribunal de faire cesser un usage abusif de Colophon ou de l'œuvre de quelqu'un.",
      "Chaque entreprise présente sa propre réclamation. Dans la mesure permise par la loi, les réclamations ne peuvent pas être réunies en recours collectif.",
      "Dans la mesure permise par la loi, une réclamation doit être présentée dans l'année qui suit le jour où elle est née.",
      `Ces conditions sont régies par les lois de ${GOVERNING_LAW_FR}.`,
      "Ces conditions forment toute l'entente entre vous et nous au sujet de Colophon. Si une partie ne peut pas être appliquée, le reste s'applique quand même.",
      "Si les mots français et anglais diffèrent, une entreprise du Québec peut s'appuyer sur les uns ou les autres. Les mots anglais comptent pour toutes les autres.",
      "Nous pouvons céder ces conditions à une entreprise qui reprend Colophon ou que nous créons pour l'exploiter. Nous vous écrivons d'abord, et rien d'autre n'y change.",
      "Certaines parties durent après la fin de votre forfait : ce que vous devez, qui couvre quoi, les limites de notre responsabilité et la façon de régler nos désaccords.",
    ],
  },
  {
    id: "paying",
    title: "Votre forfait et le paiement",
    paragraphs: [
      "Votre forfait commence par un essai gratuit, et nous ne demandons jamais de carte pour le commencer. Il dure le nombre de jours affiché sur la page d'inscription le jour de votre inscription. Si l'essai se termine sans carte, votre boutique est mise en pause et rien n'est facturé.",
      "Une fois votre carte ajoutée, votre forfait se renouvelle chaque mois jusqu'à ce que vous annuliez. Chaque mois, nous débitons cette carte des frais du forfait et de ce qu'a coûté le fonctionnement de votre boutique le mois précédent (stockage, trafic web, tâches de fond et courriels), à ce qu'il nous coûte, sans rien ajouter. Nous le calculons à partir du relevé de l'usage de chaque boutique tenu par notre fournisseur infonuagique, et le vérifions avec la facture de ce fournisseur avant de vous facturer. Les mois d'essai ne coûtent rien. Votre page de facturation montre le coût à ce jour, et nous vous écrivons quand un mois semble devoir dépasser le montant que vous y choisissez (25 $ si vous ne le changez pas).",
      "Si votre boutique envoie des textos, ce que coûte chaque texto va sur votre prochaine facture, sur sa propre ligne, au prix coûtant, sans rien ajouter.",
      "Une entreprise aux États-Unis paie en dollars américains, et une entreprise au Canada en dollars canadiens. Le coût de fonctionnement est calculé en dollars canadiens et, pour une entreprise qui paie en dollars américains, nous le convertissons au taux de change du jour, sans rien ajouter. Les prix sont affichés avant taxes. Nous ajoutons les taxes de vente de l'endroit où se trouve votre entreprise, sa province ou son État, calculées par Stripe Tax à partir de l'adresse de votre entreprise, et votre facture les indique. Vous pouvez télécharger chaque facture depuis Réglages, sous Facturation.",
      "Une entreprise qui paie déjà une part des ventes de son site au lieu d'un prix mensuel continue de payer ainsi jusqu'à ce qu'elle change. Ce choix n'est pas offert aux nouvelles entreprises.",
      `Si nous augmentons un prix ou changeons la façon de le calculer, nous vous écrivons au moins ${CHANGE_NOTICE_DAYS} jours avant votre premier paiement au nouveau prix, et vous pouvez annuler avant sans rien payer de plus.`,
      "Vous pouvez annuler en tout temps depuis Forfait et facturation dans votre compte, sans appel ni courriel. Nous vous écrivons pour le confirmer.",
      "Dites-nous dans les 60 jours si une facture vous semble erronée. Nous ne remboursons pas les frais déjà payés, sauf comme le prévoient ces conditions.",
      "Quand vous annulez, votre forfait continue jusqu'à la fin du mois déjà payé, et nous ne remboursons pas une partie de mois. Vous pouvez changer d'avis d'ici là.",
      `Si un paiement échoue, nous vous prévenons et gardons votre boutique ouverte pendant que vous réglez la situation. Une boutique qui ne peut toujours pas être payée est mise en pause, et tout son contenu est conservé ${PAUSED_DAYS} jours.`,
      `Quand un forfait prend fin, ou qu'une boutique en pause atteint ${PAUSED_DAYS} jours, la boutique ferme. Vous avez alors ${DOWNLOAD_DAYS} jours pour tout télécharger.`,
      "Nous vous écrivons 30 jours et 7 jours avant la suppression d'une boutique fermée. Elle est ensuite supprimée pour de bon, sauf les documents que la loi nous oblige à garder, comme les factures de votre forfait.",
    ],
  },
  {
    id: "privacy",
    title: "Politique de confidentialité",
    paragraphs: [
      "Cette partie vous concerne, vous qui dirigez une boutique sur Colophon ou qui faites partie de son équipe. Vos clients sont couverts par la politique de confidentialité de votre propre boutique.",
      `${OPERATOR_NAME} est responsable des renseignements que nous gardons sur vous. Notre responsable de la protection des renseignements personnels en répond, à ${PRIVACY_CONTACT}.`,
      "Nous gardons votre nom, votre adresse courriel, le nom de votre entreprise, votre forfait, vos réponses à l'inscription et tout design de boutique fait avant la création de votre boutique. Nous les utilisons pour faire fonctionner votre boutique, facturer votre forfait et vous écrire au sujet de votre compte.",
      "Quand vous acceptez ces conditions, nous gardons comme preuve votre adresse courriel, l'heure, la version et l'adresse réseau d'où vous avez accepté.",
      "Les numéros de carte sont gardés par notre entreprise de paiement. Nous ne voyons que la marque de la carte, ses quatre derniers chiffres et sa date d'expiration.",
      "Si vous reliez Google, vous choisissez quelles parties. Nous pouvons mettre en place le compte de vos visiteurs et votre fiche de recherche, envoyer vos produits à Google, relier votre compte de publicité et envoyer les courriels de votre boutique depuis votre adresse.",
      "Nous pouvons aussi garder un dossier de sauvegarde dans votre Google Drive, lire une feuille dont vous nous donnez le lien, montrer vos vidéos, trouver votre fiche d'établissement et mettre vos réservations dans votre agenda. Pour les heures occupées, nous voyons seulement que vous êtes occupé, jamais pourquoi.",
      "Nous utilisons vos renseignements Google seulement pour les parties que vous avez activées. L'utilisation par Colophon des renseignements reçus des API de Google respecte la Politique sur les données utilisateur des services API de Google, y compris les exigences d'utilisation limitée.",
      "Nous ne les vendons jamais et ne les utilisons ni pour la publicité ni pour entraîner une IA. Personne ne les lit, sauf si vous nous le demandez, pour la sécurité, ou parce que la loi nous y oblige. Vous pouvez débrancher Google en tout temps depuis vos réglages.",
      "Quand l'IA est activée pour votre boutique, votre question va au service d'IA de Google, avec ce que la tâche demande : un produit, une photo, un reçu ou un message auquel vous voulez répondre. Elle peut être traitée hors du Canada et des États-Unis. Vous pouvez désactiver l'IA en tout temps.",
      "Si vous ouvrez l'invitation d'une autre boutique, votre appareil s'en souvient pendant 60 jours. Si vous vous inscrivez ensuite, cette boutique voit le nom de votre boutique, les dates de votre essai et si vous restez, et rien d'autre.",
      "Nous gardons aussi une trace des connexions, des nouveaux appareils et de chaque visite de notre équipe dans votre boutique, pour protéger les comptes.",
      "Nous utilisons vos renseignements parce que nous en avons besoin pour vous offrir le service choisi, parce que la loi nous oblige à garder certains documents, et pour protéger Colophon contre la fraude.",
      "Nous vous écrivons au sujet de votre compte, de votre forfait et de votre boutique. Pour le reste, comme les nouvelles de Colophon, seulement si vous le demandez, et chacun de ces courriels permet de les arrêter.",
      "Nous ne vendons jamais vos renseignements et ne montrons jamais de publicité à vous ou à vos clients. Les pages de Colophon n'utilisent aucun témoin de publicité ou de suivi. Nous comptons les visites de notre site par jour et selon leur provenance, sans témoin, nom ni adresse.",
      "Toutes les boutiques fonctionnent sur un seul système Colophon partagé, stocké surtout au Canada. Les renseignements de connexion et certains dossiers d'inventaire sont gardés aux États-Unis. Les renseignements de chaque boutique sont derrière leur propre mur, qu'aucune autre boutique ne peut franchir. Pour calculer le coût de fonctionnement de chaque boutique, nous comptons son usage (pages servies, fichiers stockés, tâches et courriels) à partir des relevés de notre fournisseur infonuagique, et rien de plus. Certaines des entreprises nommées plus bas travaillent aux États-Unis ou dans d'autres pays, dont les lois peuvent permettre aux autorités d'y accéder.",
      `Chaque copie de sauvegarde est gardée ${BACKUP_KEEP_DAYS} jours, puis supprimée. Si votre boutique est supprimée, ses sauvegardes sont gardées ${BACKUP_KEEP_DAYS} jours de plus, puis disparaissent aussi.`,
      "L'historique de ce qui s'est passé dans votre boutique est supprimé après deux ans. Les factures et documents fiscaux sont gardés au moins six ans, comme le demandent les lois fiscales.",
      "Vous pouvez nous demander une copie de ce que nous détenons sur vous, ou nous demander de le corriger ou de le supprimer. Écrivez-nous depuis la page de votre compte; nous répondons dans les 30 jours. Ces droits sont les vôtres où que vous viviez, au Canada ou aux États-Unis, et les demander ne change jamais notre façon de vous traiter.",
      "Nous ne vendons ni ne partageons vos renseignements pour la publicité : il n'y a donc rien à refuser. La seule chose que nos programmes décident seuls est de mettre en pause ou de fermer une boutique dont la facture n'est pas payée. Vous pouvez demander qu'une personne réexamine la décision.",
      "Colophon s'adresse aux entreprises. Nous ne gardons pas sciemment de renseignements sur une personne de moins de 18 ans comme propriétaire ou membre d'une équipe.",
      `Pour toute question sur la vie privée, écrivez à ${PRIVACY_CONTACT}. Si nous ne pouvons pas régler la situation, vous pouvez porter plainte auprès du commissaire à la protection de la vie privée de chez vous; au Québec, la Commission d'accès à l'information.`,
    ],
  },
  {
    id: "data",
    title: "Vos données et celles de vos clients",
    paragraphs: [
      "Vos produits, services, commandes, réservations, clients et liste d'infolettre appartiennent à votre entreprise. Nous les gardons pour vous et ne les utilisons que pour faire fonctionner votre boutique. Vous pouvez tout télécharger en tout temps depuis Réglages, sous Télécharger votre boutique.",
      "Nous comptons le nombre de commandes de votre boutique et leur montant, pour voir comment vont les boutiques et offrir notre aide quand l'une d'elles ralentit. Quand un paiement par carte passe, nous en voyons le montant et l'heure, et chaque nuit nous gardons deux totaux pour la journée. Ce compte ne contient jamais qui a acheté ni quoi.",
      "Quand un client achète chez vous, votre entreprise décide de ce qui est gardé sur lui. Nous le gardons en votre nom et suivons vos instructions, données par vos réglages et vos demandes.",
      "Nous ne vendons jamais les renseignements de vos clients, ne les utilisons pas pour la publicité et ne les mêlons pas à ceux d'une autre boutique. À part le compte ci-dessus, nous les utilisons seulement pour faire fonctionner votre boutique. Il en est ainsi en Californie comme dans tous les autres États et provinces.",
      "Si une loi nous obligeait un jour à faire autre chose de ces données, nous vous le dirions d'abord, sauf si cette loi l'interdit.",
      "Toutes les personnes de notre équipe qui peuvent voir vos données se sont engagées à les garder confidentielles. Elles peuvent ouvrir l'administration de votre boutique pour vous aider, pour régler un problème, ou pour vérifier qu'une boutique est sûre et respecte ces conditions.",
      "Elles ne font que regarder. Changer quoi que ce soit dans votre administration demande d'abord votre accord, sauf en cas d'urgence ou quand ces conditions nous permettent de mettre en pause ou de fermer une boutique. Chaque visite est inscrite au journal de votre boutique.",
      "Nos programmes vérifient aussi chaque boutique d'eux-mêmes. Ils vérifient que les pages, les paiements et les sauvegardes fonctionnent et, chaque semaine, cherchent parmi les produits ce qui ne peut pas être vendu ici.",
      "Nous protégeons vos données par une connexion sécurisée, le chiffrement, un mur entre les données de chaque boutique, des sauvegardes chaque nuit et une trace de chaque visite.",
      "Quand un client demande à voir ou à supprimer ses renseignements, votre boutique a les outils pour le faire, et nous vous aidons si vous le demandez.",
      `Les entreprises qui nous aident sont nommées plus bas. Nous vous écrivons au moins ${CHANGE_NOTICE_DAYS} jours avant d'en ajouter une, et si vous vous y opposez, vous pouvez partir sans payer le reste du mois.`,
      "Si un incident touche vos données, nous vous prévenons dès que nous le savons, et dans les 72 heures, en mots simples, avec ce que nous faisons pour y remédier.",
      `Quand votre boutique est supprimée, après les ${DOWNLOAD_DAYS} jours pour la télécharger, les données de vos clients sont supprimées avec elle.`,
      "Si la loi de l'endroit où vivent vos clients demande une entente signée sur les données, demandez-la-nous et nous en signerons une fondée sur ce texte.",
    ],
  },
  {
    id: "helpers",
    title: "Les entreprises qui nous aident",
    paragraphs: [
      ...HELPERS_FR,
      "Vous reliez vous-même certaines entreprises, avec votre propre compte. Il s'agit entre autres de PayPal, d'autres transporteurs, d'applications d'infolettre, de tenue de livres et de clavardage, et des endroits où vous vendez et annoncez. Votre propre entente avec cette entreprise s'applique, et elle reçoit seulement ce que cette connexion demande.",
    ],
  },
  {
    id: "reports",
    title: "Signaler une boutique",
    paragraphs: [
      `Toute personne peut signaler une boutique qui vend quelque chose d'illégal ou qui copie l'œuvre de quelqu'un d'autre. Écrivez à ${REPORT_CONTACT} en indiquant la boutique et la page, le problème et comment vous joindre.`,
      "Nous examinons chaque signalement et en informons la boutique. Nous retirons ce qui est clairement illégal et disons aux deux parties ce que nous avons décidé et pourquoi.",
      "Un signalement selon lequel une boutique copie l'œuvre de quelqu'un est transmis à l'entreprise, comme le demande la loi canadienne sur le droit d'auteur. Une entreprise signalée à répétition pour copie peut voir sa boutique fermée.",
      `Les avis selon la loi des États-Unis sur le droit d'auteur vont à la même adresse, ${REPORT_CONTACT}. Nous retirons l'œuvre, prévenons l'entreprise et la remettons si l'entreprise envoie un contre-avis en bonne et due forme.`,
    ],
  },
  {
    id: "shutdown",
    title: "Si Colophon ferme un jour",
    paragraphs: [
      `Nous vous préviendrons au moins ${SHUTDOWN_NOTICE_DAYS} jours avant l'arrêt de Colophon, par courriel et sur la page de votre compte. Votre boutique continue de fonctionner pendant ces ${SHUTDOWN_NOTICE_DAYS} jours.`,
      "Vous pouvez télécharger toute votre boutique en tout temps depuis Réglages, avec ses produits, commandes, réservations, clients, images et réglages, y compris pendant ces jours.",
      "Les données de votre boutique sont gardées à part de celles de toutes les autres boutiques. Si vous voulez la garder en marche, nous faisons une copie complète des données et fichiers de votre boutique et vous remettons cette copie, avec ses produits, commandes, clients et réglages, sans frais.",
      `Il en va de même si vous nous quittez : pendant les ${DOWNLOAD_DAYS} jours qui suivent la fermeture de votre boutique, vous gardez vos fichiers et pouvez demander votre propre copie.`,
    ],
  },
]);
