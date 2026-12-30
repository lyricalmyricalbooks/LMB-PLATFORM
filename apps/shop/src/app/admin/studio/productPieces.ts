// "Photos and buying" in Studio (product page, option A, 22 December 2026): the pieces beside the photos, as an owner
// sees them. The data is the older `productInfoBlocks` list (features/site/productBlocks.ts); this module gives the
// pieces their plain names, says what each may do, and moves them the way they look on the page. Pure.
import {
  addBlock, isBuiltIn, isRequired, productBlocks, removeBlock, toggleBlock,
  type CustomBlockType, type ProductBlock,
} from "../../features/site/productBlocks";
import { writeDesignValue } from "../../features/site/designModel";
import { photosOnTop, productPageLayout } from "../../features/site/productPageStyle";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { displayValue } from "../../features/site/dynamicSources";

/** The photo column: picked on the page like a piece, but always there and never moved (the layout places it). */
export const PHOTOS_PIECE = "photos";

const NAMES: Record<string, string> = {
  photos: "Photos", tag: "Category label", heading: "Title", price: "Price and stock", formats: "Colours and sizes",
  boxSet: "What's in the set", addOns: "Extras", giftCard: "Gift card details", buy: "Add to bag", backInStock: "Back-in-stock sign-up",
  details: "Description and details", text: "Short note", collapsible: "Fold-out note", badge: "Badge", lookInside: "Look inside",
  customField: "Your own detail", divider: "Line",
};
/** `books`: a bookshop's choices are editions, not colours. */
export const pieceName = (type: string, books = false): string => (type === "formats" && books ? "Editions and formats" : NAMES[type] || "Piece");

/** The words an added piece shows, under its name in the list. */
export function pieceWords(block: ProductBlock): string {
  const s = block.settings || {};
  return String(displayValue(s.bold || s.heading || s.label || s.text) || "").replace(/\s+/g, " ").trim().slice(0, 60);
}

/** Built-in pieces that only some products have: kept out of the everyday list, in one fold of their own. */
const SOMETIMES: Record<string, string> = {
  boxSet: "Shown on a set made of several products", addOns: "Shown when a product has extras to choose",
  giftCard: "Shown on gift cards", backInStock: "Shown when a product is sold out",
};
export const isSometimes = (type: string): boolean => type in SOMETIMES;
export const sometimesHint = (type: string): string => SOMETIMES[type] || "";

/** The description sits in its own tabs or rows under the card, wherever it is in the list, unless the details are plain sections. */
export const detailsApart = (look: any): boolean => (look?.productDetailsLayout || "tabs") !== "sections";

export const pieceList = (design: any, surface: string): ProductBlock[] => productBlocks(resolveProductDesign(design, surface));

/** A piece by id. The page calls the description "details" even where the saved list gave it another id. */
export const findPiece = (list: ProductBlock[], id: string | null | undefined): ProductBlock | undefined =>
  id ? list.find(b => b.id === id) || (id === "details" ? list.find(b => b.type === "details") : undefined) : undefined;

/** An everyday piece with the sometimes-pieces that travel with it: extras stay right before Add to bag, wherever it goes. */
type Unit = { head: ProductBlock; blocks: ProductBlock[] };
function units(list: ProductBlock[]): Unit[] {
  const out: Unit[] = [];
  let waiting: ProductBlock[] = [];
  for (const b of list) {
    if (b.type === "backInStock" && out.length && !waiting.length) out[out.length - 1].blocks.push(b);
    else if (isSometimes(b.type)) waiting.push(b);
    else { out.push({ head: b, blocks: [...waiting, b] }); waiting = []; }
  }
  if (waiting.length) { if (out.length) out[out.length - 1].blocks.push(...waiting); else return list.map(head => ({ head, blocks: [head] })); }
  return out;
}
const flat = (list: Unit[]) => list.flatMap(u => u.blocks);

/** The rows of "Pieces, in order", top to bottom. */
export const pieceRows = (list: ProductBlock[], apart: boolean): ProductBlock[] =>
  units(list).map(u => u.head).filter(b => !(apart && b.type === "details"));

