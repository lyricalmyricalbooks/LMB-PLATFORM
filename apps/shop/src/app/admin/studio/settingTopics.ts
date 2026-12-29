// Settings sorted by the thing they change (24 December 2026, Julian: "you need to find a better way to organize and present
// info like this"). A part's settings used to be sorted by kind (colours, spacing, show or hide), so everything about
// "Sold out" was in three lists. Now a part has topics named after what an owner sees: Photo, Name, Price, Sold out. Inside a
// topic a switch comes first, and what only matters while it is on shows under it. Nothing is ever left out: a setting no
// topic names goes to a plain one by its kind. Pure; drawn by StudioMoreChoices.tsx.
import type { PickedField } from "./elementCatalog";
import { STYLE_TOPICS } from "./styleTopics";
import { cut, keysOf, set, sw, topic, type TopicIcon, type TopicSet, type TopicSpec } from "./topicSpec";

export type { TopicIcon, TopicSet, TopicSpec };

const FIELDS_BOX = [topic("boxes", "The boxes to fill in", "box",
  set("Colours", "pdpFieldBg=Background", "pdpFieldText=Words"),
  set("Outline", "pdpFieldBorderColor=Colour", "pdpFieldBorderWidth=Thickness", "pdpFieldRadius=Round corners", "pdpFieldFocusColor=While typing"))];

