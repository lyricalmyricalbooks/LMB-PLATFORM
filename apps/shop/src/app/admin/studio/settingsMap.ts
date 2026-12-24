// How Studio presents its (very many) controls to a shop owner — a pure, UI-free map.
//
// Nothing here adds or removes a control: it only decides WHERE each existing Theme setting and
// Text & labels group appears (task-based headings, sub-sections inside big groups) and which values
// differ from the defaults ("changed" badges, "What I've changed", Reset to default). Every
// STYLE_GROUPS / COPY_SCHEMA group must sit under exactly one heading (settingsMap.test.ts), and any
// field not listed in a sub-section still shows under "More settings", so editing power is unchanged.

import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import type { StudioOverlay } from "../../features/site/studioOverlay";
import { readStyle, STYLE_GROUPS, type StyleField, type StyleGroup } from "./styleSchema";
import { withFeatureSubsections } from "../../features/site/extras/featureKit";
import { STOREFRONT_FEATURES } from "../../features/site/extras/registry";

/** Studio-only categories that are not STYLE_GROUPS (they have bespoke panels in StudioEditor). */
export const EXTRA_STYLE_CATEGORIES: Record<string, { title: string; blurb: string }> = {
  paymentIcons: { title: "Payment icons", blurb: "Which card and wallet logos the footer shows." },
};

export type SettingsHeading = {
  id: string; title: string; blurb: string; groups: string[]; advanced?: boolean;
  /** Starts a band of headings ("Site-wide design", "Parts of your shop"). */
  band?: string;
};

const REGION_IDS = REGION_GROUPS.map((g) => g.id);

/**
 * Style home, in the order a shopper meets the shop: the top of every page, the shop and
 * book pages, the bag and checkout, custom pages, the bottom of every page, pop-ups — then the
 * whole-site look (colours, fonts, buttons: one change restyles everything) and the advanced tools.
 * Each part is also editable by clicking it in the preview.
 */
export const THEME_HEADINGS: SettingsHeading[] = [
  { id: "top", band: "Parts of your shop, top to bottom", title: "Top of every page",
    blurb: "What shoppers see first: the announcement bar, logo and menu. Tip: click one in the preview to edit it there.",
    groups: ["header", "logo", "navlinks"] },
  { id: "shop", title: "Shop & book pages", blurb: "The grid of books, each book card, and each book's own page.",
    groups: ["products", "catalog", "catalogLayout", "labels", "productPage", "productCard"] },
  { id: "buy", title: "Bag, checkout & accounts", blurb: "Everything after a shopper presses Add to bag.",
    groups: ["cartDrawer", "checkout", "accounts"] },
  { id: "pages", title: "Custom pages & features", blurb: "Pages like About or Journal, and switching whole features on or off.",
    groups: ["customPages", "bookingsPage", "elements"] },
  { id: "bottom", title: "Bottom of every page", blurb: "The footer: links, social icons and small print.",
    groups: ["footer", "paymentIcons"] },
  { id: "popups", title: "Pop-ups & notices", blurb: "Windows and little messages that appear on top of the page.",
    groups: ["popup", "toasts"] },
  { id: "system", band: "Whole-site look", title: "", blurb: "Presets, colours, fonts, buttons and spacing used on every page. One change restyles the whole shop.",
    groups: ["colors", "schemes", "type", "buttons", "layout", "drawing", "effects", "riso", "tokens", "smallPrint"] },
  { id: "elements", band: "Advanced", title: "Fine-tune one element at a time", advanced: true,
    blurb: "Spacing, size, borders and visibility for a single element, per screen size. Quicker: click the element in the preview.",
    groups: REGION_IDS },
  { id: "code", title: "Custom code", advanced: true, blurb: "Your own CSS or scripts (public pages only).", groups: ["code"] },
];

/**
 * The little shop drawing at the top of Style: each block names a heading above and jumps
 * to it. `shape` only decides how the block is drawn. Pure data so the test can check every
 * block points at a real heading.
 */
export type ShopMapBlock = { heading: string; label: string; note: string; shape: "bar" | "body" | "foot" | "float" | "look" };
export const SHOP_MAP: ShopMapBlock[] = [
  { heading: "top", label: "Top of every page", note: "Announcement bar · logo · menu", shape: "bar" },
  { heading: "shop", label: "Shop & book pages", note: "Book grid · book page", shape: "body" },
  { heading: "buy", label: "Bag & checkout", note: "Bag · checkout · accounts", shape: "body" },
  { heading: "pages", label: "Custom pages", note: "About · Journal · features", shape: "body" },
  { heading: "bottom", label: "Bottom of every page", note: "Footer links · social", shape: "foot" },
  { heading: "popups", label: "Pop-ups & notices", note: "Pop-up · “Added to bag”", shape: "float" },
  { heading: "system", label: "Whole-site look", note: "Colours · fonts · buttons", shape: "look" },
];

/**
 * Where each part-of-the-shop category can be seen, for "Show on page": the page to open (none =
 * stay on the current page) and a pop-over to open first. Studio then selects the first part on that
 * page linked to the category, in the inspector.
 */
export const CATEGORY_PAGES: Record<string, { template?: string; overlay?: StudioOverlay }> = {
  header: {}, logo: {}, navlinks: {}, footer: {}, paymentIcons: {}, popup: { overlay: "popup" },
  products: { template: "storefront" }, catalog: { template: "storefront" }, labels: { template: "productPage" },
  catalogLayout: { template: "storefront" }, productPage: { template: "productPage" }, productCard: { template: "productPage" },
  cartDrawer: { overlay: "cart" }, checkout: { template: "cartPage" }, accounts: { template: "accountPage" },
  customPages: { template: "page" }, bookingsPage: { template: "bookingsPage" },
};

/** One plain-English line under each category name (falls back to the group's own hint). */
export const GROUP_BLURBS: Record<string, string> = {
  colors: "The main colours of every page: background, text, buttons and links.",
  schemes: "Ready-made colour pairs you can give to a section, book cards, the buy box or the bag.",
  toasts: "The little message that pops up after “Added to bag” or “Removed · Undo”: where, how big, what colour.",
  popup: "The window that opens over the page (a welcome or offer): when it opens, how often, where and how wide.",
  type: "The fonts and text sizes used on every page.",
  buttons: "How buttons look everywhere: style, colours and rounded corners.",
  logo: "Your logo or shop name at the top, plus the picture shown when someone shares your shop.",
  riso: "Which template draws your shop, and its outlines, shadows, ruled lines, photo frames and footer curve.",
  effects: "Animations when the page loads or scrolls, and what happens when you hover.",
  header: "The strip at the very top: its layout and colours, the announcement bar, and the search, wishlist and bag icons.",
  navlinks: "The menu links in the header: their size, colour and spacing, and the drop-down menus.",
  footer: "The bottom of every page: its layout, link groups, social icons and what it shows.",
  products: "The book cards in the shop: columns, photo shape, title, price and badges.",
  catalog: "The heading, category buttons and search bar above the book grid.",
  labels: "The small tags on books: Sale, New, Pre-order, Coming soon and Sold out.",
  productPage: "A book's own page: photo layout, the Add to bag button and extras.",
  productCard: "The bordered box with the price and Add to bag, plus the Description and Details tabs.",
  catalogLayout: "The big title at the top of the shop page, how covers are cropped, and menu spacing.",
  cartDrawer: "The bag that slides in from the side: size, colours, book rows and the checkout button.",
  checkout: "The checkout page: colours, fonts, form fields and what the order summary shows.",
  accounts: "Turn customer accounts (sign-in and order history) on or off.",
  bookingsPage: "The Book a time page: a calm menu of your services, or a bold card for each.",
  customPages: "One look for every page you create (About, Journal…): title, text, width and the line under the title.",
  layout: "How wide your content is and the space around it.",
  drawing: "A picture of your own that can sit in the footer, on the missing page and in the phone menu.",
  tokens: "Shop-wide scales for text size, spacing, rounded corners and the keyboard focus ring.",
  smallPrint: "The tiny labels and captions across the shop, all at once.",
  elements: "Switch whole parts on or off: Recently viewed, breadcrumbs, the cookie banner and the under-construction page.",
  code: "Your own CSS or scripts (public pages only).",
};

