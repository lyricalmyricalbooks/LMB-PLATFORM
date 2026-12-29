// The French words on each website's own page (/demo/starters/<id>?lang=fr, libraryPage.ts). starterLibrary.test.ts fails
// when a website, one of its three lines or a colour has none.
export const LIBRARY_FRENCH: Record<string, { bestFor: string[]; strengths: [string, string, string] }> = {
  "juniper-slow-season": { bestFor: ["Bougies et parfums", "Matériel d’artisanat", "Artisans qui enseignent"], strengths: ["Deux grandes photos qui mènent à deux endroits", "Des étapes en photos qui mènent aux produits", "De la place pour un cours à côté des produits"] },
  "juniper-catalogue": { bestFor: ["Papeterie", "Livres et affiches", "Petites gammes"], strengths: ["Un titre posé sur une photo vive", "Un mur de produits en couleur, avec les prix", "Une page boutique qui se lit comme une liste"] },
  "aurel-editorial": { bestFor: ["Sacs et accessoires", "Vêtements", "Articles pour la maison"], strengths: ["Deux photos et deux boutons en ouverture", "Des achats par couleur ou par type", "Des rangées de produits sur un fond uni"] },
  "starter-gallery": { bestFor: ["Photographes et artistes", "Art et affiches", "Quelques produits"], strengths: ["Une photo sur tout l’écran", "Vos formats montrés dans de vraies pièces", "Les catégories en quatre grandes photos"] },
  "starter-warehouse": { bestFor: ["Vêtements de sport", "Vêtements", "Une grande gamme"], strengths: ["Votre nom en très grand sur une photo", "Des rangées de produits qui dépassent l’écran", "Tailles, guide des tailles et aperçu rapide"] },
  "starter-larder": { bestFor: ["Aliments et boissons", "Boulangeries", "Café et thé"], strengths: ["Vos catégories en très grandes lettres", "Ce que vous préparez, jour par jour", "Comment commander et passer prendre"] },
  "starter-salon": { bestFor: ["Coiffure et ongles", "Beauté et bien-être", "Rendez-vous"], strengths: ["Toute votre liste de prix sur l’accueil", "Les portraits de votre équipe", "Heures, adresse et questions des clients"] },
  "starter-workshop": { bestFor: ["Cours et ateliers", "Studios d’artisanat", "Des cours et une petite boutique"], strengths: ["Les cours en grandes photos, avec les prix", "Ce qui est compris, dit une fois en grand", "Des articles à acheter sous les cours"] },
  "starter-expedition": { bestFor: ["Plein air et camping", "Équipement de sport", "Une grande gamme"], strengths: ["Vos catégories en très grandes lettres", "Une photo où l’on peut acheter", "Réparations et questions expliquées"] },
  "starter-ritual": { bestFor: ["Maquillage", "Beauté et soins de la peau", "Produits colorés"], strengths: ["Un mur de photos et de couleurs en ouverture", "Un point sur la photo pour voir le produit", "Teintes, recharges et retours expliqués"] },
  "starter-riso": { bestFor: ["Tirages, affiches et fanzines", "Petites marques audacieuses", "Boutiques de musique, de planche et d’art"], strengths: ["Un titre fort sur une image pleine largeur", "Des produits encadrés, avec une ombre vive et nette", "Votre nom en très grandes lettres au pied de la page"] },
  "starter-mural": { bestFor: ["Beaucoup de choses à montrer", "Des photos de toutes sortes", "Un nom court et fort"], strengths: ["Les produits remplissent toute la page, d’un bord à l’autre", "Le premier est quatre fois plus grand", "Toutes les tailles et couleurs dans une large rangée"] },
  "starter-photobooks": { bestFor: ["Livres, fanzines et tirages", "Petites maisons d'édition", "Boutiques qui montrent l'œuvre elle-même"], strengths: ["Chaque produit à sa vraie taille, à côté des autres", "Les éditions en rangées, chacune avec son prix", "Votre emblème dans un pied de page d'une seule couleur vive"] },
  "starter-denim": { bestFor: ["Jeans et vêtements de travail", "Vêtements en petites séries", "Boutiques avec de belles photos"], strengths: ["Une grande photo qui remplit le premier écran", "Les vêtements portés, quatre par rangée", "Une photo de votre tissu derrière le pied de page"] },
  "starter-homeware": { bestFor: ["Vaisselle et maison", "Petites gammes", "Boutiques avec de belles photos"], strengths: ["Votre titre sur le côté vide d’une photo", "Une photo de votre étagère à côté des prix", "De grandes photos à côté du bouton d’achat"] },
  "starter-residence": { bestFor: ["Meubles et maison", "Grandes pièces", "Boutiques avec salle d’exposition"], strengths: ["Une photo de pièce où l’on peut acheter", "Les canapés et grandes pièces en grand", "Livraison et retours expliqués sur l’accueil"] },
  "starter-wardrobe": { bestFor: ["Marques de vêtements", "Petites collections", "Nouveautés de saison"], strengths: ["Deux grandes photos côte à côte", "Six pièces par rangée, portées", "Tailles et retours expliqués sur l’accueil"] },
  "starter-toolroom": { bestFor: ["Jardin et quincaillerie", "Outils et matériel", "Beaucoup de petits articles"], strengths: ["La recherche en haut de chaque page", "Une photo où chaque outil est à vendre", "Les travaux de saison et ce qu’il faut"] },
  "starter-commission": { bestFor: ["Fabricants de meubles", "Travail sur commande", "Prix avant la fabrication"], strengths: ["Des produits sur un même fond uni", "Une commande expliquée en quatre photos", "Un formulaire de demande sur l’accueil"] },
};

export const COLOUR_FRENCH: Record<string, string> = {
  Turquoise: "Turquoise", Pink: "Rose", Dark: "Sombre", Orange: "Orange", Blue: "Bleu", Navy: "Marine", Red: "Rouge", Amber: "Ambre", Black: "Noir",
  White: "Blanc", Grey: "Gris", Moss: "Mousse", Brick: "Brique", Olive: "Olive", Yellow: "Jaune", Green: "Vert", Coral: "Corail", Blackboard: "Ardoise",
  "Red clay": "Argile rouge", Charcoal: "Anthracite", Rust: "Rouille", "Green and yellow": "Vert et jaune", "White and yellow": "Blanc et jaune",
  "Black and orange": "Noir et orange", "Navy and sky": "Marine et ciel", Mint: "Menthe", Cream: "Crème", Blush: "Rose pâle", Taupe: "Taupe", Lilac: "Lilas", Wine: "Bordeaux", Indigo: "Indigo", Brown: "Brun",
};