/** The topics of each part, in the order an owner reads the part. Keyed like PIECE_SETTINGS (productPieces.ts). */
export const TOPICS: Record<string, TopicSpec[]> = {
  shopCards: [
    topic("photo", "Photo", "photo",
      set("", "imageAspectRatio=Shape", "photoOutline=Outline", "photosNoBackdrop=Nothing behind cut-out photos", "cardRadius=Round corners"),
      set("Fit", "catalogImageFit=How it fills the space", "catalogImageFocalX=Keep in view, across", "catalogImageFocalY=Keep in view, down"),
      set("", "productHoverEffect=When pointed at", "placeholderImageUrl=When there is no photo")),
    topic("name", "Name", "letters",
      set("", "cardTitleFont=Font", "cardTitleSize=Size", "cardTitleSizeMobile=Size on phones", "cardTitlePhoneMin=Never smaller than", "cardTitleWeight=Thickness", "cardTitleTracking=Space between letters", "catalogTitleTransform=Capitals", "productTitleColor=Colour"),
      set("", "catalogCardRuleWidth=Line above the name")),
    topic("price", "Price", "price",
      set("Where and when", "catalogPriceStyle=Style", "cardPriceTagBg=Tag colour", "showPriceOnHover=Only when pointed at", "cardPriceStackPhone=Under the name on phones"),
      set("Letters", "cardPriceFont=Font", "cardPriceSize=Size", "cardPriceSizeMobile=Size on phones", "cardPriceWeight=Thickness", "productPriceColor=Colour", "cardPriceOldColor=Old price colour")),
    topic("lines", "Extra lines", "lines",
      set("Under the name", "cardLine1=First line", "cardLine2=Second line"),
      sw("showCardCreator=Maker or artist", "cardCreatorColor=Colour", "cardCreatorSize=Size"), sw("showCardFormats=Formats", "cardFormatsColor=Colour"),
      sw("showCardSwatches=Colour swatches"), sw("showCollectionMeta=Category"), set("", "cardRatingStarColor=Star colour")),
    topic("buttons", "Buttons", "button",
      set("Add to bag", "productCTA=Words", "quickAddStyle=Style"), sw("showQuickView=Quick view")),
    topic("tags", "Sale, new and low stock", "tag",
      set("", "cardTagStyle=Style", "badgeBgPrimary=Tag colour", "badgeTextPrimary=Colour of the words"),
      sw("showSaleBadge=Sale", "saleBadgeLabel=Words", "showSalePercent=Say how much is saved"), sw("showNewBadge=New", "newBadgeLabel=Words", "newBadgeDays=For how many days"),
      set("", "showPreorderBadge=Pre-order", "showComingSoonBadge=Coming soon"), set("Low stock", "lowStockCardThreshold=Say it from", "lowInventoryColor=Colour")),
    topic("soldOut", "Sold out", "soldOut",
      sw("showSoldOutBadge=Say “Sold out”", "soldOutBadgeStyle=Style", "soldOutBadgePosition=Corner", "soldOutBadgeSize=Size of the words", "soldOutBadgeBg=Badge colour", "soldOutBadgeText=Colour of the words"),
      set("", "soldOutPhotoFade=Grey out the photo")),
    topic("card", "The whole card", "card", set("", "cardDesign=Design", "productCardStyle=Frame", "cardShadowDepth=Shadow")),
  ],
  shopTitle: [
    topic("name", "Title", "letters", set("", "catalogHeadingFont=Font", "catalogHeadingSize=Size", "catalogHeadingSizeMobile=Size on phones", "catalogHeadingCase=Capitals", "catalogHeadingColor=Colour")),
    topic("path", "Path above it", "link", sw("showCollectionBreadcrumbs=Show the path")),
  ],
  shopCategories: [
    topic("beside", "Buttons beside the title", "button",
      set("", "shopFilterBarLook=Style", "shopFilterBarPick=A choice at the end", "shopFilterBarPickName=Which choice", "shopFilterBarFont=Font", "shopFilterBarBorderColor=Outline colour", "shopFilterBarActiveColor=Picked button colour"),
      set("", "shopFilterBarCounts=Say how many", "shopFilterBarInStock=“In stock” button")),
    topic("row", "Row of buttons", "list", set("", "categoryChipShowCounts=Say how many", "categoryChipsShowPages=Your menu pages too")),
  ],
  main: [
    topic("design", "Layout", "layout", set("", "pdpLayout=Design", "productAlignment=Words line up", "pdpRuledRows=Lines between the pieces")),
    topic("box", "Box around the words", "card",
      set("Colours", "elementSchemes.buyCard=Colour set", "pdpCardBg=Background", "pdpCardDividerColor=Lines inside"),
      set("Outline and shadow", "pdpCardBorderColor=Outline colour", "pdpCardBorderWidth=Outline thickness", "pdpCardShadowColor=Shadow colour", "pdpCardShadowOffset=Shadow distance"),
      set("", "pdpCardPadding=Room inside")),
    topic("path", "Way back at the top", "link", sw("pdpShowBreadcrumb=Path to this product"), sw("pdpShowBackLink=“Back” link", "pdpShowBackArrow=With an arrow")),
    topic("bar", "Add to bag that stays in sight", "button", sw("pdpStickyBar=Show the bar", "pdpStickyPhoneOnly=Only on phones")),
    topic("small", "Small labels", "letters", set("", "pdpMetaFont=Font", "pdpMetaSize=Size", "pdpMetaColor=Colour")),
  ],
  photos: [
    topic("shape", "Shape and size", "photo",
      set("", "productImageFrameMode=Frame", "productImageAspectLandscape=Wide photos", "productImageMaxWidth=Size", "productPhotoOutline=Outline", "productBorderRadius=Round corners")),
    topic("thumbs", "Small photos", "list",
      set("Where", "pdpThumbPosition=Place", "pdpThumbsPhone=On phones", "pdpPhotoDots=Dots under the photo"),
      set("Rows", "pdpThumbWrap=On several rows", "pdpThumbPerRow=In a row", "pdpThumbFill=Fill the width", "pdpThumbLastRow=Short last row"),
      set("Look", "pdpThumbSize=Size", "pdpThumbGap=Space between", "pdpThumbShape=Shape", "pdpThumbActiveColor=Outline of the picked one")),
    topic("zoom", "Zoom and videos", "search",
      sw("showPdpMagnifier=Zoom follows the mouse", "pdpMagnifierLevel=How much bigger"), set("", "showZoom=Zoom button", "productImageHoverScale=Grow when pointed at", "showProductVideos=Videos among the photos")),
    topic("viewer", "Enlarged photo", "eye",
      set("", "pdpViewerShade=Behind the photo"), sw("pdpViewerShowCount=Say “2 of 5”", "pdpViewerCountColor=Colour"),
      set("Buttons", "pdpViewerButtonShape=Shape", "pdpViewerButtonBg=Background", "pdpViewerButtonIcon=Picture on them", "pdpViewerButtonBorderColor=Outline")),
    topic("frame", "Frame, shadow and glow", "edges",
      set("Frame", "pdpPhotoBorderWidth=Thickness", "pdpPhotoBorderColor=Colour", "pdpShowCaption=Caption under the photo"),
      set("", "productImageShadow=Shadow"), sw("showAmbientGlow=Glow behind the photo", "glowIntensity=Strength", "productImageGlowColor=Colour")),
  ],
  heading: [
    topic("name", "Title", "letters", set("", "pdpTitleFont=Font", "pdpTitleSize=Size", "pdpTitleSizeMobile=Size on phones", "pdpTitleCase=Capitals", "pdpTitleColor=Colour")),
    topic("under", "Under the title", "lines", set("", "productSubtitleWeight=Thickness of the second line", "showPdpArtistLinks=Links to the maker")),
  ],
  price: [
    topic("price", "Price", "price", set("", "pdpPriceFont=Font", "pdpPriceSize=Size", "pdpPriceSizeMobile=Size on phones", "pdpPriceColor=Colour", "pdpPriceOnChoices=Leave it out when choices show theirs")),
    topic("stock", "Stock line", "tag", set("", "lowStockProductThreshold=Say “only a few left” from", "pdpStockColor=Dot colour")),
    topic("count", "Countdowns", "clock",
      sw("showPdpSaleCountdown=Sale ends in…", "pdpSaleCountdownWithin=Start this many hours before"), sw("showPdpReleaseCountdown=Pre-order is out in…", "pdpReleaseCountdownWithin=Start this many hours before"), sw("showPdpLaunchCountdown=Launch in…")),
    topic("notes", "Lines under the price", "lines", set("", "showPdpTaxNote=Tax and shipping", "pdpShowPayLater=Pay over time")),
  ],
  formats: [
    topic("dots", "Colour dots", "colour", set("", "pdpSwatchSize=Size", "pdpSwatchShape=Shape")),
    topic("buttons", "Choice buttons", "button",
      set("How they sit", "pdpChipRows=One under another", "pdpChipColumns=How many in a row"),
      set("Names", "pdpChoiceNames=Say what each choice is", "pdpChoiceHeads=Name left, picked right", "pdpSizeLink=Size guide link"),
      set("Words", "pdpChipShowPrice=Say the price", "pdpChipTextSize=Size", "pdpChipCase=Capitals", "pdpChipTextColor=Colour"),
      set("Outline", "pdpChipBg=Background", "pdpChipBorderColor=Colour", "pdpChipBorderWidth=Thickness", "pdpChipRadius=Round corners")),
    topic("picked", "Picked and sold out", "tag", set("Picked", "pdpChipActiveBg=Background", "pdpChipActiveText=Words", "pdpChipActiveBorder=Outline"), set("Sold out", "pdpChipSoldOutStrike=Strike it through")),
  ],
  addOns: FIELDS_BOX, giftCard: FIELDS_BOX,
  buy: [
    topic("button", "Add to bag", "button", set("", "addToBagLabel=Words", "productCtaWidth=Width", "productCtaSize=Size", "productCtaAnimation=Movement")),
    topic("more", "More ways to buy", "price", set("", "pdpShowBuyNow=“Buy it now” button", "pdpShowExpressCheckout=Apple Pay and Google Pay", "showPdpBulkQuote=Ask for a bulk price")),
    topic("lines", "Lines under the button", "lines",
      set("", "showPdpFreeShipping=Free shipping", "showPdpPickup=Pick-up", "showPdpInBag=Already in your bag", "showPdpOrderLimit=Limit per order", "showPdpPaymentIcons=Payment icons", "pdpShowBuyBoxTrust=Stock, shipping and returns", "showPdpAskQuestion=Ask a question")),
    topic("ship", "When it ships", "clock", set("", "pdpShipByDays=Working days you need", "pdpShipByCutoff=Cut-off hour", "pdpShipByCountdownHours=Count down from, in hours", "pdpShipByClosedDays=Days you are closed")),
    topic("with", "Bought together", "box", sw("showBundleWidget=Show it", "productBundleLayout=Style")),
    topic("soon", "Before it is out", "mail",
      sw("showComingSoonSignup=“Email me when it's out”"), sw("showPdpLaunchCountdown=Launch in…"), sw("showPdpLaunchList=Join the list", "pdpListBg=Background once joined", "pdpListText=Words once joined"),
      sw("showPdpEarlyAccess=Early access", "pdpEarlyBg=Background", "pdpEarlyText=Words")),
  ],
  backInStock: [
    topic("box", "The box", "box", set("", "pdpAlertBg=Background", "pdpAlertHeadingColor=Heading colour", "pdpAlertPadding=Room inside"), set("Outline", "pdpAlertBorderColor=Colour", "pdpAlertBorderWidth=Thickness", "pdpAlertRadius=Round corners")),
    topic("send", "Email box and button", "mail", set("Email box", "pdpAlertFieldBorderColor=Outline"), set("Button", "pdpAlertButtonBg=Background", "pdpAlertButtonText=Words", "pdpAlertButtonBorderColor=Outline")),
  ],
  details: [
    topic("shows", "What it shows", "list",
      set("", "showPdpFacts=Facts from the product", "showSpecs=Specifications", "showPdpEditionDetails=Edition details", "showPdpArtistBio=About the maker"), set("", "pdpSpecsStyle=Specifications look like")),
    topic("place", "How it is set out", "layout", set("", "productDetailsLayoutPhone=On phones", "pdpDescriptionFirst=Description comes first", "pdpDetailLines=Lines and boxes", "pdpShowDetailIcons=Icons by the headings")),
    topic("text", "Description", "letters",
      set("Letters", "pdpDescFont=Font", "pdpDescSize=Size", "pdpDescSizeMobile=Size on phones", "pdpDescLineHeight=Space between lines", "pdpDescColor=Colour", "pdpDescAlign=Lines up"),
      set("Width", "pdpPanelTextWidth=Width of the words"),
      sw("pdpDescriptionFold=“Read more” on long ones", "pdpDescriptionFoldLines=Lines before it"),
      set("Lines", "pdpRuledText=Between paragraphs", "pdpRuledEveryLine=Under every line")),
    topic("quotes", "Headings, links and quotes", "words",
      set("Headings", "pdpDescHeadingFont=Font", "pdpDescHeadingSize=Size", "pdpDescHeadingColor=Colour"), set("Links", "pdpDescLinkColor=Colour", "pdpDescLinkUnderline=Underline"),
      set("", "pdpDescQuoteColor=Line beside a quote", "pdpDescBlockGap=Space around them")),
    topic("tabs", "Tabs", "card", set("Colours", "pdpTabActiveBg=Picked tab", "pdpTabActiveText=Words on it", "pdpPanelBorderColor=Outline"), set("Order", "pdpTabOrder1=First", "pdpTabOrder2=Second", "pdpTabOrder3=Third", "pdpTabOrder4=Fourth", "pdpTabOrder5=Fifth")),
  ],
  hdrMain: [
    topic("colours", "Colours", "colour", set("", "elementSchemes.header=Colour set", "headerBg=Background", "headerColor=Words", "headerStyle=See-through amount")),
    topic("photo", "Over the first photo", "photo", set("", "headerOnPhoto=On the home page", "transparentHeader=See-through there", "phoneHeaderSolid=Solid on phones")),
    topic("scroll", "While scrolling", "move", sw("stickyHeader=Stays at the top", "stickyHeaderHideOnScroll=Hides on the way down"), set("", "headerFloating=Floats over the page")),
    topic("logo", "Logo place", "logo", set("", "logoPosition=Where it sits", "navAroundLogo=Links on both sides of it")),
    topic("size", "Width and line", "space", set("", "catalogHeaderWidth=Width", "catalogHeaderRuleWidth=Line under it")),
    topic("phones", "On phones", "phone", set("", "phoneCompactHeader=Compact", "phoneHeaderBagOnly=Only menu, name and bag", "classicPhoneMenu=Classic header: links in the menu", "phoneNameSide=Where your name sits")),
    topic("where", "Where it shows", "eye", set("", "showStoreChromeOnUtilityPages=On account and order pages", "hideAdminLink=Hide the “Admin” link")),
  ],
  hdrAnnouncement: [
    topic("colours", "Colours", "colour", set("", "announcementBg=Background", "announcementColor=Words")),
    topic("letters", "Letters", "letters", set("", "announcementFontSize=Size", "announcementWeight=Thickness", "announcementTracking=Space between letters", "announcementCase=Capitals")),
    topic("move", "Movement", "move", sw("announcementScrolling=Words roll past", "announcementSpeed=Speed"), set("", "announcementRotateSeconds=Seconds per message")),
    topic("count", "Countdown and closing", "clock", sw("announcementCountdown=Count down to the end", "announcementCountdownWithin=Start this many hours before"), set("", "announcementDismissible=Shoppers can close it")),
  ],
  hdrLogo: [
    topic("image", "Logo picture", "photo", sw("logoTint=Draw it in one colour", "logoColor=Colour"), set("", "logoHoverColor=When pointed at")),
    topic("name", "Your name in letters", "letters",
      set("What it says", "logoText=Words", "wordmarkPrimary=First word", "wordmarkSecondary=Second word"),
      set("How it looks", "wordmarkStyle=Style", "wordmarkFont=Font", "wordmarkSize=Size", "wordmarkSizePhone=Size on phones", "wordmarkWeight=Thickness", "wordmarkTracking=Space between letters"),
      set("Small picture before it", "wordmarkMarkUrl=Picture", "wordmarkMarkColor=Colour"),
      set("Second word", "wordmarkSecondaryMuted=Softer", "wordmarkSecondaryColor=Colour")),
    topic("big", "Big name across the page", "logo", set("", "catalogMastheadText=Words", "brandTransform=Capitals", "catalogMastheadDesktop=Size", "catalogMastheadMobile=Size on phones")),
    topic("phones", "On phones", "phone", set("", "phoneLogoFirstWord=Only the first word")),
  ],
  hdrLinks: [
    topic("letters", "Letters", "letters", set("", "navFont=Font", "navLinkSize=Size", "navLinkWeight=Thickness", "navLinkSpacing=Space between letters")),
    topic("colours", "Colours", "colour", set("", "navLinkColor=Colour", "navLinkActiveColor=Page you are on", "navLinkOpacity=Strength of the others")),
    topic("place", "Place and space", "space",
      set("", "navPlacement=Where categories sit", "navCentred=In the middle", "navGap=Space between links", "showSecondaryNavigation=Second row of links"),
      set("When they don't fit", "navLineMode=What happens", "navFitMin=Never smaller than"), set("Category links", "catalogNavGapDesktop=Space between", "catalogNavGapMobile=Space between on phones")),
    topic("style", "Style", "button", set("", "navStyle=Style"), set("Stickers", "navPillRadius=Round corners", "navPillRotate=Tilted", "navPillActivePalette=Many colours")),
    topic("drop", "Drop-down menus", "menu",
      set("", "navDropdownLayout=Style", "navFlatSubcategories=No drop-downs", "navDropdownHideAll=Hide “All”", "navDropdownTransform=Capitals"),
      set("Categories", "navDropdownBg=Background", "navDropdownTextColor=Links", "navDropdownBorderColor=Outline", "navDropdownBorderWidth=Outline thickness"),
      set("Other menus", "headerMenuPanelBg=Background", "headerMenuPanelTextColor=Links", "headerMenuPanelBorderColor=Outline", "headerMenuPanelRadius=Round corners")),
    topic("phones", "Phone menu", "phone",
      sw("showMobileNavigation=Show it", "mobileNavStyle=Style", "mobileNavTabSize=Size of the tabs"),
      sw("phoneMenuFullScreen=Fills the screen", "phoneMenuLinkSize=Size of the links", "phoneMenuFooterColours=In the footer's colours", "phoneMenuDrawing=With your drawing", "phoneMenuDrawingSize=Width of the drawing", "phoneMenuDrawingSide=Where it sits"),
      set("", "phoneMenuWord=A word instead of lines", "phoneMenuFoldSubs=Fold sub-categories", "showSocialInMobileMenu=Social icons")),
  ],
  hdrSearch: [topic("finds", "What it shows", "search",
    set("Before typing", "searchNewInCount=New products", "searchSuggestions=Popular searches"), set("While typing", "searchResultLimit=Most results", "searchArtistLimit=Most makers", "searchCategoryLimit=Most categories"), set("", "searchTryLimit=Categories when nothing fits"))],
  ftrMain: [
    topic("colours", "Colours", "colour", set("", "elementSchemes.footer=Colour set", "footerBg=Background", "footerTextColor=Words and links", "footerHeadingColor=Headings", "footerLinkHoverColor=Links pointed at", "footerAccentColor=Bright colour")),
    topic("columns", "Columns", "layout", set("", "footerColumns=Several columns", "footerLayout=How many")),
    topic("lines", "Lines", "lines", sw("showFooterDividers=Between the rows", "footerDividerColor=Colour"), sw("showFooterAccentLine=Along the top", "footerAccentLineWidth=Thickness")),
    topic("size", "Size and space", "space", set("", "footerTextSize=Size of the words", "footerPaddingY=Room above and below", "footerPaddingYMobile=The same on phones")),
    topic("name", "Big name", "logo", set("", "footerGiantSize=Size", "footerNameFit=From edge to edge", "footerNameLast=At the very bottom")),
  ],
  ftrBrand: [topic("logo", "Logo", "logo", set("", "footerLogoUrl=Picture", "footerLogoWidth=Width"), set("Place", "footerBrandAlign=Where it sits", "footerBrandVAlign=Lines up with", "footerBrandCenterMobile=In the middle on phones", "showFooterBrandDivider=Line beside it"))],
  // A part added to the page (sectionStyleSchema.ts). Its words, layout and phone settings have topics of their own (StudioInspector.tsx).
  section: [
    topic("background", "Background", "photo",
      set("Colour", "colorSchemeId=Colour set", "bgColor=Colour", "panelFill=Box colour"), set("Two colours", "bgGradientFrom=From", "bgGradientTo=To", "bgGradientDir=Direction"),
      set("Picture", "bgImageUrl=Picture", "bgImageSize=Size", "bgImagePosition=What stays in view", "parallax=Drifts while scrolling"), set("Pattern", "bgPattern=Pattern", "patternColor=Colour")),
    topic("letters", "Letters", "letters",
      set("Heading", "headingFontOverride=Font", "headingSize=Size", "headingWeight=Thickness", "headingLineHeight=Space between lines", "headingColor=Colour", "headingGradientFrom=Two colours, from", "headingGradientTo=Two colours, to"),
      set("Other words", "bodyFontOverride=Font", "bodyColor=Colour"), set("All of them", "textTransform=Capitals", "letterSpacingOverride=Space between letters", "lineHeightOverride=Space between lines")),
    topic("buttons", "Buttons", "button", set("", "btnStyle=Style", "btnBg=Background", "btnText=Words", "btnRadius=Round corners", "btnUppercase=Capitals", "btnMagnetic=Follows the mouse")),
    topic("boxes", "Boxes, outline and shadow", "card",
      set("Boxes in it", "boxColor=Background", "raisedBoxColor=Raised boxes", "lineColor=Lines"), set("Around it", "outlineWidth=Outline", "outlineColor=Outline colour", "cornerRadius=Round corners", "boxShadow=Shadow", "backdropBlur=Blur what is behind")),
    topic("shape", "Shape", "edges",
      set("Edges", "edgeShape=Bottom edge", "shapeDividerTop=Shape at the top", "shapeDividerTopColor=Its colour", "shapeDividerBottom=Shape at the bottom", "shapeDividerBottomColor=Its colour"),
      set("Photos", "photoFrame=Shape", "photoHang=Hangs over the next part"), set("Whole part", "tilt=Tilt", "overlapAbove=Over the part above")),
    topic("move", "Movement", "move",
      set("As it appears", "animation=The whole part", "revealBlocks=One thing after another", "staggerStep=Wait between them", "motionDuration=How long it takes", "motionDelay=Wait before it starts"),
      set("When pointed at", "hoverEffect=The whole part", "blockHover=Things in it"), sw("sticky=Stays in sight while scrolling", "stickyTop=Distance from the top"), set("", "motionOffOnPhones=No movement on phones")),
  ],
  tag: [topic("own", "Your own labels", "tag", set("", "showDetailBadges=Badges from your product details"))],
  shopMain: [topic("grid", "Rows of products", "space", set("", "productColumnsMobile=Columns on phones", "catalogGridGap=Space between products")),
    topic("wall", "The wall", "layout", set("", "shopWallLarge=First product large", "wallCellHeight=Height of a cell", "wallLineWidth=Thickness of the lines", "wallLargeColor=Behind the large product", "wallWordsColor=Cell of words"), sw("shopWallWords=The title among the products", "shopWallWordsAfter=After how many")),
    topic("rows", "The big list", "layout", set("", "rowNameSize=Size of the names", "rowHeight=Height of a line", "rowLineWidth=Thickness of the lines", "rowPhotos=Photos"))],
  shopFilter: [topic("bar", "Filter bar", "list", set("", "shopControlsStyle=Letters", "catalogStateInUrl=Keep the shopper's place when they come back"))],
  hdrBag: [topic("bag", "Bag button", "button", set("", "catalogCartPlacement=Where it sits", "catalogCartTotalPlaceholder=Words when it is empty"))],
  ftrSmall: [topic("shows", "What it shows", "eye", set("", "showFooterAdminLink=“Admin” link", "showPoweredBy=“Powered by” line", "footerBarPaddingY=Room above and below"))],
  ftrSocial: [topic("icons", "Icons", "button", set("", "footerSocialIconSize=Size"), sw("footerSocialBoxes=In square buttons", "footerSocialHoverColor=Colour when pointed at"))],
  ftrPayment: [topic("icons", "Icons", "price", set("", "footerPaymentIconColor=Colour", "footerPaymentIconOpacity=Strength", "footerPaymentIconHoverOpacity=Strength when pointed at"))],
  ftrLinks: [topic("links", "Link groups", "list", set("", "footerNavigationLayout=Set out as", "footerLinksAlign=Where they sit", "footerColumnGap=Space between groups", "footerLinkGap=Space between links", "footerGroupHeadingsAccent=Bright headings"))],
};

