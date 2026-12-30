// The settings behind one piece of "Photos and buying" or of the shop page's "Products" (or one of the page's other built-in parts): the same Style and
// Text & labels fields as everywhere else, picked by PIECE_SETTINGS (productPieces.ts). Pure.
import { elementTabs, fieldKind, wordsShown, type ElementTabs, type PickedField } from "./elementCatalog";
import { COPY_SCHEMA, type CopyField } from "../../features/site/storeCopy";
import type { RegionDevice } from "../../features/site/storefrontRegions";
import { STYLE_GROUPS } from "./styleSchema";
import { PIECE_SETTINGS } from "./productPieces";

/** Shop-wide looks some pieces borrow; the product page's own groups hold the rest. Region boxes have their own fields. */
const FIELDS: PickedField[] = STYLE_GROUPS.flatMap(group => group.fields.filter(f => !f.key.startsWith("regions.")).map(field => ({ group, field })));

/** Said short where the piece's own panel already says what it is about; the Style workspace keeps the full names. */
const SHORT: Record<string, string> = {
  productImageAspect: "Photo shape", showPhotoLightbox: "Click a photo to enlarge it", pdpShowTag: "Show the label", pdpTagStyle: "Label style",
  pdpShowStock: "Say how many are left", pdpEditionPicker: "How shoppers pick an edition", showQtyStepper: "Quantity box", showPdpWishlist: "Heart button",
  showPdpShipBy: "Say when it ships", showBackInStock: "Offer the sign-up box", productDetailsLayout: "Shown as", pdpDetailsPlacement: "Where they sit",
  showPdpSizeGuide: "Size guide", showPdpPolicyTab: "Shipping and returns", relatedHeadingStyle: "Heading style", relatedByArtist: "More by the same maker first",
  recentlyViewedCount: "How many to show",
  catalogHeading: "Title", catalogIntro: "A line under it", showCatalogCount: "Say how many products there are", showCollectionBreadcrumbs: "Path above a category's name",
  showCategoryChips: "A row of buttons", showShopFilterBar: "Buttons beside the title", catalogFilterLayout: "Where filters open", soldOutLast: "Sold-out products go last",
  showCardHoverPhoto: "Second photo on hover", showQuickAdd: "Quick add button", showCardWishlist: "Heart to save it", showCardRating: "Star rating",
  catalogPageSize: "Products before the button", catalogAutoLoad: "Load more while scrolling",
  announcementText: "Words", logoUrl: "Picture", logoHeight: "Picture height", cartLabel: "Word", headerButtonLink: "Where it goes",
  footerLogo: "Picture", footerSocialPlace: "Where they sit", paymentIconsFullColour: "In their own colours", showFooterLegalHeading: "Show a heading", backToTopPosition: "Which corner",
};
/** Shop-page words that read the same as the product page's own button. */
const ELSEWHERE = /^quickAdd/;

export type PieceTabs = { tabs: ElementTabs; first: PickedField[] };

/** One setting by its key, for a part that places it itself. */
export const pieceField = (key: string): PickedField | undefined => FIELDS.find(x => x.field.key === key);

export function pieceTabs(id: string, device: RegionDevice, design: any): PieceTabs {
  const spec = PIECE_SETTINGS[id] || { first: [], more: /^$/ };
  const base = elementTabs({ key: `piece:${id}`, label: "", target: spec.target || "copy:Product page", region: spec.region }, device, design);
  const tabs: ElementTabs = { ...base, words: [], wordsNarrowed: true, topicsId: id, style: [...base.style], layout: [...base.layout], visibility: [...base.visibility], required: false };
  // The part's own Show switch is the eye in the list, so it isn't offered a second time here (sizes keep theirs).
  const first = spec.first.flatMap(key => FIELDS.filter(x => x.field.key === key).slice(0, 1))
    .map(x => (SHORT[x.field.key] ? { ...x, field: { ...x.field, label: SHORT[x.field.key] } } : x));
  const seen = new Set([...spec.first, ...tabs.style, ...tabs.layout, ...tabs.visibility].map(x => (typeof x === "string" ? x : x.field.key)));
  for (const x of FIELDS) {
    if (seen.has(x.field.key) || !spec.more.test(x.field.key)) continue;
    seen.add(x.field.key);
    tabs[/^pdpShow[A-Z]/.test(x.field.key) ? "visibility" : fieldKind(x.field)].push(x);
  }
  return { tabs, first };
}

/** The Text & labels entries whose words show in `text` (read from the page). A piece only some products have is often not
 *  on the product being previewed, so it lists its own words by name (`words` in PIECE_SETTINGS) whatever the page shows. */
export function pieceCopy(id: string, design: any, text: string): CopyField[] {
  const spec = PIECE_SETTINGS[id];
  const groups = elementTabs({ key: "", label: "", target: spec?.target || "copy:Product page", region: spec?.region }, "desktop", design).copyGroups;
  const fields = COPY_SCHEMA.filter(g => groups.includes(g.group)).flatMap(g => g.fields).filter(f => spec?.target || !ELSEWHERE.test(f.key));
  const own = spec?.words;
  return own ? fields.filter(f => own.test(f.key)) : wordsShown(fields, design, text);
}