export const blurbFor = (group: StyleGroup | undefined, id: string): string =>
  EXTRA_STYLE_CATEGORIES[id]?.blurb ?? GROUP_BLURBS[id] ?? group?.hint ?? "";

/**
 * Sub-sections inside the bigger categories, so 20–45 controls read as a few short lists.
 * Keys not listed land in a final "More settings" sub-section — nothing can disappear.
 */
const STYLE_LISTS: Record<string, { title: string; keys: string[] }[]> = withFeatureSubsections({
  catalog: [
    { title: "Heading", keys: ["catalogHeading", "catalogHeadingFont", "catalogHeadingSize", "catalogHeadingSizeMobile", "catalogHeadingCase", "catalogHeadingColor", "catalogIntro", "showCatalogCount"] },
    { title: "Shop filter bar", keys: ["showShopFilterBar", "shopFilterBarCounts", "shopFilterBarInStock", "shopFilterBarLook", "shopFilterBarFont", "shopFilterBarBorderColor", "shopFilterBarActiveColor"] },
    { title: "Category chips", keys: ["showCategoryChips", "categoryChipShowCounts", "categoryChipsShowPages"] },
    { title: "Book order", keys: ["soldOutLast", "catalogStateInUrl"] },
    { title: "Show more button", keys: ["catalogPageSize", "catalogAutoLoad"] },
    { title: "Search, sort & in-stock bar", keys: ["showCatalogControls", "catalogFilterLayout", "shopControlsStyle", "searchResultLimit", "searchNewInCount", "searchArtistLimit", "searchCategoryLimit", "searchTryLimit", "showSearchSeeAll", "showRecentSearches", "searchSuggestions"] },
  ],
  tokens: [
    { title: "Type scale", keys: ["typeScale", "typeScaleBase", "typeScaleFluid"] },
    { title: "Spacing", keys: ["spaceUnit", "phoneSpaceScale"] },
    { title: "Corners & page style", keys: ["radiusScale", "utilityPagesDesign"] },
    { title: "Focus & pressed states", keys: ["focusRingWidth", "inputFocusColor", "buttonPress"] },
  ],
  schemes: [
    { title: "Parts of the shop that follow a scheme", keys: ["elementSchemes.cards", "elementSchemes.buyCard", "elementSchemes.cartDrawer", "elementSchemes.header", "elementSchemes.footer"] },
  ],
  colors: [
    { title: "Main colours", keys: ["backgroundColor", "textColor", "primaryColor", "secondaryColor", "blockColor", "borderColor", "mutedTextColor"] },
    { title: "Panels, links & overlays", keys: ["surfaceColor", "surfaceRaisedColor", "overlayColor", "activeControlBg", "activeControlText", "linkColorHover"] },
    { title: "Status colours", keys: ["successColor", "warningColor", "dangerColor", "favoriteColor"] },
  ],
  type: [
    { title: "Fonts", keys: ["headingFont", "bodyFont", "navFont", "wordmarkFont", "font"] },
    { title: "Sizes & weights", keys: ["baseFontSize", "lineHeight", "headingWeight", "bodyWeight", "letterSpacing"] },
  ],
  logo: [
    { title: "Logo image", keys: ["logoUrl", "logoTint", "logoColor", "logoHoverColor", "shareImageUrl", "faviconUrl"] },
    { title: "Text wordmark", keys: ["logoText", "wordmarkStyle", "wordmarkPrimary", "wordmarkSecondary", "wordmarkSecondaryMuted", "wordmarkSecondaryColor", "wordmarkSize", "wordmarkWeight"] },
  ],
  header: [
    { title: "Header layout", keys: ["headerLayout", "headerStyle", "logoPosition", "navAroundLogo", "logoHeight", "stickyHeader", "stickyHeaderHideOnScroll", "headerFloating", "transparentHeader", "headerOnPhoto", "hideHeaderLine", "headerRowHeight", "headerWordsSize", "navStyle", "showMobileNavigation", "phoneCompactHeader", "mobileNavStyle", "phoneMenuFullScreen", "phoneMenuWord", "phoneMenuFooterColours", "phoneMenuLinkSize", "phoneMenuFoldSubs", "navShopLink", "mobileNavTabSize", "showSocialInMobileMenu", "showSecondaryNavigation", "showStoreChromeOnUtilityPages"] },
    { title: "Header colours", keys: ["headerBg", "headerColor"] },
    { title: "Announcement bar", keys: ["showAnnouncement", "announcementText", "announcementBg", "announcementColor", "announcementScrolling", "announcementFontSize", "announcementWeight", "announcementTracking", "announcementCase", "announcementSpeed", "announcementRotateSeconds", "announcementCountdown", "announcementCountdownWithin", "announcementDismissible"] },
    { title: "Icons & buttons in the header", keys: ["headerActionsAsWords", "phoneHeaderBagOnly", "phoneLogoFirstWord", "hideMenuLinks", "headerSearch", "showHeaderButton", "headerButtonLink", "showSocialInHeader", "hideHeaderSearch", "hideHeaderWishlist", "hideHeaderBookings", "hideHeaderEvents", "hideHeaderClasses", "hideHeaderSupport", "hideHeaderAccount", "hideCurrencySelector", "hideThemeToggle", "hideAdminLink", "hideCartButton"] },
  ],
  navlinks: [
    { title: "Link look", keys: ["navLinkColor", "navLinkActiveColor", "navLinkSize", "navLinkWeight", "navLinkSpacing", "navLinkTransform", "navLinkOpacity"] },
    { title: "Placement & fitting on one line", keys: ["navPlacement", "navCentred", "navGap", "navLineMode", "navFitMin"] },
    { title: "Drop-down menus", keys: ["navFlatSubcategories", "navDropdownLayout", "navDropdownHideAll", "navDropdownBg", "navDropdownTextColor", "navDropdownBorderColor", "navDropdownBorderWidth", "navDropdownTransform", "headerMenuPanelBg", "headerMenuPanelTextColor", "headerMenuPanelBorderColor", "headerMenuPanelRadius"] },
    { title: "Sticker pills", keys: ["navPillRadius", "navPillRotate", "navPillActivePalette"] },
  ],
  footer: [
    { title: "Footer layout", keys: ["footerDesign", "footerSignupSize", "footerGiantSize", "footerCardRadius", "footerNameFit", "footerSignup", "footerNavigationLayout", "footerLinksAlign", "footerBrandAlign", "footerBrandVAlign", "footerBrandCenterMobile", "showFooterBrandDivider", "footerColumns", "footerLayout", "footerBg"] },
    { title: "Footer spacing", keys: ["footerPaddingY", "footerPaddingYMobile", "footerBarPaddingY", "footerLinksSpace", "footerColumnGap", "footerLinkGap"] },
    { title: "Footer text & lines", keys: ["footerTextSize", "footerTextColor", "footerHeadingColor", "footerLinkHoverColor", "showFooterDividers", "footerDividerColor"] },
    { title: "Footer accent", keys: ["showFooterAccentLine", "footerAccentLineWidth", "footerAccentColor", "footerGroupHeadingsAccent"] },
    { title: "Footer logo", keys: ["footerLogo", "footerLogoUrl", "footerLogoWidth"] },
    { title: "What the footer shows", keys: ["hideFooterBrand", "hideFooterLinks", "hideFooterPolicies", "hideFooterLanguage", "footerShowEmail", "showFooterHours", "showFooterExplore", "showFooterConnect", "showFooterLegalHeading", "showFooterLocation", "hideNewsletter", "hideRecentlyViewed", "showPaymentBadges", "footerPaymentIconOpacity", "footerPaymentIconHoverOpacity", "footerPaymentIconColor", "paymentIconsFullColour", "showPoweredBy", "showFooterAdminLink"] },
    { title: "Social media icons", keys: ["showSocialInFooter", "footerSocialPlace", "footerSocialIconSize", "footerSocialBoxes", "footerSocialHoverColor"] },
  ],
  products: [
    { title: "A photo among the products", keys: ["shopPhotoUrl", "shopPhotoAlt", "shopPhotoLink"] },
    { title: "Grid & columns", keys: ["shopPageLayout", "cardDesign", "productCardStyle", "productColumnsDesktop", "productColumnsMobile", "catalogGridGap", "productHoverEffect", "showCardHoverPhoto", "showCardSwatches", "showCardCreator", "showCardRating", "showCardFormats"] },
    { title: "Book photos", keys: ["imageAspectRatio", "photoOutline", "placeholderImageUrl"] },
    { title: "Title & price", keys: ["productTitleColor", "cardTitleSize", "cardTitleSizeMobile", "cardTitlePhoneMin", "cardTitleWeight", "cardTitleFont", "cardTitleTracking", "productPriceColor", "cardPriceSize", "cardPriceSizeMobile", "cardPriceLayout", "cardPriceStackPhone", "cardPriceWeight", "cardPriceFont", "cardPriceTagBg", "cardPriceOldColor", "catalogPriceStyle", "catalogCardRuleWidth", "showPriceOnHover", "showQuickAdd", "quickAddStyle", "showQuickView", "showCardWishlist", "showWishlistShare"] },
    { title: "Author, formats & stars under the title", keys: ["cardCreatorColor", "cardCreatorSize", "cardFormatsColor", "cardRatingStarColor"] },
    { title: "Sold-out badge", keys: ["showSoldOutBadge", "soldOutBadgeStyle", "cardTagStyle", "soldOutBadgeBg", "soldOutBadgeText", "soldOutBadgeSize", "soldOutBadgePosition", "soldOutPhotoFade"] },
    { title: "Badges & stock", keys: ["badgeBgPrimary", "badgeTextPrimary", "badgeBgSecondary", "badgeTextSecondary", "lowInventoryColor", "lowStockCardThreshold", "showCollectionMeta"] },
    { title: "Card button & product-page extras", keys: ["productCTA", "showQtyStepper", "productDescriptionStyle", "productBorderRadius"] },
  ],
  productPage: [
    { title: "Page layout", keys: ["pdpLayout", "productImageLayout", "productContentPosition", "productAlignment", "productDetailsLayout", "productDetailsLayoutPhone", "pdpDetailLines", "pdpDescriptionFirst", "pdpGalleryWide"] },
    { title: "Photos", keys: ["productImageMaxWidth", "productImageAspect", "productImageFrameMode", "productImageAspectLandscape", "productPhotoOutline", "productImageFit", "productImageShadow", "productImageHoverScale", "showZoom", "showPdpMagnifier", "pdpMagnifierLevel", "showPhotoLightbox", "showProductVideos", "showAmbientGlow", "glowIntensity", "productImageGlowColor"] },
    { title: "Title & add-to-bag button", keys: ["productTitleSize", "productSubtitleWeight", "addToBagLabel", "productCtaWidth", "productCtaSize", "productCtaAnimation"] },
    { title: "Extras on the page", keys: ["showSpecs", "pdpQtyBesideCta", "pdpDeliveryLine", "pdpDeliveryLink", "pdpShowDetailIcons", "showPdpEditionDetails", "showPdpFacts", "showPdpArtistLinks", "showSocialShare", "showPdpWishlist", "showBackInStock", "showComingSoonSignup", "pdpDescriptionFold", "pdpDescriptionFoldLines", "showPdpPickup", "showPdpArtistBio", "showPdpSizeGuide", "showPdpPolicyTab", "pdpTabOrder1", "pdpTabOrder2", "pdpTabOrder3", "pdpTabOrder4", "pdpTabOrder5", "showBundleWidget", "productBundleLayout", "relatedHeadingStyle", "relatedByArtist", "recentlyViewedCount", "lowStockProductThreshold"] },
  ],
  productCard: [
    { title: "Buy card box", keys: ["pdpCardBg", "pdpCardBorderColor", "pdpCardBorderWidth", "pdpCardShadowColor", "pdpCardShadowOffset", "pdpCardPadding", "pdpCardDividerColor"] },
    { title: "Title, price & stock", keys: ["pdpEditionPicker", "pdpStickyBar", "pdpStickyPhoneOnly", "pdpShowBuyNow", "pdpShowExpressCheckout", "pdpShowPayLater", "pdpShowBuyBoxTrust", "pdpRuledRows", "pdpShowTag", "pdpTagStyle", "pdpTitleFont", "pdpTitleSize", "pdpTitleSizeMobile", "pdpTitleColor", "pdpTitleCase", "pdpPriceFont", "pdpPriceSize", "pdpPriceSizeMobile", "pdpPriceColor", "pdpShowStock", "pdpStockColor"] },
    { title: "Edition choices", keys: ["pdpSwatchStyle", "pdpSwatchSize", "pdpSwatchShape", "pdpChipShowPrice", "pdpChipTextSize", "pdpChipCase", "pdpChipTextColor", "pdpChipBorderColor", "pdpChipBorderWidth", "pdpChipRadius", "pdpChipActiveBg", "pdpChipActiveText", "pdpChipSoldOutStrike"] },
    { title: "“Notify me” signup box", keys: ["pdpAlertBg", "pdpAlertBorderColor", "pdpAlertBorderWidth", "pdpAlertRadius", "pdpAlertPadding", "pdpAlertHeadingColor", "pdpAlertFieldBorderColor", "pdpAlertButtonBg", "pdpAlertButtonText", "pdpAlertButtonBorderColor"] },
    { title: "Extras & gift card fields", keys: ["pdpFieldBg", "pdpFieldText", "pdpFieldBorderColor", "pdpFieldBorderWidth", "pdpFieldRadius", "pdpFieldFocusColor"] },
    { title: "Enlarged photo viewer", keys: ["pdpViewerButtonBg", "pdpViewerButtonIcon", "pdpViewerButtonBorderColor", "pdpViewerButtonShape", "pdpViewerShade", "pdpViewerShowCount", "pdpViewerCountColor"] },
    { title: "Photo frame & thumbnails", keys: ["pdpThumbPosition", "pdpThumbWrap", "pdpThumbsPhone", "pdpThumbFill", "pdpThumbPerRow", "pdpThumbLastRow", "pdpThumbSize", "pdpThumbGap", "pdpThumbShape", "pdpThumbActiveColor", "pdpPhotoBorderColor", "pdpPhotoBorderWidth", "pdpShowCaption", "pdpPhotoDots"] },
    { title: "Description / Details tabs", keys: ["pdpDetailsPlacement", "pdpSpecsStyle", "pdpTabActiveBg", "pdpTabActiveText", "pdpPanelBorderColor", "pdpPanelTextWidth"] },
    { title: "Description text", keys: ["pdpDescFont", "pdpDescSize", "pdpDescSizeMobile", "pdpDescLineHeight", "pdpDescColor", "pdpDescAlign", "pdpDescLinkColor", "pdpDescLinkUnderline", "pdpRuledText", "pdpRuledEveryLine", "pdpDescHeadingFont", "pdpDescHeadingSize", "pdpDescHeadingColor", "pdpDescQuoteColor", "pdpDescBlockGap"] },
    { title: "Breadcrumb & small labels", keys: ["pdpShowBackLink", "pdpShowBackArrow", "pdpShowBreadcrumb", "pdpMetaFont", "pdpMetaSize", "pdpMetaColor"] },
  ],
  catalogLayout: [
    { title: "Masthead", keys: ["catalogLayoutStyle", "catalogMastheadText", "brandTransform", "catalogMastheadDesktop", "catalogMastheadMobile", "catalogHeaderWidth", "catalogHeaderRuleWidth"] },
    { title: "Navigation & cart button", keys: ["catalogNavGapDesktop", "catalogNavGapMobile", "referenceCategoryLimit", "catalogCartPlacement", "catalogCartTotalPlaceholder"] },
    { title: "Book covers", keys: ["catalogTitleTransform", "catalogImageFit", "catalogImageFocalX", "catalogImageFocalY"] },
  ],
  cartDrawer: [
    { title: "Size & position", keys: ["cartDrawerDesign", "cartDrawerSide", "cartDrawerWidth", "cartDrawerPadding"] },
    { title: "After adding a book", keys: ["cartAddAction", "cartAddNoticeSeconds"] },
    { title: "Colours & outline", keys: ["cartDrawerBg", "cartDrawerText", "cartDrawerMuted", "cartDrawerSurface", "cartDrawerBorder", "cartDrawerEdgeColor", "cartDrawerEdgeWidth", "cartDrawerShadowColor", "cartDrawerShadowOffset", "cartDrawerBackdropColor", "cartDrawerBackdropBlur"] },
    { title: "Heading & fonts", keys: ["cartDrawerTitleFont", "cartDrawerTitleSize", "cartDrawerTitleCase", "cartDrawerMetaFont", "cartDrawerMetaSize", "cartDrawerMetaCase", "cartDrawerShowCount"] },
    { title: "Free-shipping bar", keys: ["showFreeShipBar", "cartDrawerProgressColor", "cartDrawerProgressTrack", "cartDrawerProgressHeight"] },
    { title: "Book rows", keys: ["cartDrawerShowItemNumbers", "cartDrawerShowThumbs", "cartDrawerThumbWidth", "cartDrawerThumbOutline", "cartDrawerGrayscaleThumbs", "cartDrawerItemTitleSize", "cartDrawerShowUnitPrice", "cartDrawerShowLineTotal", "cartDrawerShowPreorder", "cartDrawerShowLineOptions", "cartDrawerQtyStyle", "cartDrawerRemoveStyle", "cartDrawerShowSaveForLater", "cartDrawerShowSavings"] },
    { title: "Suggestion card", keys: ["cartDrawerShowUpsell", "cartDrawerUpsellShadow"] },
    { title: "Total & checkout button", keys: ["cartDrawerShowSummary", "cartDrawerShowShippingPreview", "cartDrawerShippingPreviewLayout", "cartDrawerShowDiscountCode", "cartDrawerShowOrderNote", "cartDrawerShowShipBy", "cartDrawerTotalSize", "showCartTrustBadges", "cartDrawerShowSecureBadge", "cartDrawerShowTrackedBadge", "cartDrawerShowReturnsBadge", "cartDrawerCheckoutBg", "cartDrawerCheckoutText", "cartDrawerCheckoutHeight", "cartDrawerCheckoutShadow", "cartDrawerShowExpress", "cartDrawerShowCheckoutArrow", "cartDrawerShowTermsCheckbox", "cartDrawerShowDeliveryNote"] },
    { title: "Empty bag", keys: ["cartDrawerShowEmptyIcon", "cartDrawerShowEmptyButton", "cartDrawerEmptyLink", "cartDrawerEmptyPicks", "cartDrawerEmptyPicksCount"] },
  ],
  checkout: [
    { title: "What shoppers see", keys: ["showOrderNote", "showGiftOption", "showThanksOffer", "hideCheckoutAddressUnit", "hideCheckoutPaymentTotal", "hideCheckoutExpressWallets", "hideAddressSuggestions", "checkoutPinnedCountries", "hideCountryFlags", "checkoutSummaryOpenOnPhones", "hidePayButtonTotal", "showCheckoutDiscountBox", "alwaysShowDiscountBox", "showCheckoutGiftCardBox", "showCheckoutAutoDiscountHint", "hideCheckoutFreeShipNudge", "hideCheckoutLowStock", "hideCheckoutPolicyLinks", "requireCheckoutTerms"] },
    { title: "Colours", keys: ["checkoutAccentColor", "checkoutBgColor"] },
    { title: "Fonts & form fields", keys: ["checkoutHeadingFont", "checkoutFont", "checkoutFieldFont", "checkoutMetaFont", "checkoutLabelStyle", "checkoutFieldHeight", "checkoutFieldBg", "checkoutFieldText", "checkoutFieldBorder", "checkoutInputRadius"] },
    { title: "Header & sections", keys: ["checkoutBrandAccent", "checkoutHeaderRuleWidth", "checkoutShowPageTitle", "checkoutPageTitleSize", "showCheckoutProgress", "checkoutSectionMarker", "checkoutMarkerColor", "checkoutSectionTitleSize", "checkoutRuleColor", "showCheckoutTrustRow"] },
    { title: "Pay button & payment choices", keys: ["checkoutPayTabs", "checkoutPayBg", "checkoutPayText", "checkoutPayHeight", "checkoutPayShadow", "checkoutPayShadowColor", "checkoutPhonePayBar"] },
    { title: "Order slip", keys: ["checkoutSlipBg", "checkoutSlipOutline", "checkoutSlipOutlineWidth", "checkoutSlipShadowColor", "checkoutSlipShadowOffset", "checkoutSlipTitleSize", "checkoutSlipShowDate", "checkoutSlipNumbers", "checkoutSlipThumbWidth", "checkoutSlipPerforation", "checkoutSlipTotalSize", "showCheckoutReassurance", "checkoutSlipShowFooter", "checkoutSlipFooterBg", "checkoutSlipFooterText"] },
    { title: "Card payment form", keys: ["stripeFormBg", "stripeFormPadding"] },
  ],
  customPages: [
    { title: "What custom pages show", keys: ["showPageFooter", "notFoundDesign", "showNotFoundMessage", "showNotFoundBack", "pageShowEyebrow"] },
    { title: "Page title", keys: ["pageTitleSize", "pageTitleUppercase", "pageTitleColor", "pageTitleFont", "pageTitleSizePx", "pageTitleSizePxMobile", "pageTitleWeight", "pageTopSpacing"] },
    { title: "Text & column", keys: ["pageChromeStyle", "pageBodySize", "pageTextColor", "pageAlign", "pageWidth", "pageTextMeasure", "pageTextWidthPx"] },
    { title: "Line under the title", keys: ["pageShowRule", "pageRuleColor", "pageRuleWidth", "pageRuleSpacing"] },
  ],
}, STOREFRONT_FEATURES);

