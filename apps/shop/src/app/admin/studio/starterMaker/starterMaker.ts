// The starter maker (22 December 2026, approved by the owner). A starter is written as a short recipe (brand, colours,
// fonts, a few wishes for each part of the frame, photos, products, sections page by page, words) and this turns it into
// an ordinary THEME_LIBRARY entry. It writes only settings Studio has a control for, so everything it makes is
// editable, and the tests that guard the hand-made starters guard these too. How to add one: docs/agent-notes/starter-maker.md.
//
// What it decides itself, so no recipe can get it wrong:
//   - the frame: of the recipe's wishes, the best mix no other starter already has (pickFrame);
//   - the house rules (HOUSE): the calm bag, phone menu, filters and product page the finished starters agree on;
//   - colours that can be read, enough products and categories, a photo description on every picture (recipeProblems).

export type Recipe = {
  id: string; name: string; mood: string; brand: string;
  bestFor: string[]; strengths?: string[];
  colours: { paper: string; ink: string; soft: string; muted: string; line: string; accent: string; onAccent: string; footer: string; onFooter: string; footerMuted: string };
  fonts: { heading: string; headingWeight: number; body: string };
  /** Each part's wishes, best first. The maker takes the best mix that no finished starter already has (pickFrame). */
  frame: { header: string[]; product: string[]; card: string[]; shop: string[]; footer: string[]; bag: string[] };
  shape: { corners: number; photo: string; columns: number };
  /** Lines about the business. A real shop never inherits these as promises (withOwnBanner). */
  notice: string; shopHeading: string; shopIntro: string;
  /** One size guide, shown on every product that comes in sizes. */
  sizeGuide?: string;
  /** A business that mostly takes bookings: a short shelf of products is the real thing, so it needs 8, in 3 categories. */
  shortShelf?: boolean;
  products: Record<string, unknown>[];
  /** What the sample shop sells, taken from any recipe's `products` (its own included) as [starter id, title, category].
   *  It keeps each starter from reading as one trade; recipes.ts fills it in. */
  mix?: [string, string, string][];
  pages: Record<string, { type: string; settings: Record<string, unknown>; own?: boolean }[]>;
  starterPages: string[];
  /** The website for a shop that only does bookings and classes: the pages that replace the product ones, and its
   *  top line. Same parts and layout as the recipe's own pages, so it still looks like itself. */
  bookings?: { notice: string; pages: Record<string, { type: string; settings: Record<string, unknown> }[]> };
  /** The sample shop's own menus (header links, footer groups); a real shop's follow its pages. */
  menus?: Record<string, unknown>;
  /** The order of the sample categories, when it isn't the products' own. */
  shelves?: string[];
  extra?: Record<string, unknown>;
};

/**
 * The house rules: every setting at least six of the nine finished starters agree on (measured, not chosen). New
 * starters inherit the calm bag, the full-screen phone menu, the filter drawer and the rest without restating them.
 */
export const HOUSE = { productDetailsLayout: "accordions", pdpDetailLines: "thin", pdpDetailsPlacement: "column", showBundleWidget: false, catalogCardRuleWidth: 0, soldOutBadgeStyle: "pill", utilityPagesDesign: "quiet", pdpChipCase: "none", pdpChipTextSize: 15, pdpChipBorderWidth: 1, cardTagStyle: "pill", showCategoryChips: true, categoryChipShowCounts: false, categoryChipsShowPages: false, catalogFilterLayout: "drawer", showCatalogCount: false, showCardHoverPhoto: true, stickyHeader: true, pdpSwatchStyle: "swatches", pdpShowDetailIcons: true, pdpStickyPhoneOnly: false, cartDrawerEmptyPicks: true, navShopLink: "menu", phoneMenuFullScreen: true, sectionReveal: "fade-zoom", hideNewsletter: true, relatedHeadingStyle: "heading", showSocialInFooter: true, showPaymentBadges: true, showNotFoundSearch: true, showNotFoundProducts: true, pdpStickyBar: true, productDetailsLayoutPhone: "accordions", cartDrawerMetaCase: "none", cartDrawerMetaSize: 13, cartDrawerTitleCase: "none", cartDrawerTitleSize: 26, cartDrawerItemTitleSize: 15, cartDrawerShowItemNumbers: false, cartDrawerEdgeWidth: 1, cartDrawerShadowOffset: 0, cartDrawerCheckoutShadow: false, cartDrawerUpsellShadow: false, cartDrawerThumbOutline: false, cartDrawerShowUnitPrice: false, cartDrawerShippingPreviewLayout: "link", showCartTrustBadges: false, pdpThumbsPhone: "hidden", showSocialShare: false, productCtaWidth: "full", showAmbientGlow: false, pdpShowTag: false, pdpShowCaption: false, pdpShowBackLink: false, showPdpTaxNote: true, mobileNavStyle: "icon", logoPosition: "left", navPlacement: "inline", navLinkTransform: "none", navLinkSpacing: 0, hideCurrencySelector: true, hideThemeToggle: true, hideHeaderWishlist: true, announcementScrolling: false, lineHeight: 1.6, buttonUppercase: false } as const;

