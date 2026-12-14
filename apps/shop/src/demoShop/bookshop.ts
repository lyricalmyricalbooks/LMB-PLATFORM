// Fictional editions for the read-only demo. Stable identifiers keep deep links
// and collection membership intact when a visitor changes preview language.
type Pair = [string, string];
type Edition = {
  slug: string; title: Pair; author: string; shelf: Pair; price: number; pages: number;
  description: Pair; colours: [string, string, string]; illustration: string;
};

const editions: Edition[] = [
  {
    slug: "the-inlet", title: ["The Inlet", "La baie"], author: "Ana Roy", shelf: ["Fiction", "Romans"], price: 24, pages: 264,
    description: ["Every September a ferry returns to a village that no longer appears on the map. This year Léa is the only passenger.",
      "Chaque septembre, un traversier revient dans un village qui ne figure plus sur les cartes. Cette année, Léa est la seule passagère."],
    colours: ["#153944", "#fff0cb", "#ff7657"],
    illustration: '<circle cx="340" cy="315" r="132" fill="currentColor"/><path fill="#5394a0" d="M0 316L167 356 250 419 480 368V590H0Z"/><path fill="#153944" d="M0 370L170 428 340 449 58 473 294 500 0 532ZM480 417L379 490 111 548H480Z"/>',
  },
  {
    slug: "a-small-atlas", title: ["A Small Atlas", "Petit atlas"], author: "Milo Park", shelf: ["Essays", "Essais"], price: 29, pages: 184,
    description: ["Six walks across one city, from a rooftop apiary to a river under the street. An illustrated notebook about the places we hurry past.",
      "Six promenades dans une ville, des ruches sur les toits à la rivière sous les rues. Un carnet illustré sur les lieux que l’on traverse trop vite."],
    colours: ["#f7cf4c", "#222420", "#254ca5"],
    illustration: '<path fill="currentColor" d="M42 215L169 166 310 215 438 166V490L310 539 169 490 42 539Z"/><path stroke="#f7cf4c" stroke-width="4" d="M169 166V490M310 215V539"/><path fill="none" stroke="#fff5d4" stroke-width="15" d="M42 395L210 297 253 421 438 253"/><circle cx="255" cy="421" r="28" fill="#f66844"/>',
  },
  {
    slug: "night-garden", title: ["Night Garden", "Jardin de nuit"], author: "Noémie Tran", shelf: ["Poetry", "Poésie"], price: 18, pages: 76,
    description: ["Poems written between dusk and the first bus home. A garden blooms in the spaces left by the night shift.",
      "Des poèmes écrits entre le crépuscule et le premier autobus du matin. Un jardin fleurit dans les silences du quart de nuit."],
    colours: ["#241d38", "#f9dbe1", "#dd9dcf"],
    illustration: Array.from({ length: 12 }, (_, i) => '<ellipse cx="240" cy="251" rx="28" ry="99" fill="currentColor" transform="rotate(' + i * 30 + ' 240 352)"/>').join("") + '<circle cx="240" cy="352" r="57" fill="#fac946"/>',
  },
  {
    slug: "the-archive", title: ["The Archive", "Les archives"], author: "Louis Bell", shelf: ["Fiction", "Romans"], price: 32, pages: 352,
    description: ["An archivist finds seven recordings of the same conversation. On the last tape, he hears his own voice.",
      "Un archiviste trouve sept enregistrements de la même conversation. Sur la dernière bande, il reconnaît sa voix."],
    colours: ["#e75a3d", "#281c1c", "#fcebd0"],
    illustration: Array.from({ length: 7 }, (_, i) => '<rect x="52" y="' + (182 + i * 52) + '" width="376" height="40" rx="4" fill="' + (i === 6 ? "#281c1c" : "currentColor") + '"/><circle cx="' + (84 + i * 47) + '" cy="' + (202 + i * 52) + '" r="11" fill="#e75a3d"/>').join(""),
  },
  {
    slug: "moss", title: ["Moss", "Mousses"], author: "Rae Forest", shelf: ["Essays", "Essais"], price: 26, pages: 152,
    description: ["A field season spent looking down. A botanist follows the quiet lives of mosses in forests, alleys and old stone walls.",
      "Une saison de terrain passée les yeux baissés. Une botaniste suit la vie discrète des mousses en forêt, dans les ruelles et sur les vieux murs de pierre."],
    colours: ["#d9e7bd", "#183f32", "#2b6244"],
    illustration: Array.from({ length: 6 }, (_, i) => '<path fill="currentColor" transform="translate(0 ' + i * 48 + ')" d="M238 270Q83 290 69 167Q204 158 238 270M242 270Q397 290 411 167Q276 158 242 270"/>').join("") + '<path stroke="#183f32" stroke-width="6" d="M240 245V541"/>',
  },
  {
    slug: "solstice", title: ["Solstice", "Solstice"], author: "Clara Ali", shelf: ["Poetry", "Poésie"], price: 20, pages: 96,
    description: ["Two sequences of poems for the longest and shortest days of the year, written from opposite shores of a lake.",
      "Deux cycles de poèmes pour les journées les plus longues et les plus courtes de l’année, écrits sur les rives opposées d’un lac."],
    colours: ["#f9ebd7", "#272233", "#bf4133"],
    illustration: '<circle cx="240" cy="352" r="169" fill="currentColor"/><path fill="#272233" d="M71 352H409A169 169 0 0 1 71 352Z"/><circle cx="240" cy="352" r="62" fill="#f9ebd7"/>',
  },
];