/**
 * Lists that grew long, cut into short ones (calmer settings, 24 December 2026): the named keys leave `from` and become a
 * list of their own right after it, in this order. Features keep adding to the first list, so nothing here has to follow them.
 * A category with no list above starts from one that holds everything, called `from`.
 */
const SHORTER_LISTS: Record<string, { from: string; into: { title: string; keys: string[] }[] }[]> = {
  layout: [{ from: "Page width", into: [
    { title: "One grid for the page", keys: ["pageGrid", "pageGridSide", "pageGridGap", "pageGridRow", "pageGridSpace"] },
    { title: "Spacing & corners", keys: ["sectionGap", "sectionSpacing", "cardRadius", "lazySections"] },
  ] }],
  popup: [{ from: "When it shows", into: [
    { title: "Size, place & colours", keys: ["popupPosition", "popupMaxWidth", "popupBackdropOpacity", "popupBg", "popupTextColor", "popupBorderColor", "popupBorderWidth"] },
  ] }],
  riso: [{ from: "Print style", into: [
    { title: "Outlines & shadows", keys: ["templateOutlineColor", "templateOutlineWidth", "templateShadowColor", "templateShadowOffset"] },
    { title: "Lines, frames & headings", keys: ["templateHeadingCase", "templateRuleWidth", "templateFrameWidth", "templateCardTilt", "templateFooterCurve", "focusRingColor"] },
  ] }],
  products: [
    { from: "Grid & columns", into: [
      { title: "What a card shows", keys: ["showCardHoverPhoto", "showCardSwatches", "showCardCreator", "showCardRating", "showCardFormats", "productHoverEffect"] },
    ] },
    { from: "Title & price", into: [
      { title: "Price", keys: ["cardPriceLayout", "productPriceColor", "cardPriceSize", "cardPriceSizeMobile", "cardPriceStackPhone", "cardPriceWeight", "cardPriceFont", "cardPriceTagBg", "cardPriceOldColor", "catalogPriceStyle", "showPriceOnHover"] },
      { title: "Buttons on a card", keys: ["showQuickAdd", "quickAddStyle", "showQuickView", "showCardWishlist", "showWishlistShare"] },
    ] },
  ],
  header: [
    { from: "Header layout", into: [
      { title: "While scrolling", keys: ["stickyHeader", "stickyHeaderHideOnScroll", "headerFloating", "transparentHeader", "headerOnPhoto", "headerStyle"] },
      { title: "Header on phones", keys: ["phoneCompactHeader", "showMobileNavigation", "mobileNavStyle", "mobileNavTabSize"] },
      { title: "Phone menu", keys: ["phoneMenuFullScreen", "phoneMenuWord", "phoneMenuFooterColours", "phoneMenuLinkSize", "phoneMenuFoldSubs", "showSocialInMobileMenu"] },
    ] },
    { from: "Announcement bar", into: [
      { title: "Announcement look", keys: ["announcementBg", "announcementColor", "announcementFontSize", "announcementWeight", "announcementTracking", "announcementCase"] },
    ] },
    { from: "Icons & buttons in the header", into: [
      { title: "Hide from the header", keys: ["hideMenuLinks", "hideHeaderSearch", "hideHeaderWishlist", "hideHeaderBookings", "hideHeaderEvents", "hideHeaderClasses", "hideHeaderSupport", "hideHeaderAccount", "hideCurrencySelector", "hideThemeToggle", "hideAdminLink", "hideCartButton"] },
    ] },
  ],
  footer: [
    { from: "Footer layout", into: [
      { title: "Logo & columns", keys: ["footerLinksAlign", "footerBrandAlign", "footerBrandVAlign", "footerBrandCenterMobile", "showFooterBrandDivider", "footerColumns", "footerLayout"] },
    ] },
    { from: "What the footer shows", into: [
      { title: "Hide from the footer", keys: ["hideFooterBrand", "hideFooterLinks", "hideFooterPolicies", "hideFooterLanguage", "hideNewsletter", "hideRecentlyViewed"] },
      { title: "Payment icons", keys: ["showPaymentBadges", "paymentIconsFullColour", "footerPaymentIconColor", "footerPaymentIconOpacity", "footerPaymentIconHoverOpacity"] },
    ] },
  ],
  catalog: [{ from: "Search, sort & in-stock bar", into: [
    { title: "Search pop-up", keys: ["searchResultLimit", "searchNewInCount", "searchArtistLimit", "searchCategoryLimit", "searchTryLimit", "showSearchSeeAll", "showRecentSearches", "searchSuggestions"] },
  ] }],
  navlinks: [{ from: "Drop-down menus", into: [
    { title: "Header menu panel", keys: ["headerMenuPanelBg", "headerMenuPanelTextColor", "headerMenuPanelBorderColor", "headerMenuPanelRadius"] },
  ] }],
  productPage: [
    { from: "Photos", into: [
      { title: "Zoom, videos & glow", keys: ["productImageHoverScale", "showZoom", "showPdpMagnifier", "pdpMagnifierLevel", "showPhotoLightbox", "showProductVideos", "showAmbientGlow", "glowIntensity", "productImageGlowColor"] },
    ] },
    { from: "Extras on the page", into: [
      { title: "Delivery & pickup", keys: ["pdpDeliveryLine", "pdpDeliveryLink", "showPdpFreeShipping", "showPdpShipBy", "pdpShipByDays", "pdpShipByCutoff", "pdpShipByCountdownHours", "pdpShipByClosedDays", "showPdpPickup"] },
      { title: "Launches, sales & waiting lists", keys: ["showBackInStock", "showComingSoonSignup", "showPdpSaleCountdown", "pdpSaleCountdownWithin", "showPdpReleaseCountdown", "pdpReleaseCountdownWithin", "showPdpLaunchCountdown", "showPdpLaunchList", "pdpListBg", "pdpListText", "showPdpEarlyAccess", "pdpEarlyBg", "pdpEarlyText"] },
      { title: "Tabs & “Read more”", keys: ["pdpDescriptionFold", "pdpDescriptionFoldLines", "showPdpArtistBio", "showPdpSizeGuide", "showPdpPolicyTab", "pdpTabOrder1", "pdpTabOrder2", "pdpTabOrder3", "pdpTabOrder4", "pdpTabOrder5"] },
      { title: "More to buy", keys: ["showBundleWidget", "productBundleLayout", "relatedHeadingStyle", "relatedByArtist", "recentlyViewedCount"] },
    ] },
  ],
  productCard: [
    { from: "Title, price & stock", into: [
      { title: "Buttons & payment lines", keys: ["pdpEditionPicker", "pdpStickyBar", "pdpStickyPhoneOnly", "pdpShowBuyNow", "pdpShowExpressCheckout", "pdpShowPayLater", "pdpShowBuyBoxTrust"] },
    ] },
    { from: "Edition choices", into: [
      { title: "Edition buttons", keys: ["pdpChipTextSize", "pdpChipCase", "pdpChipTextColor", "pdpChipBorderColor", "pdpChipBorderWidth", "pdpChipRadius", "pdpChipActiveBg", "pdpChipActiveText", "pdpChipSoldOutStrike"] },
    ] },
    { from: "Photo frame & thumbnails", into: [
      { title: "Photo frame & caption", keys: ["pdpPhotoBorderColor", "pdpPhotoBorderWidth", "pdpShowCaption", "pdpPhotoDots"] },
    ] },
    { from: "Description text", into: [
      { title: "Description headings & links", keys: ["pdpDescHeadingFont", "pdpDescHeadingSize", "pdpDescHeadingColor", "pdpDescQuoteColor", "pdpDescLinkColor", "pdpDescLinkUnderline"] },
    ] },
  ],
  checkout: [
    { from: "What shoppers see", into: [
      { title: "Discounts & gift cards", keys: ["showCheckoutDiscountBox", "alwaysShowDiscountBox", "showCheckoutGiftCardBox", "showCheckoutAutoDiscountHint"] },
      { title: "Hide from the checkout", keys: ["hideCheckoutAddressUnit", "hideCheckoutPaymentTotal", "hideCheckoutExpressWallets", "hideAddressSuggestions", "hideCountryFlags", "hidePayButtonTotal", "hideCheckoutFreeShipNudge", "hideCheckoutLowStock", "hideCheckoutPolicyLinks"] },
    ] },
    { from: "Order slip", into: [
      { title: "What the order slip shows", keys: ["checkoutSlipShowDate", "checkoutSlipNumbers", "checkoutSlipThumbWidth", "checkoutSlipPerforation", "showCheckoutReassurance", "checkoutSlipShowFooter", "checkoutSlipFooterBg", "checkoutSlipFooterText"] },
    ] },
  ],
  cartDrawer: [
    { from: "Colours & outline", into: [
      { title: "Shadow & dimming", keys: ["cartDrawerShadowColor", "cartDrawerShadowOffset", "cartDrawerBackdropColor", "cartDrawerBackdropBlur"] },
    ] },
    { from: "Book rows", into: [
      { title: "Prices & quantity", keys: ["cartDrawerShowUnitPrice", "cartDrawerShowLineTotal", "cartDrawerShowSavings", "cartDrawerQtyStyle", "cartDrawerRemoveStyle"] },
    ] },
    { from: "Total & checkout button", into: [
      { title: "Checkout button", keys: ["cartDrawerCheckoutBg", "cartDrawerCheckoutText", "cartDrawerCheckoutHeight", "cartDrawerCheckoutShadow", "cartDrawerShowCheckoutArrow", "cartDrawerShowExpress", "cartDrawerShowTermsCheckbox", "cartDrawerShowDeliveryNote"] },
      { title: "Trust badges", keys: ["showCartTrustBadges", "cartDrawerShowSecureBadge", "cartDrawerShowTrackedBadge", "cartDrawerShowReturnsBadge"] },
    ] },
  ],
};

