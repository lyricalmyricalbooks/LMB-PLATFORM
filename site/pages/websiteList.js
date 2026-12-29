// Every website to pick from (one switched off in the control room leaves the page: waitlist/offeredWebsites.js), in the order the public website shows them: the design's id in the sample shops
// (/demo/starters/<id>), its name, and what it suits. pages.test.js fails when a design is missing or has another name.
export const WEBSITES = Object.freeze([
  ["starter-denim", "Denim", "Jeans, jackets and workwear", "Jeans, vestes et vêtements de travail"],
  ["starter-homeware", "Homeware", "Cups, bowls and things for the home", "Tasses, bols et objets pour la maison"],
  ["starter-gallery", "Gallery", "Prints and art, with large photos", "Affiches et œuvres, avec de grandes photos"],
  ["starter-toolroom", "Toolroom", "Tools, plants and garden things", "Outils, plantes et articles de jardin"],
  ["starter-commission", "Commission", "Work made to order", "Travail sur commande"],
  ["starter-riso", "Riso Press", "Prints, posters and bold brands", "Affiches, tirages et marques audacieuses"],
  ["starter-mural", "Mural", "Shops with a lot to show", "Boutiques avec beaucoup à montrer"],
  ["starter-spectrum", "Spectrum", "Small ranges with clear categories", "Petites gammes aux catégories claires"],
  ["starter-roster", "Roster", "A shop people read like a list", "Une boutique qui se lit comme une liste"],
  ["starter-tableau", "Tableau", "Photos that show things together", "Photos qui montrent plusieurs choses"],
  ["starter-duo", "Duo", "A short range, and evenings to book", "Une courte gamme, et des soirées"],
  ["starter-photobooks", "Photo books", "Photo books, zines and prints", "Livres photo, fanzines et tirages"],
  ["starter-wardrobe", "Wardrobe", "Clothing in sizes and colours", "Vêtements en plusieurs tailles et couleurs"],
  ["juniper-catalogue", "Catalogue", "Stationery and small ranges", "Papeterie et petites gammes"],
  ["starter-salon", "Salon", "Appointments, with a price list", "Rendez-vous, avec une liste de prix"],
  ["starter-residence", "Residence", "Furniture and things for the home", "Meubles et objets pour la maison"],
  ["starter-larder", "Larder", "Bread, food and drink", "Pain, aliments et boissons"],
  ["starter-expedition", "Expedition", "Outdoor gear and equipment", "Équipement de plein air"],
  ["juniper-slow-season", "Slow Season", "Candles, kits and gifts", "Bougies, trousses et cadeaux"],
  ["starter-workshop", "Workshop", "Classes, kits and supplies", "Cours, trousses et matériel"],
  ["starter-ritual", "Ritual", "Make-up and skincare", "Maquillage et soins de la peau"],
  ["starter-warehouse", "Warehouse", "Long ranges and sale prices", "Grandes gammes et soldes"],
  ["aurel-editorial", "Aurel", "Mixed ranges, sorted by colour", "Gammes variées, classées par couleur"],
]);

/** The four shown on a phone, on the front page and at the top of the Websites page. */
export const ON_A_PHONE = Object.freeze(["starter-residence", "starter-larder", "starter-workshop", "starter-ritual"]);
