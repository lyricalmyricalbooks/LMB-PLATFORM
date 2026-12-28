// What a setting is called in the designer's panels (calmer settings, 24 December 2026). A short name sits beside its box;
// everything else the label says ("only on computers", "0 = off", where its words are) waits behind the small "i".
// Nothing is lost: screen readers and the search still use the whole label.
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { Info, Undo2 } from "lucide-react";
import { useShopWords } from "../shopWords";

/** Names for labels that are a sentence. The sentence becomes the explanation. Book words are swapped for the shop's own. */
export const SHORT_NAMES: Record<string, string> = {
  "elementSchemes.buyCard": "Buy card", "elementSchemes.newsletter": "Newsletter",
  photoHang: "Photo hangs over",
  sentenceWords: "Button words in small letters", buttonIcons: "Icons on buttons",
  customerAccounts: "Customer accounts", showPrivacyRequestForm: "“Your data” box",
  pageGridGap: "Space between products", pageGridSpace: "Space between parts", sectionSpacing: "Space between rows", lazySections: "Faster first load",
  footerDrawing: "In the footer", notFoundDrawing: "On the missing page", phoneMenuDrawing: "In the phone menu",
  typeScaleFluid: "Smaller headings on phones", utilityPagesDesign: "Pop-ups and small pages",
  showNotFoundProducts: "Products on the missing page", checkoutEmptyProducts: "Products when the bag is empty",
  showCardHoverPhoto: "Second photo on hover", showCardSwatches: "Colour swatches", showCardCreator: "Author or artist", showCardRating: "Star ratings", showCardFormats: "Formats",
  placeholderImageUrl: "When there is no photo", photoOutline: "Photo outline", imageAspectRatio: "Photo shape",
  cardTitlePhoneMin: "Smallest text on phones", cardPriceStackPhone: "Price under the title on phones",
  showQuickAdd: "“Add to bag” on cards", showQuickView: "“Quick view” on cards", cardTagStyle: "Small tags", soldOutBadgeStyle: "Look", soldOutBadgeBg: "Badge colour",
  lowStockCardThreshold: "“Low stock” at", showQtyStepper: "Quantity buttons",
  font: "One font for everything",
  headerLayout: "Layout", navAroundLogo: "Links both sides of the logo", stickyHeaderHideOnScroll: "Hide while scrolling down", headerFloating: "Floating rounded bar",
  hideHeaderLine: "No line under the header", headerWordsSize: "Size of plain words", phoneMenuFullScreen: "Full-screen phone menu", phoneMenuWord: "“Menu” as a word", phoneMenuFooterColours: "Footer colours in the menu",
  showSocialInMobileMenu: "Social icons in the phone menu", showStoreChromeOnUtilityPages: "Header on small pages",
  headerTransparency: "See-through", announcementDismissible: "Close button",
  headerActionsAsWords: "Search and bag as words", phoneHeaderBagOnly: "Only menu, name and bag", phoneLogoFirstWord: "Short name on phones", showSocialInHeader: "Social icons",
  hideHeaderBookings: "Hide Book a time", hideHeaderEvents: "Hide Events", hideHeaderClasses: "Hide Classes", hideHeaderSupport: "Hide Support",
  footerNameFit: "Name edge to edge", footerSignup: "Newsletter sign-up", showFooterBrandDivider: "Line beside the logo",
  footerPaddingY: "Around the links", footerPaddingYMobile: "Around the links, phones", footerBarPaddingY: "Around the bottom row",
  showFooterAccentLine: "Coloured line on top", footerGroupHeadingsAccent: "Coloured headings",
  showFooterConnect: "“Participate & connect” links", hideNewsletter: "Hide the sign-up box", hideRecentlyViewed: "Hide “Recently viewed”", paymentIconsFullColour: "Payment icons in colour",
  showFooterAdminLink: "“Admin” link", showBackToTop: "“Back to top” button", footerSocialBoxes: "Icons in square buttons",
  logoTint: "Recolour the logo", logoHoverColor: "Colour when pointed at",
  showShopFilterBar: "Filter bar", soldOutLast: "Sold out goes last", catalogStateInUrl: "Remember search and filters",
  catalogPageSize: "How many first", catalogAutoLoad: "Load more by itself", showCatalogControls: "Show this bar", shopControlsStyle: "Look",
  catalogNavGapDesktop: "Space between links", catalogNavGapMobile: "Space between links, phones",
  navLineMode: "When links don’t fit", navFlatSubcategories: "Sub-categories as links", navDropdownLayout: "Drop-down style", navDropdownHideAll: "Hide the “All” link",
  headerMenuPanelBg: "Panel background", headerMenuPanelTextColor: "Panel links", headerMenuPanelBorderColor: "Panel outline", headerMenuPanelRadius: "Panel corners",
  pdpDetailLines: "Lines and boxes", pdpGalleryWide: "Wide photos after the third", showProductVideos: "Videos",
  pdpQtyBesideCta: "Quantity beside the button", pdpDeliveryLine: "Delivery line", pdpDeliveryLink: "Delivery line goes to", pdpShowDetailIcons: "Icons beside headings",
  showPdpArtistLinks: "Artist links", showPdpWishlist: "Wishlist heart", showBackInStock: "“Notify me” box", showPdpTaxNote: "Tax and shipping note",
  pdpDescriptionFold: "“Read more”", showPdpReleaseCountdown: "Release countdown", showPdpPaymentIcons: "Payment icons", showPdpInBag: "“Already in your bag”",
  showPdpFreeShipping: "Free-shipping line", showPdpShipBy: "Ships-by line", showPdpPickup: "Pickup line", showPdpBulkQuote: "“Ask for a bulk quote”", showPdpAskQuestion: "“Ask a question”",
  showPdpArtistBio: "Artist bio tab", showPdpSizeGuide: "Size guide tab", showPdpPolicyTab: "Shipping & returns tab", lowStockProductThreshold: "“Only N left” at",
  pdpShowBuyNow: "“Buy it now”", pdpShowExpressCheckout: "Apple Pay and Google Pay", pdpShowPayLater: "Pay-over-time line", pdpShowBuyBoxTrust: "Stock and returns summary", pdpShowStock: "Stock line",
  pdpSwatchStyle: "Sizes and colours", pdpThumbFill: "Fill the width", pdpPhotoBorderColor: "Frame colour", pdpShowCaption: "Caption under the photo",
  pdpDescSizeMobile: "Text size on phones", pdpRuledText: "Lines between paragraphs", pdpDescBlockGap: "Space around headings",
  pdpShowBackLink: "“Back” link", pdpShowBackArrow: "Arrow before “Back”",
  showSalePercent: "Saving on the sale badge", showDetailBadges: "Badges from your details", density: "Space around sections",
  showOrderNote: "Order note", showGiftOption: "“This is a gift”", showThanksOffer: "One more thing, after paying", hideCheckoutAddressUnit: "Hide the apartment box",
  hideAddressSuggestions: "No address suggestions", checkoutPinnedCountries: "Countries shown first", checkoutSummaryOpenOnPhones: "Summary open on phones", hidePayButtonTotal: "No total on Pay",
  alwaysShowDiscountBox: "Discount box always open", showCheckoutAutoDiscountHint: "Say when an offer is better", hideCheckoutFreeShipNudge: "Hide the free-shipping line",
  hideCheckoutLowStock: "Hide “only N left”", hideCheckoutPolicyLinks: "Hide the policy links", requireCheckoutTerms: "“I agree” before paying",
  checkoutBrandAccent: "Accent on the last word", checkoutPageTitleSize: "“Checkout” heading size", checkoutShowPageTitle: "Big “Checkout” heading", checkoutSectionMarker: "Heading marker", checkoutMarkerColor: "Marker colour",
  showCheckoutTrustRow: "Trust row", checkoutPayShadow: "Shadow", checkoutPhonePayBar: "Pay stays in sight on phones",
  checkoutSlipShowDate: "Today’s date", checkoutSlipPerforation: "Dashed tear line", showCheckoutReassurance: "“Carefully packed” box", checkoutSlipShowFooter: "Coloured strip",
  cartDrawerShowCount: "Item count", cartDrawerShowThumbs: "Photos", cartDrawerShowPreorder: "Pre-order note", cartDrawerShowLineOptions: "Extras and gift details", cartDrawerShowSaveForLater: "“Save for later”",
  cartDrawerShowUpsell: "Show a suggestion", cartDrawerUpsellShadow: "Shadow", cartDrawerShowDiscountCode: "Discount code box", showCartTrustBadges: "Trust badges", cartDrawerCheckoutShadow: "Shadow on the button",
  cartDrawerShowExpress: "Express checkout", cartDrawerShowTermsCheckbox: "Terms tick box", cartDrawerShowEmptyButton: "“Continue shopping”", cartDrawerEmptyPicksCount: "How many suggestions",
  templateRuleWidth: "Ruled lines", templateCardTilt: "Tilted cards", showCollectionBreadcrumbs: "Breadcrumbs", showUnderConstructionAdmin: "“Admin” button",
  fullWidth: "Run to the screen edges", pageGrid: "One grid for the whole page", pageGridSide: "Space at the sides", pageGridRow: "Space between rows", contentWidthMode: "Set the width by",
  headerStyle: "See-through amount", transparentHeader: "See-through over the first photo", headerOnPhoto: "On the opening photo", stickyHeader: "Stays at the top", navStyle: "Link style", phoneMenuLinkSize: "Size of the links", phoneMenuFoldSubs: "Fold sub-categories",
  showMobileNavigation: "Phone navigation", showSecondaryNavigation: "Second row of links", showHeaderButton: "Extra button", headerButtonLink: "Extra button goes to", headerSearch: "Search box",
  announcementCountdownWithin: "Start counting", announcementCountdown: "Countdown", cardPriceLayout: "Name and price", catalogCardRuleWidth: "Line above the title", showCardWishlist: "Heart button", showPriceOnHover: "Price only on hover",
  footerSignupSize: "Size of the sign-up line", footerNavigationLayout: "Link layout", footerLinksAlign: "Where the links sit", footerBrandAlign: "Logo and name position", footerBrandVAlign: "Centred logo lines up with", footerBrandCenterMobile: "Centre the logo on phones",
  footerColumns: "Several columns", footerLayout: "Columns", footerShowEmail: "Your email", showFooterHours: "Opening hours", footerPaymentIconOpacity: "Strength", footerPaymentIconHoverOpacity: "Strength when pointed at", footerPaymentIconColor: "One colour", showFooterLegalHeading: "Heading over the legal links", backToTopPosition: "Button corner",
  shopFilterBarCounts: "How many each button finds", shopFilterBarInStock: "“In stock” button", categoryChipsShowPages: "Menu pages as chips",
  searchResultLimit: "Most results", searchNewInCount: "New products before typing", searchArtistLimit: "Most artists", searchCategoryLimit: "Most categories", searchTryLimit: "Suggested categories", showSearchSeeAll: "“See all results” link", showRecentSearches: "Recent searches", searchSuggestions: "Popular searches",
  catalogImageFocalX: "What stays in view, across", catalogImageFocalY: "What stays in view, down", showPdpMagnifier: "Zoom follows the mouse", pdpMagnifierLevel: "How many times bigger", showPhotoLightbox: "Click to enlarge", showAmbientGlow: "Glow behind the photo",
  pdpSaleCountdownWithin: "Sale counting starts", pdpReleaseCountdownWithin: "Release counting starts", pdpDescriptionFoldLines: "Lines before the button", pdpShipByDays: "Working days you need", pdpShipByCutoff: "Cut-off hour", pdpShipByCountdownHours: "“Order within” shows", pdpShipByClosedDays: "Days you don’t send",
  pdpListBg: "“On the list” background", pdpListText: "“On the list” words", pdpEarlyBg: "Early access background", pdpEarlyText: "Early access words", pdpTabOrder1: "First tab", pdpTabOrder2: "Second tab", pdpTabOrder3: "Third tab", pdpTabOrder4: "Fourth tab", pdpTabOrder5: "Fifth tab",
  recentlyViewedCount: "Recently viewed", pdpRuledRows: "Each on its own line", pdpStickyBar: "Bar that stays in sight", pdpStickyPhoneOnly: "That bar on phones only", pdpStockColor: "Stock dot colour", pdpSwatchSize: "Colour dot size", pdpSwatchShape: "Colour dot shape", pdpChipShowPrice: "Price on each edition",
  pdpChipActiveBg: "Picked background", pdpChipActiveText: "Picked text colour", pdpChipSoldOutStrike: "Strike through sold out", pdpFieldFocusColor: "Border while typing", pdpViewerShade: "Behind the photo", pdpRuledEveryLine: "Notebook lines", newBadgeDays: "New for how many days",
  hideCheckoutPaymentTotal: "Hide the total beside payment", hideCheckoutExpressWallets: "Hide Apple Pay and Google Pay", hideCountryFlags: "Hide flags", showCheckoutDiscountBox: "Discount box", showCheckoutGiftCardBox: "Gift card box",
  cartAddNoticeSeconds: "Notice closes after", cartDrawerShowSavings: "Sale savings", cartDrawerShippingPreviewLayout: "Shipping cost shows", cartDrawerShowShippingPreview: "Shipping cost", cartDrawerShowOrderNote: "Order note", cartDrawerShowShipBy: "Ships-by line", cartTabReminder: "Remind in the browser tab", cartDrawerShowSummary: "Subtotal and shipping", cartDrawerBackdropColor: "Page dimming", cartDrawerBackdropBlur: "Page blur",
  underConstructionSignup: "“Tell me when you open”", underConstructionDate: "Opening date",
};