export const STYLE_SUBSECTIONS: Record<string, { title: string; keys: string[] }[]> = Object.fromEntries(
  [...new Set([...Object.keys(STYLE_LISTS), ...Object.keys(SHORTER_LISTS)])].map(id => {
    const splits = SHORTER_LISTS[id] || [];
    const lists = STYLE_LISTS[id] || [{ title: splits[0].from, keys: STYLE_GROUPS.find(g => g.id === id)!.fields.map(f => f.key) }];
    return [id, lists.flatMap(list => {
      const into = splits.find(s => s.from === list.title)?.into || [];
      const moved = new Set(into.flatMap(part => part.keys));
      return [{ ...list, keys: list.keys.filter(k => !moved.has(k)) }, ...into];
    })];
  }));

export const MORE_SETTINGS = "More settings";

/** A group's fields split into its sub-sections (unlisted fields → "More settings"); one section when unmapped. */
export function subsectionsFor(group: StyleGroup): { title: string; fields: StyleField[] }[] {
  const map = STYLE_SUBSECTIONS[group.id];
  if (!map) return [{ title: "", fields: group.fields }];
  const byKey = new Map(group.fields.map((f) => [f.key, f]));
  const used = new Set<string>();
  const out = map.map((s) => ({
    title: s.title,
    fields: s.keys.flatMap((k) => { const f = byKey.get(k); if (!f) return []; used.add(k); return [f]; }),
  })).filter((s) => s.fields.length);
  const rest = group.fields.filter((f) => !used.has(f.key));
  if (rest.length) out.push({ title: MORE_SETTINGS, fields: rest });
  return out;
}