/** The box around one thing on the page (storefrontRegions.ts): the same few topics whatever the thing is. Keys are the end of
 *  the setting's address; a phone's or tablet's own value has the same name, because the panel shows one size at a time. */
const REGION_TOPICS: TopicSpec[] = [
  topic("region-show", "Show it", "eye", set("", "Visible=Show it")),
  topic("region-colours", "Colours", "colour", set("", "Background=Background", "Color=Words")),
  topic("region-letters", "Letters", "letters", set("", "Font=Font", "Size=Size", "Weight=Thickness", "LineHeight=Space between lines", "LetterSpacing=Space between letters", "Case=Capitals", "Align=Lines up")),
  topic("region-photo", "Photo", "photo", set("", "ImageFit=How it fills the space", "ImagePositionX=Keep in view, across", "ImagePositionY=Keep in view, down")),
  topic("region-edges", "Outline and corners", "edges", set("", "Border=Outline colour", "BorderWidth=Outline thickness", "Radius=Round corners")),
  topic("region-space", "Space around it", "space",
    set("Inside", "Padding=All sides", "PaddingTop=Top", "PaddingBottom=Bottom", "PaddingLeft=Left", "PaddingRight=Right"), set("Outside", "MarginTop=Top", "MarginBottom=Bottom", "MarginLeft=Left", "MarginRight=Right")),
  topic("region-size", "Size", "layout", set("", "Width=Widest it gets", "ElementWidth=Width", "Height=Height", "Columns=Columns", "Gap=Space between things in it")),
];
const REGION_KEY = new RegExp(`(${REGION_TOPICS.flatMap(t => t.sets.flatMap(s => s.keys)).map(k => k.split("=")[0]).sort((a, b) => b.length - a.length).join("|")})$`);
const address = (key: string) => (key.startsWith("regions.") ? `regions:${REGION_KEY.exec(key)?.[1] || key}` : key);

