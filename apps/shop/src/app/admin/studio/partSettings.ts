// Which of a part's settings its layout uses (27 December 2026). A part has one list of settings for all its layouts, and
// most layouts draw only some of them: a contact form without a photo ignores "Photo on", a collage of joined photos ignores
// the opening's button. Every starter picks a layout for each part, so without this an owner met settings that did nothing.
// A setting left out here shows in every layout. What was typed in one that waits stays saved and is back with its layout.
//
// partSettings.test.tsx draws every part in every layout and fails when a setting that shows does nothing, or one that waits
// here would have changed the page. A new layout or setting is checked with nothing to add there.
type Settings = Record<string, any>;
type When = (s: Settings, item: Settings) => boolean;

/** The setting (`key`) is one of these. Unset is "". */
const is = (key: string, ...values: string[]): When => (s) => values.includes(String(s?.[key] ?? ""));
const not = (key: string, ...values: string[]): When => (s) => !values.includes(String(s?.[key] ?? ""));
const has = (key: string): When => (s) => Boolean(s?.[key]);
const both = (...all: When[]): When => (s, item) => all.every((when) => when(s, item));
/** One rule for several settings. */
const each = (keys: string, when: When): Record<string, When> => Object.fromEntries(keys.split(" ").map((key) => [key, when]));

/** A setting that is on unless it was switched off. */
const on = (key: string): When => (s) => s?.[key] !== false;
const showsPosts: When = (s) => s.source === "posts" || (s.source !== "cards" && !(s.items || s.blocks || []).length);
const OWN_ROOM = ["wall", "band", "rows", "line"], gridCards = not("gridStyle", "names", "halves", ...OWN_ROOM);
const roomForLead: When = (s) => ["names", "halves"].includes(s.gridStyle) || !OWN_ROOM.includes(s.gridStyle) && Number(s.columnsDesktop ?? 3) >= 3;
const noPhoto: When = (_s, item) => !item.imageUrl;
const plainPage = is("design", ""), pageWithPhoto = not("design", ""), ownPage = both(plainPage, has("ownStyle"));
const pairOrUnder = not("layout", "pair", "drawing", "under");
const photoOpening = not("layout", "words", "drawing");