// ── "Changed from default" ────────────────────────────────────────────────

const same = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The value Reset to default restores: the site's default design, else nothing (= storefront default). */
export const defaultFor = (field: StyleField, defaults: any) => readStyle(defaults, field.key);

/** True when the owner (or a theme preset) set this control to something other than its default. */
export function isChanged(field: StyleField, design: any, defaults: any): boolean {
  const value = readStyle(design, field.key);
  if (value === undefined || value === null) return false;
  const base = defaultFor(field, defaults) ?? field.defaultValue;
  if (value === "" && (base === undefined || base === null || base === "")) return false;
  return !same(value, base);
}

export function changedFields(group: StyleGroup, design: any, defaults: any): StyleField[] {
  return group.fields.filter((f) => isChanged(f, design, defaults));
}

/** Changed-field counts for every category, plus the total (for badges and "What I've changed"). */
export function changedCounts(groups: StyleGroup[], design: any, defaults: any): { byGroup: Record<string, number>; total: number } {
  const byGroup: Record<string, number> = {};
  let total = 0;
  for (const g of groups) {
    const n = changedFields(g, design, defaults).length;
    if (n) { byGroup[g.id] = n; total += n; }
  }
  return { byGroup, total };
}

// ── Text & labels ─────────────────────────────────────────────────────────