/** Where a setting no topic names goes: by its kind, in plain words. Region boxes and rarely opened parts live here. */
const KINDS: { id: string; title: string; icon: TopicIcon; test: (key: string, kind: string) => boolean }[] = [
  { id: "show", title: "Show or hide", icon: "eye", test: (k, kind) => kind === "toggle" && /(^(show|hide|pdpShow)[A-Z]|Visible$|Show[A-Z])/.test(k) },
  { id: "photo", title: "Photo", icon: "photo", test: k => /(Image|Photo|Thumb)/.test(k) },
  { id: "space", title: "Space and size", icon: "space", test: k => /(Padding|Margin|Gap|Spacing(?!Letter)|Width|Height|Columns|Placement|Layout|Position|PaddingY)(Top|Right|Bottom|Left|Mobile)?$/.test(k) && !/(LineHeight|BorderWidth|RuleWidth)$/.test(k) },
  { id: "edges", title: "Edges", icon: "edges", test: k => /(Radius|Border|Shadow|Outline|Rule|Divider)/.test(k) },
  { id: "letters", title: "Letters", icon: "letters", test: k => /(Font|FontSize|TextSize|TitleSize|Weight|Tracking|LetterSpacing|LineHeight|Case|Transform|Align|TextColor)$/.test(k) },
  { id: "colours", title: "Colours", icon: "colour", test: (k, kind) => kind === "color" || k.startsWith("elementSchemes.") },
];
export const MORE_SETTINGS = "More settings";
const REST = { id: "rest", title: "How it works", icon: "list" as TopicIcon };