const PART: Record<string, Record<string, When>> = {
  PageContentSection: {
    ...each("ownStyle", plainPage),
    // Until the page has a style of its own, these come from Style › Custom pages.
    ...each("showEyebrow align maxWidth textColor showRule ruleSpacing topSpacing", ownPage), eyebrow: both(ownPage, on("showEyebrow")),
    ...each("titleSize titleUppercase titleFont titleSizePx titleSizePxMobile titleWeight", both(ownPage, on("showTitle"))),
    ...each("bodySize textMeasure textWidthPx", both(ownPage, on("showBody"))), ...each("ruleColor ruleWidth", both(ownPage, has("showRule"))),
    titleOverride: on("showTitle"), bodyOverride: on("showBody"),
    showPostDate: both(plainPage, on("showTitle")), ...each("showPostAuthor showPostTags", both(plainPage, on("showTitle"), on("showPostDate"))),
    postByText: both(plainPage, on("showTitle"), on("showPostDate"), on("showPostAuthor")), showPostCover: both(plainPage, on("showBody")),
    ...each("imageUrl linkText linkUrl", pageWithPhoto), ...each("bodyRows rowHeads", both(pageWithPhoto, on("showBody"))),
    imageAlt: both(pageWithPhoto, has("imageUrl")), photoSide: both(pageWithPhoto, (s) => s.design === "story" || Boolean(s.imageUrl)),
    photoInside: is("design", "half"), wordsStart: is("design", "story"), titleBeside: both(is("design", "story"), (s) => !s.imageUrl),
  },
  PhotoOpeningSection: {
    ...each("captionLeft captionRight linkStyle", pairOrUnder),
    ...each("imageUrl imageAlt", photoOpening),
    eyebrow: not("layout", "drawing"), cardColor: is("layout", "card"),
    phoneImageUrl: not("layout", "words", "pair", "drawing"), phoneWordsAt: is("layout", "clear"),
    showScrollCue: is("layout", ""), ...each("scrollUrl scrollLabel", both(is("layout", ""), (s) => s.showScrollCue !== false)),
    secondImageUrl: is("layout", "pair"), secondImageAlt: both(is("layout", "pair"), has("secondImageUrl")),
    shadeOpacity: (s) => ["", "bottom", "clear"].includes(s.layout || "") || (s.layout === "pair" && s.pairWords === "on"),
    wordsWidth: is("layout", "clear"), ...each("wordsLeft wordsTop wordsAlign", both(is("layout", "clear"), (s) => Number(s.wordsWidth) > 0)),
    wordsAt: is("layout", "", "bottom", "card", "words"),
    ...each("drawingUrl drawingSize", is("layout", "drawing")), ...each("pairWords pairGap", is("layout", "pair")),
  },
  ImageWithTextSection: {
    accentColor: is("design", "", "edge"), bandWords: is("design", "band", "wide"),
    ...each("eyebrow imageUrl imageAlt", not("design", "cta")),
    ...each("subtitle note", is("design", "wide")), linkStyle: both(is("design", "wide"), has("ctaText")),
    ...each("panelColor panelTextColor showDrawing", is("design", "band")), phoneHidePhoto: is("design", "band", "panel"),
    ...each("fact1Title fact1Text fact2Title fact2Text fact3Title fact3Text", is("design", "edge")),
  },
  SplitOpeningSection: { plusLabel: has("plusUrl"), photo2Alt: has("photo2Url"), photo3Alt: has("photo3Url"), photo4Alt: has("photo4Url") },
  MulticolumnSection: {
    // Past the first two looks it places only the words above the cards.
    align: (s) => ["", "cards"].includes(s.cardStyle || "") || s.cardStyle !== "halves" && Boolean(s.title || (s.cardStyle === "lead" && s.subtitle)),
    subtitle: is("cardStyle", "", "cards", "lead", "halves"), columns: not("cardStyle", "halves"),
    imageUrl: is("cardStyle", "notes", "halves"), imageAlt: both(is("cardStyle", "notes", "halves"), has("imageUrl")), leadSide: is("cardStyle", "halves"),
    numbered: is("cardStyle", "cards", "ruled"),
    ...each("photoShape quietBody phoneSwipe phoneColumns", is("cardStyle", "plain")),
  },
  FAQSection: { ...each("searchPlaceholder noMatchText", has("showSearch")), imageAlt: has("imageUrl") },
  NewsletterSection: { align: is("layout", "") },
  SlideshowSection: { dotAria: not("wordsLook", "photo") },
  CollectionListSection: {
    columns: not("design", "names"), align: (s) => !s.design || (s.design !== "names" && Boolean(s.title || s.subtitle)),
    countLabel: is("design", "bar", "cards"), textColor: is("design", "names"),
    ...each("nameOn tileGap", is("design", "wide")), photoShape: is("design", "wide", "cards"),
  },
  ContactFormSection: {
    ...each("imageUrl photoSide pageTop photoInside fieldLook", is("layout", "photo")), imageAlt: both(is("layout", "photo"), has("imageUrl")),
    fieldColor: both(is("layout", "photo"), is("fieldLook", "boxes")),
    ...each("nameLabel emailLabel messageLabel note", is("layout", "card", "photo")),
    phonePlaceholder: has("showPhone"), phoneLabel: both(is("layout", "card", "photo"), has("showPhone")),
    subjectPlaceholder: both(has("showSubject"), (s) => !["card", "photo"].includes(s.layout) || !String(s.subjectChoices || "").trim()), ...each("subjectLabel subjectChoices otherChoice", both(is("layout", "card", "photo"), has("showSubject"))),
    ...each("visitTitle visitAddress visitHours", is("layout", "card")),
  },
  MapSection: { buttonText: is("design", "card") },
  GallerySection: { align: is("design", ""), ...each("showFilters allLabel", is("design", "portfolio")) },
  ProductShowcaseGridSection: {
    ...each("columnsDesktop columnsMobile", not("gridStyle", "names", "band", "rows", "line", "halves")), note: not("gridStyle", "names"),
    ...each("cardNumbers eyebrow grainOpacity imageAspectRatio overlayOpacity productLimitMobile showCategoryTag showFormatLine showSizes stagger", gridCards),
    showQuickAdd: (s, item) => s.gridStyle === "rows" || gridCards(s, item), showBar: is("gridStyle", "wall", "rows"), wordsAfter: is("gridStyle", "wall"),
    ...each("bandHeight bandSizes", is("gridStyle", "band")), ...each("bandWordAt bandWordColor", both(is("gridStyle", "band"), (s) => Boolean(s.title) || s.productSource === "turn")),
    lineScale: is("gridStyle", "line"), showLabels: is("gridStyle", "halves"),
    // Words that come first take the first place, so no product is large.
    firstLarge: both(is("gridStyle", "wall"), (s) => !(s.title || s.note) || Number(s.wordsAfter ?? 4) > 0), showPick: both(is("gridStyle", "wall"), on("showBar")), pickName: both(is("gridStyle", "wall"), on("showBar"), on("showPick")),
    // The big photo needs room for four cards; one that waits keeps its settings.
    leadImageUrl: roomForLead, leadImageAlt: both(roomForLead, has("leadImageUrl")), leadLinkUrl: both(roomForLead, has("leadImageUrl"), not("gridStyle", "halves")),
    // Two halves always has a picture: without one of the owner's it is the product under the pointer.
    leadSide: (s, item) => s.gridStyle === "halves" || (roomForLead(s, item) && Boolean(s.leadImageUrl)),
    ...each("overlayColor overlayBlend", both(gridCards, (s) => s.overlayOpacity === undefined || Number(s.overlayOpacity) > 0)),
    ...each("tagBg tagText", both(gridCards, on("showCategoryTag"))),
  },
  // Across the whole page the dots open a name and a price, and the products under it are links.
  ShoppablePhotoSection: { ...each("sceneWords sceneLabel", is("layout", "scene")), ...each("aspect addText addedText soldOutText viewText closeText", not("layout", "scene")) },
  LookbookSection: { columns: not("layout", "slider") },
  PraiseQuotesSection: { ...each("eyebrow align accentColor quoteSize", not("layout", "beside")), ...each("linkText linkUrl note", is("layout", "beside")) },
  MarqueeSection: { speed: (s) => !s.still, headingLetters: (s) => !s.still },
  StaffNotesTableSection: {
    fallbackLimit: (s) => !(s.items || s.blocks || []).length,
    colCategoryLabel: on("showCategory"), colFormatLabel: on("showFormat"),
  },
  TestimonialsSection: { accentColor: is("hoverEffect", "glow") },
  BookTimeSection: { ...each("eyebrow accentColor", is("design", "")), allLabel: on("showAll") },
  // Its own cards, or the shop's newest posts (`blogSource`).
  BlogPostsSection: { ...each("postLimit tag showTagFilter emptyText", showsPosts), ...each("allTagsText tagNavLabel", both(showsPosts, has("showTagFilter"))) },
  ServiceMenuSection: {
    align: not("design", "tabs"),
    imageUrl: is("design", "tabs"), imageAlt: both(is("design", "tabs"), has("imageUrl")), eyebrow: not("design", "columns"),
    accentColor: both(not("design", "tabs"), on("showBook")), buttonLabel: (s) => s.design === "tabs" || s.showBook !== false,
  },
  BookingTeamSection: each("eyebrow accentColor", is("design", "")),
  BookingHoursSection: { ...each("directionsLabel showMap", has("address")), goodToKnow: (s) => Boolean(s.note) || s.showCancelRule !== false },
  ClientReviewsSection: { replyLabel: on("showReply") },
  TableSection: { align: not("layout", "beside") },
  ImageCollageSection: {
    ...each("eyebrow body ctaText ctaUrl secondaryCtaText secondaryCtaUrl", is("layout", "opening")),
    ...each("photoHeight photoHeightPhone wordSize wordsAt photosInside", is("layout", "joined")),
    photosLayout: both(is("layout", "joined"), (s) => (s.items || s.blocks || []).length !== 1),
    pageTop: is("layout", "tiles"), joinAbove: both(is("layout", "tiles"), (s) => !s.pageTop), showCaptions: not("layout", "opening", "tiles", "joined"),
  },
};