export const TEXT_HEADINGS: { id: string; title: string; groups: string[] }[] = [
  { id: "everywhere", title: "Across the whole shop", groups: ["Site & sharing", "Header", "Footer", "Newsletter", "Cookie banner", "Sections"] },
  { id: "shop", title: "Shop & book pages", groups: ["Catalog & empty states", "Collection & wishlist pages", "Search & filters", "Product page", "Reviews"] },
  { id: "buy", title: "Bag, checkout & accounts", groups: ["Cart", "Checkout", "Order tracking", "Bookings page", "Events page", "Classes page", "Support page", "Membership page", "Rentals page", "Pick a set page", "Customer account"] },
  { id: "special", title: "Special pages & messages", groups: ["Blog page", "Custom pages & 404", "Loading screen", "Under construction", "Maintenance page"] },
];

export const TEXT_BLURBS: Record<string, string> = {
  "Site & sharing": "Your shop name, default page title and description for search and sharing.",
  Header: "Menu words, the phone menu button and header labels.",
  Footer: "Footer headings, policy links and small print.",
  Newsletter: "The email sign-up box.",
  "Cookie banner": "The cookie consent message and its buttons.",
  Sections: "Fallback words used inside page sections.",
  "Catalog & empty states": "Shop heading and the message when nothing matches.",
  "Collection & wishlist pages": "Category pages and the saved-books page.",
  "Search & filters": "The search box, filter and sort words.",
  "Product page": "Add to bag, stock lines, tabs and other book-page words.",
  Reviews: "Review form, ratings and moderation messages.",
  Cart: "The bag: heading, totals, buttons and empty-bag message.",
  Checkout: "Every checkout step, field, error and the payment area.",
  "Order tracking": "The order-tracking page and its status messages.",
  "Bookings page": "The page where customers book an appointment, and their booking link.",
  "Events page": "The page where customers see your events, get tickets and find their ticket codes.",
  "Classes page": "The page where customers see your class timetable and pick a class to sign up for.",
  "Support page": "The page where people give your shop a gift or a tip, and the thank-you they see after.",
  "Membership page": "The page listing your membership plans, where people join.",
  "Rentals page": "The page where people pick something to rent, choose when, and pay.",
  "Pick a set page": "The shelf of an offer like Any three for $60, and its lines in the bag and on product pages.",
  "Customer account": "Sign-in, account pages and their messages.",
  "Blog page": "The page that lists your posts, and each post.",
  "Custom pages & 404": "Missing-page message and custom-page helper words.",
  "Loading screen": "Words on the loading splash.",
  "Under construction": "The 'coming soon' page.",
  "Maintenance page": "The page shown while the shop is paused.",
};

/**
 * Sub-sections inside the long text groups. Each key goes to the first sub-section (in `order`)
 * whose pattern matches; keys no pattern matches land in "More words", so nothing can disappear.
 */