/** The list after its rows were dragged into a new order (`ids`, top to bottom); anything not named keeps its place at the end. */
export function reorderPieces(list: ProductBlock[], ids: string[]): ProductBlock[] {
  const all = units(list), named = ids.map(id => all.find(u => u.head.id === id)).filter(Boolean) as Unit[];
  return flat([...named, ...all.filter(u => !named.includes(u))]);
}

/** Where a piece lands one step up or down: past the next piece that shows. Lines stay where they are; a line itself moves one row. */
function stepTarget(all: Unit[], i: number, by: 1 | -1, apart: boolean): number {
  for (let j = i + by; j >= 0 && j < all.length; j += by) {
    const b = all[j].head;
    if (all[i].head.type === "divider") return j;
    if (b.type !== "divider" && !b.hidden && !(apart && b.type === "details")) return j;
  }
  return -1;
}
export function movePiece(list: ProductBlock[], id: string, by: 1 | -1, apart: boolean): ProductBlock[] {
  const all = units(list), i = all.findIndex(u => u.head.id === id);
  if (i < 0) return list;
  const j = stepTarget(all, i, by, apart);
  if (j < 0) return list;
  const next = [...all];
  [next[i], next[j]] = [next[j], next[i]];
  return flat(next);
}
/** Dropped on another piece on the page: it goes right before it. */
export function movePieceBefore(list: ProductBlock[], id: string, beforeId: string, apart: boolean): ProductBlock[] {
  const all = units(list), moving = all.find(u => u.head.id === id), before = all.find(u => u.blocks.some(b => b.id === beforeId));
  if (!moving || !before || moving === before || apart && [moving, before].some(u => u.head.type === "details")) return list;
  return flat(all.filter(u => u !== moving).flatMap(u => (u === before ? [moving, u] : [u])));
}

export type PieceLock = "duplicate" | "hide" | "delete";
export type PieceActions = { up: boolean; down: boolean; hidden: boolean; locked: PieceLock[] };
/** What a piece's bar may offer; null when there is nothing to offer (the photos, and details that sit on their own). */
export function pieceActions(list: ProductBlock[], id: string, apart: boolean): PieceActions | null {
  const block = findPiece(list, id);
  if (!block || apart && block.type === "details") return null;
  const all = units(list), i = all.findIndex(u => u.head.id === block.id);
  return {
    up: i >= 0 && stepTarget(all, i, -1, apart) >= 0, down: i >= 0 && stepTarget(all, i, 1, apart) >= 0, hidden: Boolean(block.hidden),
    locked: [...(isBuiltIn(block.type) ? ["duplicate", "delete"] as const : []), ...(isRequired(block.type) ? ["hide"] as const : [])],
  };
}
export function applyPieceAction(list: ProductBlock[], id: string, action: string, apart: boolean): ProductBlock[] {
  const block = findPiece(list, id), can = pieceActions(list, id, apart);
  if (!block || !can || can.locked.includes(action as PieceLock)) return list;
  if (action === "up" || action === "down") return movePiece(list, block.id, action === "up" ? -1 : 1, apart);
  if (action === "hide") return toggleBlock(list, block.id);
  if (action === "delete") return removeBlock(list, block.id);
  if (action === "duplicate") {
    const made = addBlock(list, block.type as CustomBlockType, list.indexOf(block) + 1);
    return made.list.map(b => (b.id === made.id ? { ...block, id: made.id } : b));
  }
  return list;
}
/** A new piece goes right after Add to bag (and its sign-up box): seen at once, and above the description. */
export function addPiece(list: ProductBlock[], type: CustomBlockType | "divider"): { list: ProductBlock[]; id: string } {
  const all = units(list), at = all.findIndex(u => u.head.type === "buy");
  return addBlock(list, type, at < 0 ? list.length : flat(all.slice(0, at + 1)).length);
}

export const writePieces = (design: any, surface: string, next: ProductBlock[] | undefined): any =>
  writeDesignValue(design, "productInfoBlocks", next, { surface });