const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** A range starter's sample shop shows a real range: this many products, in at least this many categories. */
export const RANGE = { products: 12, categories: 4 } as const;
export const SHORT_SHELF = { products: 8, categories: 3 } as const;

const settingsOf = (r: Recipe) => Object.values(r.pages).flat().map((x) => x.settings);

/** Every pair of colours a shopper has to read, checked at 4.5 to 1. */
export function colourProblems(name: string, c: Recipe["colours"]): string[] {
  const pairs: [string, string, string][] = [["words on the page", c.ink, c.paper], ["quiet words on the page", c.muted, c.paper], ["quiet words on a soft band", c.muted, c.soft], ["buttons in the accent", c.onAccent, c.accent], ["the footer", c.onFooter, c.footer], ["quiet footer words", c.footerMuted, c.footer]];
  return pairs.filter(([, a, b]) => contrast(a, b) < 4.5).map(([what, a, b]) => `${name}: ${what} are too faint (${contrast(a, b).toFixed(1)} to 1)`);
}

/** The maker's own checks, before the starter tests. A recipe that fails one doesn't become a starter. */
export function recipeProblems(r: Recipe): string[] {
  const out = colourProblems(r.name, r.colours);
  const categories = new Set(r.products.flatMap((p) => [p.category, ...((p.alsoIn as string[]) || [])]));
  const need = r.shortShelf ? SHORT_SHELF : RANGE;
  if (r.products.length < need.products) out.push(`${r.name}: ${r.products.length} products, needs at least ${need.products}`);
  if (categories.size < need.categories) out.push(`${r.name}: ${categories.size} categories, needs at least ${need.categories}`);
  for (const name of categories) if (r.products.filter((p) => p.category === name || (p.alsoIn as string[] | undefined)?.includes(String(name))).length < 2) out.push(`${r.name}: only one product in ${name}`);
  if (!r.products.some((p) => p.soldOut)) out.push(`${r.name}: no sold-out product, so its sold-out page can't be checked`);
  for (const s of settingsOf(r)) if (s.imageUrl && !s.imageAlt) out.push(`${r.name}: the picture ${s.imageUrl} has no description`);
  return out;
}

export type Parts = { header: string; product: string; card: string; shop: string; footer: string; bag: string };
/** "Side by side" with the shop's name large at its foot, and without it (a mark stands there instead), are two footers. So is one whose name is the last thing on the page. */
const footerOf = (design: string, g: any) => (design === "sides" && g?.footerBigName === false ? "sides-mark" : g?.footerNameLast === true ? `${design}-last` : design);
const partsOf = (g: any): string[] => [g.headerLayout || "", g.pdpLayout || "", g.cardDesign || "", g.shopPageLayout || "", footerOf(g.footerDesign || "", g), g.cartDrawerSide || "right", `${g.headingFont}/${g.bodyFont}`, String(g.backgroundColor || "").toLowerCase()];

/** Words like "Order confirmed" and a form's mistake, readable on the paper they sit on: light ones on a dark website. */
export const statusColours = (paper: string) => luminance(paper) < 0.2
  ? { successColor: "#34d399", successTextColor: "#04150f", dangerColor: "#fb7185", warningColor: "#f5b942" }
  : { successColor: "#1f6e4c", successTextColor: "#ffffff", dangerColor: "#b33f34", warningColor: "#80651e" };

/** Every mix of the wishes, keeping those that share at most two of the eight parts with any other starter; best wishes win. */
/** The ordinary shop page (a plain grid of products) isn't a look of its own, so sharing it doesn't count. */
export function pickFrame(r: Recipe, others: { id: string; global: any }[]): Parts {
  const f = r.frame;
  const found: { frame: Parts; cost: number }[] = [];
  f.header.forEach((header, a) => f.product.forEach((product, b) => f.card.forEach((card, c) => f.shop.forEach((shop, d) => f.footer.forEach((footer, e) => f.bag.forEach((bag, g) => {
    if ([product, card, shop, footer].filter(Boolean).length + (bag !== "right" ? 1 : 0) < 2) return;
    const mine = [header, product, card, shop, footerOf(footer, r.extra), bag, `${r.fonts.heading}/${r.fonts.body}`, r.colours.paper];
    if (others.some((o) => partsOf(o.global).filter((v, i) => v === mine[i] && (i !== 3 || v)).length > 2)) return;
    found.push({ frame: { header, product, card, shop, footer, bag }, cost: a + b + c + d + e + g });
  }))))));
  if (!found.length) throw new Error(`${r.name}: no mix of parts is different enough from the finished starters`);
  return found.sort((x, y) => x.cost - y.cost)[0].frame;
}

export function makeStarter(r: Recipe, others: { id: string; global: any }[]) {
  const frame = pickFrame(r, others);
  const problems = recipeProblems(r);
  if (problems.length) throw new Error(problems.join("\n"));
  return themeFrom(r, frame);
}