/** The same for one card, photo or row inside the part. */
const BLOCK: Record<string, Record<string, When>> = {
  MulticolumnSection: {
    eyebrow: is("cardStyle", "split"), imageUrl: not("cardStyle", "ruled", "lead", "notes", "halves"), imageAlt: is("cardStyle", "plain", "cards", "split"),
  },
  SlideshowSection: { accentColor: not("wordsLook", "photo") },
  GallerySection: each("caption group meta", is("design", "portfolio")),
  PraiseQuotesSection: each("publication linkUrl", not("layout", "beside")),
  ImageCollageSection: {
    // A tile with a photo shows the photo in place of its colour and big words.
    alt: (_s, item) => Boolean(item.imageUrl), size: is("layout", "tiles"), tileColor: both(not("layout", "opening", "joined"), noPhoto),
    title: (s, item) => s.layout === "tiles" || s.layout === "joined" || (s.layout !== "opening" && noPhoto(s, item)),
    tileTextColor: (s, item) => Boolean(item.title || (item.caption && s.layout === "tiles")) && (s.layout === "joined" ? s.wordsAt !== "under" : s.layout !== "opening" && noPhoto(s, item)),
    caption: (s, item) => (s.layout === "joined" ? s.wordsAt === "under" : s.layout === "tiles" ? noPhoto(s, item) : s.layout !== "opening"),
    linkText: both(is("layout", "joined"), is("wordsAt", "under")), linkUrl: not("layout", "opening"),
  },
};

/** Whether the part's layout uses this setting now. `item`: the card, photo or row inside it that the setting belongs to. */
export function layoutUses(type: string, key: string, settings: Settings | undefined, item?: Settings | null): boolean {
  const when = (item ? BLOCK : PART)[type]?.[key];
  return !when || when(settings || {}, item || {});
}