// ── layouts ───────────────────────────────────────────────────────────────────────────────
export type PhotoLayout = "left" | "right" | "top" | "column";
export const PHOTO_LAYOUTS: { id: PhotoLayout; label: string }[] = [
  { id: "left", label: "Photo on the left" }, { id: "right", label: "Photo on the right" },
  { id: "top", label: "Big photo on top" }, { id: "column", label: "Photos in a column" },
];
/** How the photos themselves are laid out, wherever they sit. "column" above is the third way ("stack"). */
export const PHOTO_WAYS = [{ id: "grid", label: "Photos in a grid" }, { id: "slider", label: "One big photo with small ones to pick from" }] as const;
export type PhotoWay = (typeof PHOTO_WAYS)[number]["id"];
/** The layout the page has now, or null for a design with an arrangement of its own (Magazine: words first). */
export function photoLayout(look: any): PhotoLayout | null {
  const design = productPageLayout(look);
  if (design === "editorial") return null;
  if (photosOnTop(look) || design === "hero") return "top";
  if (look?.productImageLayout === "stack") return "column";
  return look?.productContentPosition === "left" ? "right" : "left";
}
/** The settings a layout stands for. Colours, words and pieces are never touched. */
export function layoutSettings(look: any, layout: PhotoLayout): Record<string, string> {
  const own = productPageLayout(look);
  return {
    productContentPosition: layout === "right" ? "left" : layout === "top" ? "below" : "right",
    productImageLayout: layout === "column" ? "stack" : look?.productImageLayout === "stack" ? "slider" : look?.productImageLayout || "slider",
    // The two designs that place the photos themselves give way to the plain open one.
    ...(own === "editorial" || own === "hero" && layout !== "top" ? { pdpLayout: "open" } : {}),
  };
}