/** Words a name repeats from the list it sits in ("Announcement text color" under Announcement bar). */
const REPEATED: [RegExp, RegExp][] = [
  [/^announcement/, /^announcement /i], [/^(card(Title|Price)|product(Title|Price))/, /^card /i], [/^cartDrawer/, /^bag /i],
  [/^pdpDesc/, /^description /i], [/^checkoutSlip/, /^order slip /i], [/^popup/, /^pop-up /i], [/^navDropdown/, /^drop-down /i],
  [/^catalogMasthead/, /^masthead /i], [/^showFooter/, /^footer /i],
];

/** "(Google Fonts)" and the like: true, but nothing an owner needs. */
const NOISE = /^\s*(google fonts|proportions|cards)\s*$/i;
const upperFirst = (s: string) => s.replace(/^[“"]?./, c => c.toUpperCase());

/**
 * A label cut into its name and the rest: bracketed notes, whatever follows a dash, and the words before a colon or a dot
 * (the part it belongs to, which the list's own title already says). A phone's own setting always says "on phones".
 */
export function fieldName(label: string, key?: string): { name: string; hint: string } {
  const full = label.trim(), short = key ? SHORT_NAMES[key] : undefined;
  if (short) return { name: short, hint: short.toLowerCase() === full.toLowerCase() ? "" : full };
  const notes: string[] = [];
  let name = "", depth = 0, note = "";
  for (const c of full) {
    if (c === "(") { if (depth++ === 0) { note = ""; continue; } }
    else if (c === ")" && depth && --depth === 0) { notes.push(note); continue; }
    if (depth) note += c; else name += c;
  }
  if (depth) return { name: full, hint: "" };
  const dash = name.search(/ — | – /);
  if (dash > 0) { notes.unshift(name.slice(dash + 3)); name = name.slice(0, dash); }
  const sized = name.match(/\s*·\s*(desktop|phone|tablet)\s*$/i);
  if (sized) { name = name.slice(0, sized.index); notes.unshift(sized[1]); }
  const part = key?.startsWith("regions.") ? name.lastIndexOf(" · ") : -1, colon = part < 0 ? name.indexOf(": ") : -1;
  if (part > 0) { notes.unshift(name.slice(0, part)); name = name.slice(part + 3); }
  else if (colon > 0) { notes.unshift(name.slice(0, colon)); name = name.slice(colon + 2); }
  name = name.replace(/\s+/g, " ").replace(/\s+([,.;:…])/g, "$1").trim();
  const repeated = key && REPEATED.find(([keys, words]) => keys.test(key) && words.test(name));
  if (repeated) name = name.replace(repeated[1], "");
  name = name.replace(/^show (?!or\b)(?=\S{3})/i, "").replace(/\bcolor(s?)\b/g, "colour$1").replace(/\bColor(s?)\b/g, "Colour$1");
  if (!name) return { name: full, hint: "" };
  const phones = notes.findIndex(n => /^\s*(on )?(phones?|mobile)\b/i.test(n));
  if (phones >= 0) { if (!/phone/i.test(name)) name += " on phones"; notes[phones] = notes[phones].replace(/^\s*(on )?(phones?|mobile)( only)?[\s,;:]*/i, ""); }
  const wide = notes.findIndex(n => /^\s*desktop\b/i.test(n));
  if (wide >= 0) notes[wide] = ["On computers", notes[wide].replace(/^\s*desktop[\s,;:]*/i, "")].filter(Boolean).join(", ");
  return { name: upperFirst(name), hint: notes.map(n => n.trim()).filter(n => n && !NOISE.test(n)).map(upperFirst).join(". ") };
}

/** Lists that mix parts (search results, "What I've changed") say the whole name, so "Text colour" is never a riddle. */
export const WholeNameContext = createContext(false);

/** What a setting's surroundings know about it: that it was changed, how to put it back, and a note of its own. */
export type FieldState = { /** Its name inside a topic, where the topic says what it is about. */ name?: string; hint?: string; undo?: { /** The whole sentence, for screen readers. */ label: string; /** What pointing at it says. */ tip: string; run: () => void } };
export const FieldStateContext = createContext<FieldState | null>(null);

/** The name of a setting with its "i" and, once changed, the arrow that puts it back. Goes first in a `.studio-row`. */
export function FieldName({ label, fieldKey, htmlFor, state, children }: { label: string; fieldKey?: string; htmlFor?: string; state?: FieldState | null; children?: ReactNode }) {
  const around = useContext(FieldStateContext), about = state === undefined ? around : state;
  const shopWords = useShopWords(), id = useId();
  const [open, setOpen] = useState(false);
  const whole = useContext(WholeNameContext);
  const cut = whole ? { name: wholeName(label), hint: "" } : fieldName(label, fieldKey), name = shopWords(!whole && about?.name || cut.name);
  const hint = [cut.hint, about?.hint].filter(Boolean).map(h => h!.replace(/\.?$/, ".")).join(" ");
  return <>
    <span className="studio-row-name" data-changed={about?.undo ? "" : undefined}>
      <label htmlFor={htmlFor}>{name}</label>
      {hint && <button type="button" className="studio-row-info" aria-label={`About ${name}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}><Info size={14} aria-hidden="true" /></button>}
      {about?.undo && <button type="button" className="studio-reset studio-row-undo" aria-label={about.undo.label} title={about.undo.tip} onClick={about.undo.run}><Undo2 size={14} aria-hidden="true" /></button>}
      {children}
    </span>
    {hint && <p className="studio-row-hint" id={id} hidden={!open}>{hint}</p>}
  </>;
}

/** The label as it is, without its bracketed notes. */
export const wholeName = (label: string) => label.replace(/\s*\((?!s\))[^()]*\)/g, "").trim() || label;

/** A drop-down sits beside its name when every choice fits there, and under it when one wouldn't. */
export const choicesFit = (options: { label: string }[]) => options.every(o => o.label.replace(" (default)", "").length <= 17);