/** Checkout's boxes as round as the buttons, up to a full pill. Square starters keep square boxes, and the open page style has none. */
function checkoutCorners(r: Recipe) {
  const corners = Number(r.extra?.buttonRadius ?? r.shape.corners);
  return corners > 0 && r.extra?.utilityPagesDesign !== "open" ? { checkoutInputRadius: Math.min(24, corners) } : {};
}

/** The ordinary theme entry a recipe and its chosen parts make. Mix your own (mixYourOwn.ts) uses it with the shop's own
 *  things. `roles` are colours for the parts a recipe doesn't name; the recipe's own always win. */
export function themeFrom(r: Recipe, frame: Parts, roles: Record<string, string> = {}) {
  const c = r.colours;
  const body = r.fonts.body;
  const made = (pages: Recipe["pages"]) => Object.fromEntries(Object.entries(pages).map(([page, list]) => [page, list.map((x) => ({ type: x.type, settings: { textTransform: "none", ...x.settings }, ...(x.own ? { own: true } : {}) }))]));
  return {
    id: r.id, name: r.name, mood: r.mood, palettePreset: "warehouse", font: body, buttonStyle: "solid", productCardStyle: "minimal",
    productHoverEffect: "zoom", imageAspectRatio: r.shape.photo, productColumnsDesktop: r.shape.columns, productColumnsMobile: 2, cardRadius: r.shape.corners,
    productCTA: "Add to bag", catalogLayoutStyle: "modern", showCatalogControls: true, homeLayoutTemplate: "starter-warehouse",
    content: { starterPages: r.starterPages, sampleBrand: r.brand, sampleProducts: r.products, ...(r.sizeGuide ? { sizeGuide: r.sizeGuide } : {}), ...(r.menus ? { sampleMenus: r.menus } : {}), ...(r.shelves ? { sampleShelves: r.shelves } : {}), sections: made(r.pages), ...(r.bookings ? { bookings: { notice: r.bookings.notice, sections: made(r.bookings.pages) } } : {}), productBlocks: [{ type: "tag" }, { type: "heading" }, { type: "price" }, { type: "formats" }, { type: "buy" }, { type: "details" }] },
    global: {
      ...roles, ...HOUSE, sectionReveal: "", smallPrintCase: "none", smallPrintTracking: 0, smallPrintMinSize: 13, pdpMetaSize: 14, cartLabel: "Bag", soldOutLabel: "Sold out", buttonIcons: false, announcementCase: "none", announcementTracking: 0, announcementWeight: 500, announcementFontSize: 14, catalogTitleTransform: "none", catalogHeadingCase: "none", templateHeadingCase: "none",
      headerLayout: frame.header, pdpLayout: frame.product, cardDesign: frame.card, shopPageLayout: frame.shop, footerDesign: frame.footer, cartDrawerSide: frame.bag,
      headingFont: r.fonts.heading, headingWeight: r.fonts.headingWeight, bodyFont: body, cartDrawerMetaFont: body, pdpMetaFont: body, checkoutMetaFont: body, cardPriceFont: body,
      backgroundColor: c.paper, textColor: c.ink, primaryColor: c.accent, secondaryColor: c.soft, surfaceColor: c.soft, mutedTextColor: c.muted, borderColor: c.line,
      buttonColor: c.ink, buttonTextColor: c.paper, buttonHoverBgColor: c.accent, buttonHoverTextColor: c.onAccent, buttonRadius: r.shape.corners, ...checkoutCorners(r),
      ...statusColours(c.paper), headerBg: c.paper, headerColor: c.ink, navLinkOpacity: 0.75, footerBg: c.footer, footerTextColor: c.onFooter, footerHeadingColor: c.footerMuted,
      showAnnouncement: true, announcementText: r.notice, announcementBg: c.footer, announcementColor: c.onFooter,
      cartDrawerBg: c.paper, cartDrawerText: c.ink, cartDrawerSurface: c.soft, cartDrawerBorder: c.line, cartDrawerEdgeColor: c.line, checkoutAccentColor: c.ink, checkoutBgColor: c.paper, linkColorHover: c.accent, navLinkActiveColor: c.ink,
      badgeBgPrimary: c.accent, badgeTextPrimary: c.onAccent, badgeBgSecondary: c.soft, badgeTextSecondary: c.ink, pdpPanelBorderColor: c.line,
      catalogHeading: r.shopHeading, catalogIntro: r.shopIntro, pdpChipRadius: r.shape.corners, pdpChipActiveBg: c.ink, pdpChipActiveText: c.paper,
      ...r.extra,
    },
  };
}

/** Every recipe in turn, each checked against the finished starters and the ones made before it. */
export function makeStarters(recipes: Recipe[], finished: { id: string; global: any }[]) {
  const made: ReturnType<typeof makeStarter>[] = [];
  for (const r of recipes) made.push(makeStarter(r, [...finished, ...made]));
  return made;
}