// The shop page's pieces (shopPagePieces.ts) start with "shop" and name where their words live (`target`).
// ── settings ──────────────────────────────────────────────────────────────────────────────
/** What each piece's settings start with, and what waits under More choices. Keys of styleSchema.ts. */
export const PIECE_SETTINGS: Record<string, { first: string[]; more: RegExp; region?: string; words?: RegExp; target?: string }> = {
  main: { first: [], more: /^(pdpLayout|productAlignment|elementSchemes\.buyCard|pdpCard|pdpRuledRows|pdpShowBackLink|pdpShowBackArrow|pdpShowBreadcrumb|pdpMeta|pdpStickyBar|pdpStickyPhoneOnly)/ },
  photos: { first: ["productImageAspect", "productImageFit", "showPhotoLightbox"], more: /^(productImage(?!Layout)|productPhotoOutline|pdpThumb|pdpPhoto|pdpShowCaption|productBorderRadius|showZoom|showPdpMagnifier|pdpMagnifier|showProductVideos|pdpViewer|showAmbientGlow|glowIntensity)/ },
  tag: { first: ["pdpShowTag", "pdpTagStyle"], more: /^showDetailBadges$/ },
  heading: { first: ["productTitleSize", "productAlignment"], more: /^(pdpTitle|productSubtitleWeight|showPdpArtistLinks)/ },
  price: { first: ["pdpShowStock"], more: /^(pdpPrice|pdpShowPayLater|pdpStock|lowStockProductThreshold|showPdpTaxNote|showPdpSaleCountdown|pdpSaleCountdownWithin|showPdpReleaseCountdown|pdpReleaseCountdownWithin|showPdpLaunchCountdown)/ },
  formats: { first: ["pdpSwatchStyle", "pdpEditionPicker"], more: /^(pdpSwatch|pdpChip)/ },
  addOns: { first: [], more: /^pdpField/, region: "productAddOns", words: /^pdpAddOn/ },
  giftCard: { first: [], more: /^pdpField/, region: "productGiftCardForm", words: /^pdpGift/ },
  boxSet: { first: [], more: /^$/, region: "productBoxSet", words: /^pdpBoxSet/ },
  buy: { first: ["showQtyStepper", "showPdpWishlist", "showSocialShare", "showPdpShipBy"], more: /^(addToBagLabel|productCta(?!$)|pdpShowBuyNow|pdpShowExpressCheckout|pdpShowBuyBoxTrust|pdpShipBy(Days|Cutoff|CountdownHours|ClosedDays)$|showPdp(Pickup|InBag|AskQuestion|BulkQuote|PaymentIcons|FreeShipping|OrderLimit|EarlyAccess|LaunchList|LaunchCountdown)|pdpEarly|pdpList|showBundleWidget|productBundle|showComingSoonSignup)/ },
  backInStock: { first: ["showBackInStock"], more: /^pdpAlert/, words: /^alert[A-Z]/ },
  details: { first: ["productDetailsLayout", "pdpDetailsPlacement", "showPdpSizeGuide", "showPdpPolicyTab"], more: /^(productDetailsLayoutPhone|pdpDetailLines|pdpTab|pdpPanel|pdpSpecs|showSpecs|showPdpArtistBio|showPdpEditionDetails|showPdpFacts|pdpShowDetailIcons|pdpDesc|pdpRuled(Text|EveryLine))/ },
  text: { first: [], more: /^$/ }, collapsible: { first: [], more: /^$/ }, badge: { first: [], more: /^$/ },
  lookInside: { first: [], more: /^$/ }, customField: { first: [], more: /^$/ }, divider: { first: [], more: /^$/ },
  ProductRelatedSection: { first: ["relatedLook", "relatedLimit", "relatedHeadingStyle", "relatedByArtist"], more: /^$/, region: "relatedBooks" },
  ProductReviewsSection: { first: [], more: /^reviews/, region: "productReviews", target: "style:reviewsLayout|copy:Reviews" },
  ProductRecentSection: { first: ["recentlyViewedCount"], more: /^$/, region: "recentRow" },
  shopMain: { first: [], more: /^(productColumnsMobile|catalogGridGap|shopWall(Large|Words|WordsAfter)|row(NameSize|Height|LineWidth|Photos)|wall(CellHeight|LineWidth|LargeColor|WordsColor))$/, words: /^$/ },
  shopTitle: { first: ["catalogHeading", "catalogIntro", "showCatalogCount"], more: /^(catalogHeading(?!$)|showCollectionBreadcrumbs$)/, words: /^(catalogCount|breadcrumb(Home|Separator))/, target: "copy:Catalog & empty states|copy:Collection & wishlist pages" },
  shopCategories: { first: ["showCategoryChips", "showShopFilterBar"], more: /^(shopFilterBar|categoryChip)/, words: /^(catalogAllCategories|filterInStock)$/, target: "copy:Catalog & empty states|copy:Search & filters" },
  shopFilter: { first: ["catalogFilterLayout", "soldOutLast"], more: /^(shopControlsStyle|catalogStateInUrl)$/, words: /^filter(?!Bar)/, target: "copy:Search & filters" },
  shopCards: {
    first: ["showCardHoverPhoto", "showQuickAdd", "showCardWishlist", "showCardRating"],
    more: /^(card(?!PriceLayout)|showCard|productCardStyle|placeholderImageUrl|lowStockCardThreshold|productHoverEffect|imageAspectRatio|photoOutline|productCTA|showPriceOnHover|quickAddStyle|showQuickView|showSoldOutBadge|soldOut(Badge|Photo)|showCollectionMeta|show(SaleBadge|SalePercent|NewBadge|PreorderBadge|ComingSoonBadge)|saleBadgeLabel|newBadge|badge(Bg|Text)Primary|lowInventoryColor|catalog(CardRuleWidth|PriceStyle|TitleTransform|ImageF)|product(Title|Price)Color)/,
    words: /^(catalogEmpty|catalogSoon|quickView(Button|Aria)|quickAdd|cardRating|saleBadgePercent|onlyLeft)/, target: "copy:Catalog & empty states|copy:Product page",
  },
  shopMore: { first: ["catalogPageSize", "catalogAutoLoad"], more: /^$/, region: "catalogShowMore", words: /^catalogShow(More|ingCount)$/, target: "copy:Catalog & empty states" },
  // The header's pieces (headerPanel.ts, StudioHeaderPart.tsx); what their own buttons write is left out here.
  hdrMain: { first: [], more: /^(headerStyle|stickyHeader|headerFloating|transparentHeader|headerOnPhoto|headerBg|headerColor|logoPosition|navAroundLogo|phoneCompactHeader|phoneHeaderBagOnly|hideAdminLink|showStoreChromeOnUtilityPages|elementSchemes\.header$|catalogHeader)/, words: /^$/, target: "copy:Header" },
  hdrAnnouncement: { first: ["announcementText"], more: /^announcement/, words: /^announce/, target: "copy:Header" },
  hdrLogo: { first: ["logoUrl", "logoHeight"], more: /^(logo(?!Position)|wordmark|brandTransform|phoneLogoFirstWord|catalogMasthead)/, words: /^$/, target: "copy:Header" },
  hdrLinks: { first: [], more: /^(nav(?!ShopLink|LinkTransform|AroundLogo)|headerMenuPanel|showSecondaryNavigation|showMobileNavigation|mobileNav|phoneMenu|showSocialInMobileMenu|catalogNav)/, words: /^$/, target: "copy:Header" },
  hdrLink: { first: [], more: /^$/, words: /^$/, target: "copy:Header" },
  hdrSearch: { first: [], more: /^search/, words: /^search(?!Placeholder)/, target: "copy:Search & filters" },
  hdrBag: { first: ["cartLabel"], more: /^catalogCart/, words: /^ariaCart$/, target: "copy:Header" },
  hdrButton: { first: ["headerButtonLink"], more: /^$/, words: /^$/, target: "copy:Header" },
  hdrBookings: { first: [], more: /^bookings?(Lead|Header)/, words: /^$/, target: "copy:Header" },
  // The footer's pieces (footerPanel.ts, StudioFooterPart.tsx).
  ftrMain: { first: [], more: /^(footer(Bg|Columns|Layout|PaddingY|TextSize|TextColor|HeadingColor|LinkHoverColor|DividerColor|Accent|GiantSize|NameFit)|showFooter(Dividers|AccentLine)|elementSchemes\.footer$)/, words: /^$/, target: "copy:Footer" },
  ftrBrand: { first: ["footerLogo"], more: /^(footer(Logo|Brand)|showFooterBrandDivider)/, words: /^$/, target: "copy:Footer" },
  ftrSignup: { first: [], more: /^$/, region: "newsletterPanel", words: /^newsletter(Loading|Success|Error)$/, target: "copy:Newsletter" },
  ftrLinks: { first: [], more: /^footer(LinksAlign|ColumnGap|LinkGap|NavigationLayout|GroupHeadingsAccent)$/, words: /^$/, target: "copy:Footer" },
  ftrLink: { first: [], more: /^$/, words: /^$/, target: "copy:Footer" },
  ftrContact: { first: [], more: /^$/, words: /^footer(LocationHeading|LinkContact|EmailAria)$/, target: "copy:Footer" },
  ftrSmall: { first: [], more: /^(showFooterAdminLink|showPoweredBy|footerBarPaddingY)$/, words: /^(footer(SoldBy|CookieSettings|Admin)|poweredBy)$/, target: "copy:Footer|copy:Header" },
  ftrSocial: { first: ["footerSocialPlace"], more: /^footerSocial/, words: /^footerSocialAria$/, target: "copy:Footer" },
  ftrPayment: { first: ["paymentIconsFullColour"], more: /^footerPaymentIcon/, words: /^$/, target: "copy:Footer" },
  ftrPolicies: { first: ["showFooterLegalHeading"], more: /^$/, words: /^(footerLegalHeading|policyTitle)/, target: "copy:Footer" },
  ftrHours: { first: [], more: /^$/, words: /^$/, target: "copy:Footer" },
  ftrCurrency: { first: [], more: /^$/, words: /^footerCurrency/, target: "copy:Footer" },
  ftrLanguage: { first: [], more: /^$/, words: /^$/, target: "copy:Footer" },
  ftrTop: { first: ["backToTopPosition"], more: /^$/, words: /^$/, target: "copy:Footer" },
  ...Object.fromEntries(["Events", "Classes", "Support", "Account", "Saved", "Currency", "Theme", "Social"].map(id => [`hdr${id}`, { first: [], more: /^$/, words: /^$/, target: "copy:Header" }])),
};