export type DrawnSet = { title?: string; /** The switch that opens the rest. */ on?: PickedField; fields: PickedField[] };
export type DrawnTopic = { id: string; title: string; icon: TopicIcon; sets: DrawnSet[]; fields: PickedField[] };

const LIST_OF = new Map(Object.entries(STYLE_TOPICS).flatMap(([group, specs]) => specs.flatMap(spec => keysOf(spec).map(key => [`${group}:${key}`, spec] as const))));

/** The page of settings a setting is on, as links write it: `checkout/ways` (lib/studioLocation.ts). */
export const settingPage = (group: string, key: string): string | undefined => { const spec = LIST_OF.get(`${group}:${key}`); return spec && `${group}/${spec.id}`; };

/** A part's settings as topics, in order. Every field given comes back exactly once. */
export const topicsFor = (id: string, fields: PickedField[]): DrawnTopic[] => draw(TOPICS[id] || [], fields);

/** A category of "Every setting" as topics; what styleTopics.ts does not name waits under "More settings". */
export function styleTopicsFor(group: PickedField["group"]): DrawnTopic[] {
  return draw(STYLE_TOPICS[group.id] || [], group.fields.map(field => ({ group, field })), Boolean(STYLE_TOPICS[group.id]));
}

function draw(specs: TopicSpec[], fields: PickedField[], named = false): DrawnTopic[] {
  const left = new Map<string, PickedField>();
  for (const f of fields) { const at = address(f.field.key); left.set(left.has(at) ? f.field.key : at, f); }
  const take = (entry: string, from = ""): PickedField | undefined => {
    const { key, name } = cut(entry), found = left.get(from + key);
    if (!found) return undefined;
    left.delete(from + key);
    return name ? { ...found, field: { ...found.field, short: name } } : found;
  };
  const out: DrawnTopic[] = [];
  for (const [spec, from] of [...specs.map(t => [t, ""] as const), ...REGION_TOPICS.map(t => [t, "regions:"] as const)]) {
    const sets = spec.sets.map((s): DrawnSet => ({ title: s.title, on: s.on ? take(s.on, from) : undefined, fields: s.keys.map(k => take(k, from)).filter(Boolean) as PickedField[] })).filter(s => s.on || s.fields.length);
    if (sets.length) out.push({ id: spec.id, title: spec.title, icon: spec.icon, sets, fields: sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.fields]) });
  }
  if (named) {
    const more = [...left.values()];
    return more.length ? [...out, { id: "more-settings", title: MORE_SETTINGS, icon: "list", sets: [{ fields: more }], fields: more }] : out;
  }
  const rest = new Map<string, DrawnTopic>(), order: string[] = [], listed = new Map<string, TopicSpec>();
  for (const f of left.values()) {
    // The lists of "Every setting" are already named after things; a part without topics of its own reads the same.
    const plain = KINDS.find(k => k.test(f.field.key, f.field.kind)) || REST, list = LIST_OF.get(`${f.group.id}:${f.field.key}`);
    if (list) listed.set(`list-${list.id}`, list);
    const kind = list ? { id: `list-${list.id}`, title: list.title, icon: list.icon } : plain, had = rest.get(kind.id);
    if (had) { had.fields.push(f); had.sets[0].fields.push(f); }
    else { const list = [f]; order.push(kind.id); rest.set(kind.id, { id: out.some(t => t.id === kind.id) ? `${kind.id}-more` : kind.id, title: out.some(t => t.title === kind.title) ? `More: ${kind.title.toLowerCase()}` : kind.title, icon: kind.icon, sets: [{ fields: list }], fields: [...list] }); }
  }
  // Such a list also keeps its short names, and what a switch decides waits under that switch.
  for (const [id, spec] of listed) {
    const topic = rest.get(id)!, sets = draw([spec], topic.fields, true)[0].sets, fields = sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.fields]);
    if (fields.length === topic.fields.length) rest.set(id, { ...topic, sets, fields });
  }
  const last = [...KINDS, REST].map(k => k.id as string);
  return [...out, ...order.sort((a, b) => last.indexOf(a) - last.indexOf(b)).map(k => rest.get(k)!)];
}