function cover(book: Edition, lang: 0 | 1) {
  const [paper, ink, accent] = book.colours;
  // Only the fixed sample titles and author names above enter this illustration.
  const art = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="680" viewBox="0 0 480 680">
    <rect width="480" height="680" fill="${paper}"/>
    <g color="${accent}">${book.illustration}</g>
    <g text-anchor="middle" fill="${ink}">
      <text x="240" y="113" font-family="Georgia,serif" font-size="56" letter-spacing="-2">${book.title[lang]}</text>
      <text x="240" y="617" font-family="Arial,sans-serif" font-size="21" letter-spacing="3">${book.author.toUpperCase()}</text>
    </g>
    <path d="M12 0V680" stroke="#000" stroke-opacity=".08" stroke-width="5"/>
  </svg>`;
  return "data:image/svg+xml," + encodeURIComponent(art);
}

export function bookshopName(starter: string, french: boolean) {
  if (starter === "juniper-catalogue") return french ? "Éditions Marge" : "Margin Editions";
  if (starter === "aurel-editorial") return french ? "Librairie Ondine" : "Ondine Books";
  if (starter === "starter-gallery") return french ? "Librairie du Rivage" : "Shoreline Books";
  return french ? "Les Pages libres" : "Open Pages";
}

export function demoEditions(lang: 0 | 1) {
  return editions.map((book, i) => ({
    id: "edition-" + book.slug, slug: book.slug, title: book.title[lang], author: book.author, authorName: book.author,
    description: book.description[lang], retailPrice: book.price, stockLevel: i === 5 ? 0 : 8 + i,
    trackInventory: true, status: "published", sample: true, featured: i < 4, isFeatured: i < 4,
    categories: [book.shelf[lang]], pageCount: book.pages,
    publisher: lang ? "Éditions Marge" : "Margin Editions", language: lang ? "Français" : "English",
    format: (i === 3 ? ["Hardcover", "Relié"] : ["Paperback", "Broché"])[lang],
    photos: [{ id: "cover-" + i, url: cover(book, lang), alt: book.title[lang] + " · " + book.author }],
    createdAt: new Date(Date.UTC(2026, 10, 20 - i)).toISOString(),
  }));
}

// Keep the starter's type, colour, spacing and grid settings. Replace its
// original retail story, category links and example pages as a single unit.
export function bookshopDesign(design: any, starter: string, lang: 0 | 1) {
  const t = (en: string, fr: string) => lang ? fr : en;
  const catalogue = starter === "juniper-catalogue";
  const gallery = starter === "starter-gallery";
  const sections = design.heroPage?.sections || [];
  const previous = (type: string) => sections.find((s: any) => s.type === type)?.settings || {};
  const section = (type: string, settings: Record<string, unknown>) => ({
    id: "bookshop-" + type, type, settings, sample: true, visible: true,
  });
  const heading = catalogue ? t("Small press,", "Petite maison,") : gallery ? t("The reading room", "Le salon de lecture") : t("Books for", "Des livres pour");
  const accent = catalogue ? t("wide horizons.", "vastes horizons.") : gallery ? "" : t("slow Sundays.", "les dimanches tranquilles.");
  const intro = catalogue
    ? t("Six new voices in fiction, poetry and essays. Explore the latest list from our independent press.",
        "Six nouvelles voix du roman, de la poésie et de l’essai. Découvrez les nouveautés de notre maison d’édition indépendante.")
    : gallery ? t("Browse the shelves by cover. Meet the writers behind our favourite books of the season.",
        "Parcourez les rayons en images. Découvrez les plumes derrière nos coups de cœur de la saison.")
      : t("A neighbourhood bookshop for curious readers. Start with a staff pick or find a new favourite author.",
        "Une librairie de quartier pour les esprits curieux. Découvrez les choix de notre équipe et de nouvelles voix.");
  const opening = section("SplitOpeningSection", {
    ...previous("SplitOpeningSection"), title: heading, accentWord: accent, body: intro,
    eyebrow: catalogue ? t("Fall catalogue · 06", "Catalogue d’automne · 06")
      : gallery ? t("On our shelves", "Sur nos rayons") : t("Independent booksellers", "Librairie indépendante"),
    layout: gallery ? "image-top" : "image-right",
    imageUrl: "/samples/books/" + (gallery ? "banner" : catalogue ? "novel" : "opening") + ".webp",
    imageAlt: gallery ? t("Books in sunlight", "Livres au soleil") : catalogue
      ? t("A stack of clothbound books", "Une pile de livres reliés en toile")
      : t("A reading chair by the bookshelves", "Un fauteuil de lecture près des rayons"),
    captionNumber: "", captionText: t("Fiction · Poetry · Essays", "Romans · Poésie · Essais"),
    ctaText: t("Browse the books", "Voir les livres"), ctaUrl: "/collections/all",
    plusUrl: "", plusLabel: "", secondaryCtaText: "", secondaryCtaUrl: "", badgeText: "", badgeSubtext: "",
  });
  const shelf = section("ProductShowcaseGridSection", {
    ...previous("ProductShowcaseGridSection"), productSource: "all", manualSlugs: "",
    title: gallery ? t("Cover to cover", "D’une couverture à l’autre") : t("New releases", "Nouveautés"),
    eyebrow: catalogue ? t("The autumn list", "La rentrée littéraire") : "",
    productLimit: 6, productLimitMobile: 6, columnsDesktop: 3, columnsMobile: 2,
    imageAspectRatio: "3:4", showFormatLine: true, showPrices: true,
    linkUrl: "/collections/all", linkText: t("All books →", "Tous les livres →"),
  });
  const story = section("ImageWithTextSection", {
    layout: "image-left", imageUrl: "/samples/books/about.webp",
    imageAlt: t("A bright room lined with books", "Une pièce lumineuse bordée de livres"),
    eyebrow: t("Behind the shelves", "Dans les coulisses"),
    title: catalogue ? t("From manuscript to shelf", "Du manuscrit aux rayons") : t("Our booksellers", "Notre équipe de libraires"),
    body: catalogue ? t("Our editors work with each author from the first reading to the final proofs. Every season, we publish a short list we know by heart.",
      "Notre équipe accompagne chaque auteur de la première lecture aux dernières épreuves. Chaque saison, nous publions quelques titres que nous connaissons par cœur.")
      : t("We read every book we recommend. Tell us what you finished last and we’ll help you choose your next read.",
      "Nous lisons chaque livre que nous recommandons. Parlez-nous de votre dernière lecture et nous vous aiderons à choisir la prochaine."),
    ctaText: t("About us", "À propos"), ctaUrl: "/page/about",
  });
  const storySections = [opening, shelf, story];
  if (catalogue) storySections.splice(1, 0, section("MarqueeSection", {
    ...previous("MarqueeSection"), text: t("Independent publishing ● New voices ● Small editions", "Édition indépendante ● Nouvelles voix ● Tirages limités"),
  }));
  const pages = [
    ["about", t("About", "À propos"), story.settings.body],
    ["contact", t("Contact", "Nous joindre"), t("For reading suggestions or a special order, include the book title, author and number of copies in your enquiry.",
      "Pour un conseil de lecture ou une commande spéciale, indiquez le titre, le nom de l’auteur et le nombre d’exemplaires souhaité.")],
    ["shipping", t("Shipping", "Livraison"), t("We pack books in recyclable mailers. Choose your delivery option at checkout.",
      "Nous emballons les livres dans des enveloppes recyclables. Choisissez votre mode de livraison à la caisse.")],
  ].map(([slug, title, body], order) => ({
    id: "demo-" + slug, slug, title, body: "<p>" + body + "</p>", order, status: "published",
    showInNav: order < 2, showInFooter: true, sample: true,
  }));
  const base = Object.fromEntries(Object.entries(design).filter(([key]) => !key.startsWith("page:")));
  return {
    pages,
    design: {
      ...base,
      globalSections: (design.globalSections ?? []).filter((s: any) => s.type === "NewsletterSection").map((s: any) => ({
        ...s, settings: {
          ...s.settings, title: t("The monthly reading list", "La liste de lecture du mois"),
          description: t("A new release, a bookseller’s pick and a note from an author, once a month.",
            "Une nouveauté, un conseil de lecture et un mot d’auteur, une fois par mois."),
          placeholder: t("Your email address", "Votre adresse courriel"), buttonLabel: t("Subscribe", "S’abonner"),
        },
      })),
      heroPage: { ...design.heroPage, sections: storySections },
      catalogIntro: intro, catalogHeading: t("All books", "Tous les livres"),
      announcementText: t("Discover our autumn books", "Découvrez les livres de la rentrée"),
      copy: { siteName: design.copy.siteName, footerAbout: intro },
    },
  };
}