type TextSub = { title: string; match: RegExp; order?: number };
export const TEXT_SUBSECTIONS: Record<string, TextSub[]> = {
  "Custom pages & 404": [
    { title: "Blog", match: /^blog(ReadMore|Empty|AllTags)$/ },
    { title: "Blog comments", match: /^blogComment/ },
    { title: "Members-only pages", match: /^membersOnly/ },
    { title: "Password pages", match: /^passwordPage/ },
    { title: "Missing page (404)", match: /^notFound/ },
    { title: "Errors & loading", match: /^(error|page(Loading|Eyebrow|HomeLink)|history)/ },
  ],
  "Site & sharing": [
    { title: "Shop name & search listings", match: /^(site|seo)/ },
    { title: "Preview banners & checks", match: /^(themePreview|draftPreview|appVerification|googleSiteVerification)/ },
  ],
  "Search & filters": [
    { title: "Sorting", match: /^(sort_|filterSortAria)/ },
    { title: "Filters (stock, sale, format, price)", match: /^filter(InStock|OnSale|Format|Price|Clear|Results|Drawer|Active|Toggle|Hide|BarAria|ShowAll|Author|Brand)/ },
    { title: "Filter colour names", match: /^filterColour_/ },
    { title: "Search box & search window", match: /^(filterSearch|search)/ },
  ],
  Checkout: [
    { title: "Steps & headings", match: /^co(Brand|Return|Secure|Progress|Step|PageTitle|Contact$|YourLocation|Delivery$|DeliveryReviewEstimate|DeliveryTag|Payment$)/ },
    { title: "Order slip", match: /^co(Summary|ShowSummary|HideSummary|ItemCount|LineQty|Slip)/ },
    { title: "Contact & address fields", match: /^co(SignIn$|SignedIn|SavedAddress|Email|Name|Address|Country|City|State|Zip|Phone|Bill|EnterAddress|Gift(Tick|Message|Note)$)/ },
    { title: "Shipping, pickup & delivery", match: /^co(Ship|Fulfillment|Rates|ArrivesBy|FreeShip|Packed|Pickup|Carrier|Estimated|Free$|NoShipping|Perishable|Preorder|TaxLater|Duties)/ },
    { title: "Payment & the Pay button", match: /^co(Payment|Card|Pay|PayPal|Paypal|PlaceOrder|Processing|Stripe|Square|Trust|Guarantee|TestMode|PracticeMode|NoPayment|PrivacyNote|Policy|Terms|OnlyLeft|Express|OrderNote|Rates|DigitalConsent|NewsletterTick|SoldBy)/ },
    { title: "Discount codes", match: /^co(HaveCode|Discount|Apply)/ },
    { title: "Tip at checkout", match: /^coTip/ },
    { title: "Checkout questions", match: /^coAsk/ },
    { title: "Trade account", match: /^coTrade/ },
    { title: "Repeat deliveries", match: /^coRepeat/ },
    { title: "Gift cards, automatic offers & free gifts", match: /^co(GiftCard|Auto|FreeGift|Line|MemberPrice)/ },
    { title: "After the order", match: /^co(Thanks|Account|Offer|Pending|Continue|OrderPlaced|OrderConfirmed|Finalizing|CheckEmail|OrderNumber|ConfirmationSent|Confirming|Success|TrackOrder)/ },
    { title: "Empty bag", match: /^coEmpty/ },
    { title: "Error messages", order: -1, match: /^co(Err|ServerRefused|TotalChanged|BelowMinimum|BagUpdated|Catalog|PaymentCanceled|PaymentNotFinished|DiscountInvalid|DiscountExpired|DiscountRejected|CheckoutFailed|Early|DigitalCountry)|Error$|Failed$/ },
  ],
  "Order tracking": [
    { title: "Find your order", match: /^track(Eyebrow|Title|Subtitle|Order|Email|Submit|Loading|Link|Found|Back|Another|Created|Help)/ },
    { title: "Order status & timeline", match: /^track(Timeline|Step|InTransit|Shipment|Paid|Unpaid|Awaiting|Cancelled|Refunded|StillUnpaid|Recheck|Refresh|Preorder)/ },
    { title: "Delivery & pickup", match: /^track(Fulfillment|Pickup|LocalDelivery|Collected|ReadyFor|OutFor|Logistics|Carrier|Shipping|ShipTo|Expected)/ },
    { title: "Items & totals", match: /^(track(Items|TotalPayable|Digital|Download|Keys|AddOn|GiftCard|FreeGift|BoxSet)|qtyLine|summary)/ },
    { title: "Parcels & adding to an order", match: /^track(Parcel|Parts|PartTrack|PartCop|PartManual|Add)/ },
    { title: "Cancel, return & privacy requests", match: /^track(Req|Return|Privacy)/ },
    { title: "Joining the newsletter", match: /^trackNews/ },
    { title: "Payment link (orders you make)", match: /^trackPay(Text|Until|Now|Opening|Expired|Error)$/ },
    { title: "An author's private page", match: /^maker[A-Z]/ },
    { title: "A stockist's page", match: /^shelf[A-Z]/ },
    { title: "Errors & email links", order: -1, match: /^track(Err|Error|Unsub)/ },
  ],
  "Events page": [
    { title: "What's on", match: /^events(Eyebrow|Title|Subtitle|Back|AllEvents|Loading|LoadError|Retry|None|NotFound|From|Free|SoldOut|SalesClosed|Cancelled|Online)/ },
    { title: "Choosing tickets & paying", match: /^events(TicketsHeading|Left|Fewer|More|PlusTax|Fee[A-Z]|Extras[A-Z]|Code[A-Z]|DiscountRow|YourDetails|Name$|Email|Need|Total|Pay|GetFree|Working|Error|TicketsChanged|NotAvailable|TooMany)/ },
    { title: "Your tickets", match: /^events(Going|Held|Ended|Refunded|TicketsCancelled|CodeQr$|TicketUsed|OrderNotFound|When|Where|NameRow|Tax|Paid|YourTickets|TicketNumber|ShowCode|JoinOnline|AddCalendar|GoogleCalendar|TryAgain)/ },
  ],
  "Rentals page": [
    { title: "Deposits, fees & pay links", match: /^rentals(Deposit|Fee|ExtraPaid|PayLink)/ },
    { title: "The page & things to rent", match: /^rentals(Eyebrow|Title|Subtitle|Back|Loading|LoadError|Retry|Closed|PerHour|DayCap|PerDay|PerWeek|PlusTax|Rent|Close|FooterLink)/ },
    { title: "Choosing when & paying", match: /^rentals(PickHeading|Day$|Pickup|HowLong|Hour|Return|StartTimes|FreeDays|NoTimes|Name|Email|DayOne|Days|PickTime|PickDays|TaxNote|Pay|Working|Cancel|HoldNote|Need|Taken|NotReady|Error)/ },
    { title: "Your rental", match: /^rentals(Done|CancelledEyebrow|PayingEyebrow|NotFound)/ },
  ],
  "Membership page": [
    { title: "The page & plans", match: /^membership(Eyebrow|Title|Subtitle|Back|Loading|LoadError|Retry|Closed|NotReady|Every|MemberPrice|Trial|PerksLabel|BoxLine|Join|StartTrial|FinePrint|Error(Member|Plan|TooMany|Generic)|SeeAccount)/ },
    { title: "Gift memberships", match: /^membership(Gift|ErrorGift)/ },
  ],
  "Support page": [
    { title: "The page & amounts", match: /^support(Eyebrow|Title|Subtitle|Back$|Loading|LoadError|Retry|Closed|NotReady|AmountHeading|Other|PickAmount|TooSmall|TooBig)/ },
    { title: "Monthly gifts", match: /^support(Often|Once|Monthly|GiveMonthly|PerMonth|Pledge)/ },
    { title: "Your details & giving", match: /^support(CoverFee|Honour|InHonour|InMemory|NeedHonourName|NoTax|YourDetails|Name|NeedName|Email|NeedEmail|Note|Anonymous$|GiftRow|FeeRow|Total|Give|Working|PayNote|Error)/ },
    { title: "Thank-you after giving", match: /^support(GiftNotFound|Confirming|NotPaid|TryAgain|Thanks|Refunded|PaidRow|AnonymousNote|BackToShop)/ },
    { title: "Fundraiser & supporters wall", match: /^support(Fund|Wall)/ },
    { title: "Fundraiser rewards & posting address", match: /^support(Reward|Ship|NeedAddress)/ },
    { title: "Tax receipts", match: /^supportReceipt/ },
  ],
  "Bookings page": [
    { title: "Sample bookings", match: /^bookTimeDemo/ },
    { title: "Attendance confirmation", match: /^bookTimeConfirm/ },
    { title: "A service's own page", match: /^bookTime(AllServices|ChooseTime|GoodToKnow|NextFree|LengthsPrices|WhoYouCanBook|DayRange|EveryDay|OtherServices|ServiceGone|SearchLine)$/ },
    { title: "Choosing a service and time", match: /^bookTime(Eyebrow|Title|Subtitle|Closed|Loading|LoadError|Retry|Step|Free|PayAtShop|Select|Change|Earlier|Later|NoTimes|ShowLater|Morning|Afternoon|Evening|Zone|Continue|Back|ChooseLocation|LocationLabel|NextAvailable)/ },
    { title: "Classes & waiting list", match: /^bookTime(ClassSize|ClassMinimum|PlacesLeft|LastPlace|Full|DayFull|Wait)/ },
    { title: "First-visit price", match: /^bookTime(IntroPrice|IntroNote|PayIntro)/ },
    { title: "Visits at your place", match: /^bookTime(Address|Street|City|Postcode|NeedAddress|OutsideArea|AtYourPlace)/ },
    { title: "Your details & booking", match: /^bookTime(Name|Email|Phone|Note|Need|Optional|TextOk|PromoOk|Points|Birthday|Book$|Pay$|Booking|PayNote|CancelRule|Taken|Error)/ },
    { title: "Deposits & card on file", match: /^bookTime(Deposit|PayDeposit|Card|SaveCard|FeeCharged|PayRest|RestPaid)/ },
    { title: "Discounts, gift cards & tax", match: /^bookTime(Code|Discount|Gift|Tax|PlusTax|Member)/ },
    { title: "Packs of visits", match: /^bookTimePack/ },
    { title: "Courses", match: /^bookTimeCourse/ },
    { title: "Add-ons", match: /^bookTimeExtra/ },
    { title: "Several services in one visit", match: /^bookTimeAlso/ },
    { title: "Lengths, prices and groups", match: /^bookTime(LengthHeading|FromPrice|PriceVaries|LengthProblem|GroupOther|Party|FewerPeople|MorePeople)/ },
    { title: "Earlier times", match: /^bookTimeSooner/ },
    { title: "Form before the first visit", match: /^bookTimeForm/ },
    { title: "Standing appointments", match: /^bookTime(Repeat|Run|CancelJustThis|CancelLater)/ },
    { title: "Payments, tips & card on file", match: /^bookTime(Deposit|PayDeposit|Card|SaveCard|FeeCharged|PayRest|RestPaid|Tip)/ },
    { title: "Check-in code", match: /^bookTime(CheckIn|CheckedIn)/ },
    { title: "Team, video calls & website sections", match: /^bookTime(With|Anyone|StaffProblem|Video|Join|HoursClosed|HoursToday|TeamAll|BrowseBy|ByService|ByStaff|FirstAvailable|ShowingStaff|ShowAll)/ },
    { title: "Reviews of visits", match: /^bookTimeReview/ },
    { title: "Ask before confirming", match: /^bookTime(Request|Declined)/ },
    { title: "Your booking link", match: /^bookTime(Confirmed|Held|CheckAgain|Cancelled|Refunded|Missing|What|When|Where|Paid|AddCalendar|Google|Move|Keep|Cancel|TooLate|Another)/ },
    { title: "Link-in-bio page", match: /^bookTimeLinks/ },
  ],
  "Customer account": [
    { title: "Signing in", match: /^account(Title|Subtitle|SignIn|Email|Magic|Code|UseDifferent|Google|ConfirmEmail|SignedIn|Off)/ },
    { title: "Account pages", match: /^account(Greeting|SignOut|Wishlist|Saved|OrdersMenu|BookingsMenu|Details|SeeAll|BackToStore|Part)/ },
    { title: "Name & addresses", match: /^account(Address|Name|Field|Phone|Street|SaveAddress|Abort)/ },
    { title: "Changing an order's address", match: /^accountFix/ },
    { title: "Membership", match: /^accountMember/ },
    { title: "Your bookings", match: /^accountBookings/ },
    { title: "Your data", match: /^yourData/ },
    { title: "Waiting for you, gift cards & points", match: /^account(Waiting|Cards|Points|Reward|AskReview|Suggest)/ },
    { title: "Your deliveries", match: /^accountRepeat/ },
    { title: "Trade account", match: /^accountTrade/ },
    { title: "Tell a friend", match: /^referral/ },
    { title: "Order history", match: /^(account(Earlier|Order|Expected|Collected|SeeOrder|Quantity|Step|BuyAgain|History|Items|AddOn|GiftCard|FreeGift|BoxSet|Dispatch|ShipTo|Logistics|Delivered|Cancelled|Awaiting|Track|Unfulfilled|Shipped|Processing|Refunded|PartiallyRefunded))/ },
    { title: "Downloads, library & player", match: /^account(Digital|Ebook|Download$|Library|Listen|Watch|Player)/ },
    { title: "Error messages", order: -1, match: /^account.*Error$/ },
  ],
  "Product page": [
    { title: "Photos & breadcrumb", match: /^(pdpCrumb|pdpBreadcrumb|pdpCaption|pdpPhotos|ariaGoToPhoto|ariaPrevPhoto|ariaNextPhoto|ariaEnlargePhoto|ariaClosePhoto|ariaPhotoViewer|bookPhotoAlt|bookVideoLabel|ariaGoToVideo|backToCatalog|categoryFallback)/ },
    { title: "Buy box, options, stock, repeat deliveries, pay what you want, samples, pre-orders & coming soon", match: /^(pdpRepeat|repeatEvery|repeatWeek|repeatMonth|pdpPwyw|pdpSample|pdpInStock|pdpBackorder|pdpMadeToOrder|pdpPreorder|pdpComingSoon|comingSoon|pdpSaleEnds|pdpSaleCountdown|pdpTaxNote|pdpReleaseCountdown|pdpLaunchCountdown|pdpEarly|pdpList|pdpWait|pdpOrderLimit|pdpPaymentIcons|pdpInBag|pdpFreeShip|pdpShipBy|pdpPickup|saleBadge|preorder|addToBag|pdpBuyNow|quickAdd|onlyLeft|saveAmount|priceOnRequest|ariaQty|bookAdded|bookFormat|pdpEdition|pdpOption|wishlist|bookShare|bookLinkCopied)/ },
    { title: "Extras, questions, box sets & gift cards", match: /^(pdpAddOn|pdpBoxSet|pdpGift|pdpAsk|pdpQuote)/ },
    { title: "Description, details & tabs", match: /^(tab|spec|field(Yes|No|OpenFile)$|productDescriptionLabel|pdpDescription|noDescription|pdpDetailsAria|pdpPolicy)/ },
    { title: "Back-in-stock alert", match: /^alert/ },
    { title: "Related books & bundles", match: /^(related|bundle)/ },
  ],
  Header: [
    { title: "Menu links", match: /^(nav\w*|\w+NavLink|secondaryNavigationAria|ariaMainNavigation)$/ },
    { title: "Announcement countdown & close", match: /^announce/ },
    { title: "Icons & buttons (read aloud)", match: /^(aria\w+|cartLabel|currencyLabel|logoAlt)$/ },
  ],
  Footer: [
    { title: "Headings, about, copyright & seller", match: /^footer(About|ExploreHeading|ConnectHeading|NavHeading|Wordmark|LegalHeading|LocationHeading|Location|HoursHeading|Hours|Copyright|SoldBy)$/ },
    { title: "Footer links & icons", match: /^footer(Link\w+|\w+Aria|Admin)$/ },
    { title: "Policy link titles", match: /^policyTitle/ },
    { title: "Currency picker & Back to top", match: /^(footerCurrency|backToTop)/ },
  ],
  Cart: [
    { title: "Review bag changes", match: /^cartReview/ },
    { title: "Bag heading, rows & total", match: /^cart(Title|Empty|Count|Close|Each|Remove|Subtotal|Shipping|Total|Checkout|Delivery|Continue|OnlyAvailable|Qty|Decrease|Increase|Preorder|AddOn|GiftCard|BoxSet)/ },
    { title: "Free-shipping bar & suggestion", match: /^cart(FreeShip|Upsell)/ },
    { title: "Shipping cost preview", match: /^cartEstimate/ },
    { title: "“Added to your bag” notice", match: /^cartAdded/ },
    { title: "Discount code box", match: /^cartCode/ },
    { title: "Order note box", match: /^cartNote/ },
    { title: "Terms checkbox", match: /^cartTerms/ },
    { title: "Save for later", match: /^cartSave/ },
    { title: "Sale savings", match: /^cartYouSave/ },
    { title: "Trust badges", match: /^trust/ },
    { title: "The bag as a page, and the closed bag", match: /^cart(PagePicksHeading|TabReminder)/ },
  ],
  Reviews: [
    { title: "Summary & filters", match: /^reviews(Heading|Loading|Empty|LoadError|Retry|None|Count|Featured|Verified|Filter|Sort|Helpful)/ },
    { title: "Write a review", match: /^reviews(Write|Rating|Name|Email|Headline|Body|Submit|Thanks|Moderated|Star|Author|Reply|More|Title|Date|Guidance)/ },
    { title: "Photos from customers", match: /^review(Photos|Form)/ },
    { title: "Questions & Answers", match: /^qa/ },
    { title: "Buy-box trust indicators", match: /^buyBox/ },
  ],
};

export const MORE_WORDS = "More words";

/** A text group's fields split into its sub-sections (unmatched → "More words"); one section when unmapped. */
export function textSubsectionsFor<T extends { key: string }>(group: { group: string; fields: T[] }): { title: string; fields: T[] }[] {
  const subs = TEXT_SUBSECTIONS[group.group];
  if (!subs) return [{ title: "", fields: group.fields }];
  const byPriority = [...subs].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const home = new Map<string, string>();
  for (const f of group.fields) {
    const sub = byPriority.find(x => x.match.test(f.key));
    home.set(f.key, sub ? sub.title : MORE_WORDS);
  }
  const out = subs.map(x => ({ title: x.title, fields: group.fields.filter(f => home.get(f.key) === x.title) })).filter(x => x.fields.length);
  const rest = group.fields.filter(f => home.get(f.key) === MORE_WORDS);
  if (rest.length) out.push({ title: MORE_WORDS, fields: rest });
  return out;
}

/** Labels the owner rewrote (including deliberately blank ones). */
export function changedCopyCount(fields: { key: string }[], design: any): number {
  return fields.filter((f) => typeof design?.copy?.[f.key] === "string").length;
}
