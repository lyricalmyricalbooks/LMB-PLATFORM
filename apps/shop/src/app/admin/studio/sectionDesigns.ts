// Section designs (plan "Editable starter websites", step 2, 23 November 2026). Like Squarespace's section picker,
// Add section lists ready-made designs grouped by what the section is for (an opening banner, products, words…), not by
// how it is built. A design is a section type plus some of that section's own settings, so adding one gives an ordinary
// section the owner edits like any other (`settingsWithoutControl` in themeCheck.ts, run on every design by
// sectionDesigns.test.ts). Every section type has its plain design (id = the type), so nothing that could be added
// before is missing; the extra designs follow it. Pure: the registry is passed in.

/** What Add a part groups by: what the part does for a shopper, the everyday ones first. */
export const SECTION_KINDS = [
  { id: "products", label: "Show what you sell", blurb: "Grids, carousels and single products from your shop." },
  { id: "words", label: "Tell your story", blurb: "Words, photos beside words, and columns." },
  { id: "questions", label: "Answer questions", blurb: "What people ask, with the answers folded away." },
  { id: "signups", label: "Stay in touch", blurb: "Email sign-up, contact form, your own forms and social links." },
  { id: "opening", label: "Open the page", blurb: "A big first look: a photo, a headline and a button." },
  { id: "pictures", label: "Show photos and video", blurb: "Photo grids, collages, video and a map." },
  { id: "trust", label: "Share kind words", blurb: "Quotes, reviews, logos and numbers." },
  { id: "offers", label: "Announce something", blurb: "Moving words, slim strips and countdowns." },
  { id: "bookings", label: "Take bookings", blurb: "Times, services, your team and opening hours." },
  { id: "apps", label: "Use an app", blurb: "Blocks from apps you added in Settings › Apps." },
  { id: "build", label: "Build your own", blurb: "Free layouts and your own code." },
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number]["id"];
/** The kinds in the order this shop needs them: a shop that sells its time takes bookings before it shows products. */
export const kindsFor = (services = false) => services ? [...SECTION_KINDS].sort((a, b) => Number(b.id === "bookings") - Number(a.id === "bookings")) : [...SECTION_KINDS];

const KIND_OF: Record<string, SectionKind> = {
  HeroSection: "opening", ImageBannerSection: "opening", VideoHeroSection: "opening", SlideshowSection: "opening",
  ProductGridHeaderSection: "products", ProductShowcaseGridSection: "products", ProductCoverCarouselSection: "products",
  FeaturedProductSection: "products", FeaturedCollectionSection: "products", BookSpotlightSection: "products",
  CollectionListSection: "products", StaffNotesTableSection: "products", PricingTableSection: "products", StickyAddToBagSection: "products",
  ShoppablePhotoSection: "products", LookbookSection: "products", BuildBoxSection: "products",
  PageContentSection: "words", TextContentSection: "words", RichTextSection: "words", ImageWithTextSection: "words", SplitOpeningSection: "opening", PhotoOpeningSection: "opening", BigIntroSection: "words", FeatureDuoSection: "words", StoryOrbitSection: "words",
  MulticolumnSection: "words", TableSection: "words", FeatureGridSection: "words", FAQSection: "questions", CollapsibleSection: "questions", BlogPostsSection: "words",
  GallerySection: "pictures", ImageCollageSection: "pictures", VideoSection: "pictures", MapSection: "pictures",
  TestimonialsSection: "trust", PraiseQuotesSection: "trust", TeamSection: "trust", StockistsSection: "trust", ClientReviewsSection: "trust", LogoListSection: "trust", StatsCounterSection: "trust",
  MarqueeSection: "offers", PromoStripSection: "offers", CountdownSection: "offers", LaunchSection: "offers", EphemeraRowSection: "offers",
  NewsletterSection: "signups", NewsletterPopupSection: "signups", ContactFormSection: "signups", FormSection: "signups", FollowUsSection: "signups",
  BookTimeSection: "bookings", ServiceMenuSection: "bookings", BookingTeamSection: "bookings", BookCallSection: "bookings", BookingHoursSection: "bookings",
  CompositionSection: "build", RowSection: "build", CustomHTMLSection: "build",
  AppBlockSection: "apps",
};

/** The kind a section type belongs to. A type missing here shows under Build your own (the test lists every type). */
export const kindOf = (type: string): SectionKind => KIND_OF[type] || "build";

/** What each kind shows first: the parts most shops want, in the order they are most often wanted. The rest follow. */
const FIRST = ["ProductShowcaseGridSection", "FeaturedProductSection", "ProductShowcaseGridSection~plain", "CollectionListSection~on", "ProductShowcaseGridSection~two", "ProductShowcaseGridSection~four", "CollectionListSection", "FeaturedCollectionSection", "ShoppablePhotoSection", "LookbookSection",
  "ProductShowcaseGridSection~newest", "ProductShowcaseGridSection~sale", "FeaturedCollectionSection~three", "BookSpotlightSection", "ProductShowcaseGridSection~quick",
  "ImageWithTextSection", "ImageWithTextSection~right", "TextContentSection", "FeatureGridSection", "ImageWithTextSection~colour", "BigIntroSection", "MulticolumnSection", "ImageWithTextSection~dark",
  "ImageBannerSection", "SplitOpeningSection", "SplitOpeningSection~top", "PhotoOpeningSection", "HeroSection~left", "SlideshowSection",
  "GallerySection", "ImageCollageSection", "ImageCollageSection~stagger", "GallerySection~two", "VideoSection",
  "TestimonialsSection~columns", "TestimonialsSection~huge", "TestimonialsSection", "PraiseQuotesSection~big", "PraiseQuotesSection~grid", "TeamSection"];
const LAST = ["ProductGridHeaderSection", "EphemeraRowSection", "PageContentSection", "StickyAddToBagSection"];
const rank = (id: string) => { const at = FIRST.indexOf(id); return at >= 0 ? at : LAST.includes(id) ? 1000 : 500; };
/** The designs as Add a part lists them. */
export const inWantedOrder = (designs: SectionDesign[]): SectionDesign[] => designs.map((d, i) => ({ d, i })).sort((a, b) => rank(a.d.id) - rank(b.d.id) || a.i - b.i).map(x => x.d);

export type SectionDesign = { id: string; type: string; kind: SectionKind; label: string; description: string; settings: Record<string, any> };
type Extra = Omit<SectionDesign, "kind" | "id"> & { key: string };

/** Ready-made designs beyond each section's plain one. Settings are only the section's own fields. */
const EXTRA: Extra[] = [
  { type: "HeroSection", key: "centred", label: "Centred headline", description: "Headline and button in the middle of a full photo.", settings: { align: "center" } },
  { type: "HeroSection", key: "left", label: "Headline on the left", description: "Words on the left, the photo filling the rest.", settings: { align: "left" } },
  { type: "HeroSection", key: "short", label: "Short banner", description: "A shorter opening, so products show sooner.", settings: { align: "left", height: "small" } },
  // Where the photo sits (page fills the screen, 23 December 2026): the first choice for the openings most starters use.
  { type: "SplitOpeningSection", key: "top", label: "Photo on top", description: "One wide photo, with the headline and words under it.", settings: { layout: "image-top" } },
  { type: "SplitOpeningSection", key: "right", label: "Photo on the right", description: "Big words beside a photo that runs to the edge.", settings: { layout: "image-right" } },
  { type: "SplitOpeningSection", key: "left", label: "Photo on the left", description: "A photo that runs to the edge, big words beside it.", settings: { layout: "image-left" } },
  { type: "ImageBannerSection", key: "full", label: "Full-screen photo", description: "The photo fills the screen, words in the lower corner.", settings: { height: "full", contentPosition: "bottom-left", textAlign: "left" } },
  { type: "ImageBannerSection", key: "strip", label: "Photo strip", description: "A slim photo band with a line of words.", settings: { height: "small", contentPosition: "center-center", textAlign: "center" } },
  { type: "ProductShowcaseGridSection", key: "four", label: "Four across", description: "A tight grid, four on computers and two on phones.", settings: { columnsDesktop: 4, columnsMobile: 2, imageAspectRatio: "3:4" } },
  { type: "ProductShowcaseGridSection", key: "two", label: "Two large", description: "Big photos, two at a time.", settings: { columnsDesktop: 2, columnsMobile: 1, imageAspectRatio: "4:5", productLimit: 4 } },
  { type: "ProductShowcaseGridSection", key: "plain", label: "Edge to edge", description: "Photos close together across the whole screen, small plain names under them.", settings: { gridStyle: "plain", columnsDesktop: 4, columnsMobile: 2, productLimit: 8 } },
  { type: "ProductShowcaseGridSection", key: "ruled", label: "Thin lines", description: "Products in a table of thin lines.", settings: { gridStyle: "ruled", columnsDesktop: 4, columnsMobile: 2, productLimit: 8 } },
  { type: "ProductShowcaseGridSection", key: "wall", label: "One big wall", description: "Photos from edge to edge in joined cells, the first one large, your words among them.", settings: { gridStyle: "wall", columnsDesktop: 4, columnsMobile: 2, productLimit: 12, wordsAfter: 4 } },
  { type: "ProductShowcaseGridSection", key: "names", label: "Names beside a photo", description: "A list of large product names and prices, with one tall photo.", settings: { gridStyle: "names" } },
  { type: "ProductShowcaseGridSection", key: "band", label: "One band of colour", description: "Up to four products standing on one colour from edge to edge, with one very large word behind them.", settings: { gridStyle: "band", productLimit: 3 } },
  { type: "ProductShowcaseGridSection", key: "rows", label: "One big list", description: "One line for each product: its name very large, its photo breaking out of the line.", settings: { gridStyle: "rows", productLimit: 9 } },
  { type: "ProductShowcaseGridSection", key: "line", label: "All on one line", description: "Products side by side on one floor, drawn to scale when they say their size.", settings: { gridStyle: "line", productLimit: 6 } },
  { type: "ProductShowcaseGridSection", key: "halves", label: "Half photo, half list", description: "A photo fills one half of the screen, a plain list of products the other.", settings: { gridStyle: "halves", productLimit: 5 } },
  { type: "ProductShowcaseGridSection", key: "newest", label: "New arrivals", description: "Your newest products, eight of them.", settings: { productSource: "newest", productLimit: 8 } },
  { type: "ProductShowcaseGridSection", key: "sale", label: "On sale", description: "Only products with a sale price.", settings: { productSource: "onSale" } },
  { type: "ImageWithTextSection", key: "left", label: "Picture on the left", description: "A picture with your words beside it.", settings: { layout: "image-left" } },
  { type: "ImageWithTextSection", key: "right", label: "Picture on the right", description: "Your words first, the picture after.", settings: { layout: "text-left" } },
  { type: "ImageWithTextSection", key: "over", label: "Words over the photo", description: "A wide photo with your words on a card laid over its side.", settings: { design: "over" } },
  { type: "FeatureGridSection", key: "four", label: "Four points", description: "Four short points in a row.", settings: { columns: 4, align: "center" } },
  { type: "MulticolumnSection", key: "two", label: "Two columns", description: "Two side-by-side blocks of words.", settings: { columns: 2, align: "left" } },
  { type: "ShoppablePhotoSection", key: "words-left", label: "Words beside the photo", description: "Your words on the left, the shoppable photo on the right.", settings: { layout: "words-left", aspect: "portrait" } },
  { type: "ShoppablePhotoSection", key: "products", label: "Photo and its products", description: "A photo over half the screen, with everything in it beside it.", settings: { layout: "products", aspect: "portrait" } },
  { type: "ShoppablePhotoSection", key: "scene", label: "Shop the whole picture", description: "One picture across the page with a dot on everything in it, named and priced under it.", settings: { layout: "scene" } },
  { type: "ShoppablePhotoSection", key: "wide", label: "Wide photo", description: "One wide photo across the page, words above it.", settings: { layout: "words-above", aspect: "wide" } },
  { type: "LookbookSection", key: "slider", label: "Lookbook slider", description: "Looks side by side that shoppers swipe through.", settings: { layout: "slider" } },
  { type: "GallerySection", key: "four", label: "Four-photo rows", description: "Smaller photos, four to a row.", settings: { columns: 4 } },
  { type: "TestimonialsSection", key: "left", label: "Quotes on the left", description: "Reviews lined up on the left.", settings: { align: "left" } },
  { type: "TestimonialsSection", key: "columns", label: "Quotes side by side", description: "Up to three across under a thin line, no boxes.", settings: { layout: "columns", align: "left" } },
  { type: "TestimonialsSection", key: "huge", label: "One very large quote", description: "What someone said, as large as your headline.", settings: { layout: "huge", align: "left" } },
  { type: "PraiseQuotesSection", key: "grid", label: "Quote cards", description: "Press quotes as a grid of cards.", settings: { layout: "grid", align: "left" } },
  { type: "NewsletterSection", key: "left", label: "Sign-up on the left", description: "The sign-up box lined up with your text.", settings: { align: "left" } },
  { type: "NewsletterSection", key: "large", label: "Large words and one line", description: "Large words on the left, one line to write an email address on.", settings: { layout: "large", align: "left" } },
  { type: "NewsletterSection", key: "split", label: "One slim strip", description: "Your words on the left, the sign-up box on the right.", settings: { layout: "split", align: "left" } },
  // Second round (step 2, part 2): every kind gets real choices, including the parts the Juniper starters are made of
  // (big capitals, colour blocks, dark bands, a moving ticker, a staggered collage, quick add). Colours come from the
  // theme's own colour schemes (dark = Noir, bright = Flare), never a fixed colour, so they follow any look.
  { type: "HeroSection", key: "capitals", label: "Big capitals", description: "Huge capital letters over a full photo.", settings: { align: "left", textTransform: "uppercase", headingSize: 120, headingWeight: "800" } },
  { type: "VideoHeroSection", key: "full", label: "Full-screen video", description: "A moving picture that fills the screen.", settings: { minHeight: "100vh", textAlign: "left" } },
  { type: "SlideshowSection", key: "photo", label: "Photos that take turns", description: "Photos that take turns, with light words on each.", settings: { wordsLook: "photo" } },
  { type: "VideoHeroSection", key: "photo", label: "Video behind your words", description: "A moving picture behind your headline. Your photo shows until there is a video.", settings: { wordsLook: "photo" } },
  { type: "SlideshowSection", key: "dark", label: "Dark slideshow", description: "Slides on a dark band, changing by themselves.", settings: { colorSchemeId: "scheme-inverse", autoplay: true } },
  { type: "ProductShowcaseGridSection", key: "quick", label: "Quick add", description: "Shoppers add to the bag straight from the grid.", settings: { columnsDesktop: 4, columnsMobile: 2, showQuickAdd: true, showCategoryTag: true } },
  { type: "ProductCoverCarouselSection", key: "tall", label: "Full-screen carousel", description: "One product at a time, filling the screen.", settings: { height: "full" } },
  { type: "FeaturedCollectionSection", key: "three", label: "Three across", description: "Six products from one category, three to a row.", settings: { columnsDesktop: 3, productLimit: 6, align: "left" } },
  { type: "BookSpotlightSection", key: "right", label: "Picture on the right", description: "The product's words first, its photo beside them.", settings: { imagePosition: "right" } },
  { type: "ImageWithTextSection", key: "wide", label: "Wide photo, slim words", description: "A photo across two thirds of the page with a slim column of words beside it.", settings: { design: "wide", layout: "image-left" } },
  { type: "ImageWithTextSection", key: "dark", label: "Dark story band", description: "Your story on a dark band, words beside a picture.", settings: { layout: "text-left", colorSchemeId: "scheme-inverse" } },
  { type: "ImageWithTextSection", key: "colour", label: "Colour block", description: "A picture beside a block of your bright colour.", settings: { layout: "image-left", colorSchemeId: "scheme-accent" } },
  { type: "TextContentSection", key: "narrow", label: "Short note", description: "A few centred lines in a narrow column.", settings: { align: "center", maxWidth: "narrow" } },
  { type: "RichTextSection", key: "statement", label: "Big statement", description: "One large sentence that sets the tone.", settings: { align: "left", headingSize: 64 } },
  { type: "MulticolumnSection", key: "four", label: "Four columns", description: "Four short blocks side by side.", settings: { columns: 4, align: "center" } },
  { type: "MulticolumnSection", key: "notes", label: "Short notes", description: "A few short notes side by side, words only.", settings: { cardStyle: "notes", align: "left" } },
  { type: "MulticolumnSection", key: "halves", label: "Half photo, half lines", description: "A photo fills one half of the screen, each card is a line in the other: hours, steps or people.", settings: { cardStyle: "halves" } },
  { type: "FAQSection", key: "plain", label: "Simple questions", description: "Questions and answers without a search box.", settings: { showSearch: false } },
  { type: "BlogPostsSection", key: "two", label: "Two big stories", description: "Your news as two wide cards.", settings: { columns: 2 } },
  { type: "ImageCollageSection", key: "stagger", label: "Staggered photos", description: "Photos set at different heights.", settings: { layout: "stagger" } },
  // From the starters made with real photographs (23 December 2026).
  { type: "PhotoOpeningSection", key: "pair", label: "Two photos", description: "Two photos side by side, with your headline and buttons under them.", settings: { layout: "pair" } },
  { type: "PhotoOpeningSection", key: "bottom", label: "Words on the photo", description: "One wide photo with large words on it. You choose where they sit.", settings: { layout: "bottom" } },
  { type: "PhotoOpeningSection", key: "card", label: "Words on a card", description: "One wide photo with your headline and buttons on a solid block in the corner.", settings: { layout: "card", linkStyle: "buttons" } },
  { type: "PhotoOpeningSection", key: "clear", label: "Words on a plain photo", description: "A photo that is plain on the right, with your headline straight on it.", settings: { layout: "clear", linkStyle: "buttons", shadeOpacity: 0.9 } },
  { type: "PhotoOpeningSection", key: "under", label: "Words under one photo", description: "One wide photo inside your margins, your headline and a link under it.", settings: { layout: "under" } },
  { type: "PhotoOpeningSection", key: "words", label: "Big words, no photo", description: "Your headline as large as the screen allows, on your page colour.", settings: { layout: "words", linkStyle: "buttons" } },
  { type: "PhotoOpeningSection", key: "drawing", label: "Only your drawing", description: "Your drawing or logo in the middle of a quiet page, your words small underneath.", settings: { layout: "drawing" } },
  { type: "CollectionListSection", key: "names", label: "Very large names", description: "Your categories as big words, with a photo that changes as shoppers point at them.", settings: { design: "names", align: "left" } },
  { type: "CollectionListSection", key: "wide", label: "Wide photo links", description: "Large photos with the name under each, for one or two categories.", settings: { design: "wide", columns: 2, photoShape: "4:5", align: "left" } },
  { type: "CollectionListSection", key: "on", label: "Names on tall photos", description: "Tall photos nearly edge to edge, with each category's name on its photo.", settings: { design: "wide", nameOn: "photo", columns: 3, photoShape: "3:4", align: "left" } },
  { type: "FAQSection", key: "ruled", label: "Questions beside a heading", description: "The heading on the left, questions between thin lines on the right.", settings: { layout: "ruled", showSearch: false } },
  { type: "ImageCollageSection", key: "tiles", label: "Photo and colour tiles", description: "A wall of photos and solid colour tiles, each with a link.", settings: { layout: "tiles", gap: 0 } },
  { type: "ImageCollageSection", key: "strip", label: "Photos edge to edge", description: "A row of photos with no gaps between them.", settings: { layout: "strip", gap: 0 } },
  { type: "ImageCollageSection", key: "joined", label: "Large photos that touch", description: "One to three large photos side by side with no gap, a big word on each if you like.", settings: { layout: "joined", gap: 0 } },
  { type: "GallerySection", key: "two", label: "Two large photos", description: "Big photos, two to a row.", settings: { columns: 2 } },
  { type: "ImageCollageSection", key: "lead", label: "One wide photo, more under it", description: "A wide photo, then a narrow and a wide one, with a line of words under each.", settings: { layout: "joined", photosLayout: "lead", photosInside: true, wordsAt: "under", gap: 16 } },
  { type: "PraiseQuotesSection", key: "beside", label: "Quote with a note beside it", description: "A quote in large letters, and a short note with a link on the right.", settings: { layout: "beside" } },
  { type: "PraiseQuotesSection", key: "big", label: "One big quote", description: "A single quote in large letters.", settings: { quoteSize: "lg", align: "center" } },
  { type: "TestimonialsSection", key: "dark", label: "Quotes on dark", description: "Reviews on a dark band.", settings: { colorSchemeId: "scheme-inverse" } },
  { type: "StatsCounterSection", key: "colour", label: "Numbers on colour", description: "Your numbers on a band of your bright colour.", settings: { colorSchemeId: "scheme-accent" } },
  { type: "MarqueeSection", key: "ticker", label: "Dark ticker", description: "A slim dark strip of small moving words.", settings: { colorSchemeId: "scheme-inverse", fontSize: 14, speed: 30, uppercase: true } },
  { type: "MarqueeSection", key: "still", label: "Still line of short notes", description: "Three short notes spread across one quiet row.", settings: { still: true, separator: "\u2726", fontSize: 10, bold: false, uppercase: true, letterSpacing: 0.12 } },
  { type: "MarqueeSection", key: "big", label: "Big moving words", description: "Large words gliding across the page.", settings: { fontSize: 72, speed: 40 } },
  { type: "PromoStripSection", key: "slim", label: "Slim strip", description: "A very small line, centred.", settings: { size: "xs", align: "center" } },
  { type: "LaunchSection", key: "right", label: "Photo on the right", description: "The next launch, its words first and the photo beside them.", settings: { layout: "image-right" } },
  { type: "CountdownSection", key: "colour", label: "Countdown on colour", description: "The timer on a band of your bright colour.", settings: { colorSchemeId: "scheme-accent", align: "center" } },
  { type: "NewsletterSection", key: "bright", label: "Bright sign-up band", description: "The sign-up box on a band of your bright colour.", settings: { align: "center", colorSchemeId: "scheme-accent" } },
  { type: "NewsletterSection", key: "dark", label: "Dark sign-up band", description: "The sign-up box on a dark band.", settings: { align: "center", colorSchemeId: "scheme-inverse" } },
  { type: "FollowUsSection", key: "names", label: "Icons with names", description: "Bigger icons with each account's name.", settings: { showNames: true, iconSize: 32 } },
  { type: "ContactFormSection", key: "full", label: "Full contact form", description: "Asks for a phone number and a subject too.", settings: { showPhone: true, showSubject: true } },
  { type: "ContactFormSection", key: "photo", label: "Form beside a photo", description: "Your form on one half of the page, a photo filling the other.", settings: { layout: "photo" } },
  { type: "TableSection", key: "beside", label: "Table beside a heading", description: "The heading on the left, the table on the right.", settings: { layout: "beside" } },
  { type: "TableSection", key: "rows", label: "Tinted rows", description: "Every other row on a soft tint.", settings: { look: "rows" } },
  { type: "TableSection", key: "box", label: "Boxed table", description: "A thin line around every cell.", settings: { look: "box" } },
  { type: "PageContentSection", key: "half", label: "Page words beside a photo", description: "This page's words on one half, a photo filling the other.", settings: { design: "half" } },
  { type: "PageContentSection", key: "story", label: "Page words as a story", description: "This page's words in large letters, with a photo beside them.", settings: { design: "story" } },
  { type: "FormSection", key: "order", label: "Custom order request", description: "What they'd like, how many, by when, and a budget.", settings: { title: "Ask for a custom order", subtitle: "Tell us what you have in mind and we'll reply with a price.", formName: "Custom order", items: [
    { id: "q-what", label: "What would you like?", kind: "long", required: "yes", options: "", hint: "Size, colours, words: anything that helps." },
    { id: "q-many", label: "How many?", kind: "number", required: "yes", options: "", hint: "" },
    { id: "q-when", label: "When do you need it by?", kind: "date", required: "no", options: "", hint: "" },
    { id: "q-budget", label: "Budget", kind: "choice", required: "no", options: "Under $100\n$100 to $300\nOver $300", hint: "" },
  ] } },
  { type: "FormSection", key: "signup", label: "Workshop or event sign-up", description: "Which date, how they heard of you, and a yes to the rules.", settings: { title: "Save your place", subtitle: "We'll confirm your place by email.", formName: "Workshop sign-up", items: [
    { id: "q-date", label: "Which date suits you?", kind: "choice", required: "yes", options: "Saturday morning\nSaturday afternoon\nSunday morning", hint: "" },
    { id: "q-heard", label: "How did you hear about us?", kind: "choices", required: "no", options: "A friend\nSocial media\nIn the shop", hint: "" },
    { id: "q-ok", label: "I've read the workshop details", kind: "tick", required: "yes", options: "", hint: "" },
  ] } },
  { type: "ServiceMenuSection", key: "left", label: "Price list on the left", description: "Your services lined up with your text.", settings: { align: "left" } },
  { type: "ServiceMenuSection", key: "columns", label: "Price list in columns", description: "Your services side by side by group, like a printed list.", settings: { design: "columns", align: "left" } },
  { type: "BookTimeSection", key: "photos", label: "Classes as large photos", description: "A big photo for each class, its price and length under it.", settings: { design: "photos", align: "left" } },
  { type: "BookingTeamSection", key: "portraits", label: "Team portraits", description: "A large photo of each person people can book.", settings: { design: "portraits", align: "left" } },
  { type: "BookingHoursSection", key: "map", label: "Hours with a map", description: "Opening hours beside a map to find you.", settings: { showMap: true } },
  { type: "ClientReviewsSection", key: "three", label: "Three reviews", description: "Your three newest client reviews.", settings: { maxReviews: 3 } },
  { type: "RowSection", key: "wide", label: "Wide and narrow", description: "Two columns, the first twice as wide.", settings: { layout: "67-33" } },
  { type: "RowSection", key: "thirds", label: "Three columns", description: "Three equal columns for your own blocks.", settings: { layout: "thirds" } },
];

/** One plain design per section type (in registry order), each followed by its extra designs. */
export function sectionDesigns(registry: { type: string; label: string; description: string }[]): SectionDesign[] {
  const out: SectionDesign[] = [];
  for (const meta of registry) {
    const kind = kindOf(meta.type);
    out.push({ id: meta.type, type: meta.type, kind, label: meta.label, description: meta.description, settings: {} });
    for (const extra of EXTRA.filter(e => e.type === meta.type)) {
      out.push({ id: `${meta.type}~${extra.key}`, type: meta.type, kind, label: extra.label, description: extra.description, settings: extra.settings });
    }
  }
  return out;
}

/**
 * Add section's own list: the app block's plain design gives way to one card per app block the shop has (Settings ›
 * Apps, plan phase 4.5), and goes when it has none, so the Apps kind lists only what can be placed.
 */
export function withAppDesigns(designs: SectionDesign[], apps: { appId: string; appName: string; name: string }[]): SectionDesign[] {
  const out = designs.filter(d => d.type !== "AppBlockSection");
  for (const app of apps) {
    out.push({ id: `AppBlockSection~${app.appId}`, type: "AppBlockSection", kind: "apps", label: app.name, description: `From ${app.appName}. Shows the app's own block on your page.`, settings: { appId: app.appId } });
  }
  return out;
}

/** The type and settings a design adds. An id that is a plain type (older links, tests) is that type's plain design. */
export function designParts(id: string): { type: string; settings: Record<string, any> } {
  const [type, key] = id.split("~");
  if (type === "AppBlockSection" && key && /^app_[a-f0-9]{12,32}$/.test(key)) return { type, settings: { appId: key } };
  const extra = key ? EXTRA.find(e => e.type === type && e.key === key) : undefined;
  return { type, settings: extra?.settings || {} };
}

/** Designs matching a search, grouped by kind in SECTION_KINDS order, optionally one kind only. */
export function designGroups(designs: SectionDesign[], query: string, only?: SectionKind | null, extraText: (d: SectionDesign) => string = () => "", services = false) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = designs.filter(d => (!only || d.kind === only) && words.every(w => `${d.label} ${d.description} ${kindLabel(d.kind)} ${extraText(d)}`.toLowerCase().includes(w)));
  return kindsFor(services).map(k => ({ kind: k.id, label: k.label, blurb: k.blurb, items: hits.filter(d => d.kind === k.id) })).filter(g => g.items.length);
}

export const kindLabel = (kind: SectionKind) => SECTION_KINDS.find(k => k.id === kind)?.label || "";

// ── Try another design (starters rethink, step 6) ──
// Like Squarespace's layout switcher: a section flips to another design of its kind and keeps the owner's words,
// photos, links and chosen products. Different section types name the same thing differently (one says title, another
// headline), so each piece of content has a role and the names that hold it.
const ROLES: Record<string, string[]> = {
  eyebrow: ["eyebrow", "kicker"],
  title: ["title", "headline", "sectionTitle"],
  body: ["body", "subtitle", "subheadline", "description", "content", "tagline"],
  buttonText: ["ctaText", "buttonLabel", "buttonText", "linkText"],
  buttonLink: ["ctaUrl", "ctaLink", "buttonUrl", "linkUrl"],
  image: ["imageUrl", "image", "posterUrl"],
  imageAlt: ["imageAlt"],
  video: ["videoUrl"],
};
/** Content kept under its own name when the new design has a setting of the same name. */
const SAME_NAME = ["mobileImageUrl", "secondaryCtaText", "secondaryCtaUrl", "accentWord", "address", "quote", "quoteSource",
  "productSource", "manualSlugs", "productCategory", "productSort", "productSlug", "collectionSlug"];

type Meta = { type: string; label: string; description: string; defaults?: Record<string, any>; blockType?: string; bestIn?: { group?: string } };
type AnySection = { id: string; type: string; settings: Record<string, any>; [k: string]: any };

const filled = (v: unknown) => v !== undefined && v !== null && !(typeof v === "string" && !v.trim()) && !(Array.isArray(v) && !v.length);

/**
 * The layouts each kind of part switches between: a few that really look different, the most useful first. Everything
 * else (which products show, colours, a form's questions) is not a layout and has its own place. A type in no list
 * switches between its own designs. A part already in an older layout keeps it, and it shows first.
 */
const LAYOUTS: string[][] = [
  ["PhotoOpeningSection~bottom", "SplitOpeningSection~right", "SplitOpeningSection~top", "PhotoOpeningSection~card", "PhotoOpeningSection~clear", "PhotoOpeningSection~pair", "PhotoOpeningSection~words", "PhotoOpeningSection~drawing",
    "SplitOpeningSection~left", "SlideshowSection~photo", "VideoHeroSection~photo"],
  ["ProductShowcaseGridSection", "ProductShowcaseGridSection~plain", "ProductShowcaseGridSection~ruled", "ProductShowcaseGridSection~wall", "ProductShowcaseGridSection~names", "ProductShowcaseGridSection~band", "ProductShowcaseGridSection~rows", "ProductShowcaseGridSection~line", "ProductShowcaseGridSection~halves"],
  ["FeaturedProductSection", "BookSpotlightSection", "BookSpotlightSection~right"],
  ["ImageWithTextSection~left", "ImageWithTextSection~right", "ImageWithTextSection~over", "TextContentSection", "TextContentSection~narrow", "BigIntroSection"],
  ["MulticolumnSection", "MulticolumnSection~two", "MulticolumnSection~four", "MulticolumnSection~notes", "MulticolumnSection~halves", "FeatureGridSection"],
  ["GallerySection", "GallerySection~two", "GallerySection~four", "ImageCollageSection", "ImageCollageSection~stagger", "ImageCollageSection~strip", "ImageCollageSection~joined", "ImageCollageSection~lead"],
  ["TestimonialsSection~columns", "TestimonialsSection~huge", "TestimonialsSection", "TestimonialsSection~left", "PraiseQuotesSection~grid", "PraiseQuotesSection~big"],
  ["FAQSection", "FAQSection~ruled", "CollapsibleSection"],
  ["LaunchSection", "LaunchSection~right"],
  ["MarqueeSection", "MarqueeSection~big", "MarqueeSection~still"],
];
/** Ready-made parts that differ in what they hold or their colour, not in their layout: Add a part lists them, the switcher doesn't. */
const NOT_A_LAYOUT = new Set(["ProductShowcaseGridSection~two", "ProductShowcaseGridSection~four", "ProductShowcaseGridSection~newest", "ProductShowcaseGridSection~sale", "ProductShowcaseGridSection~quick", "FormSection~order", "FormSection~signup",
  "ImageWithTextSection~dark", "ImageWithTextSection~colour", "TestimonialsSection~dark", "StatsCounterSection~colour", "MarqueeSection~ticker", "CountdownSection~colour",
  "NewsletterSection~bright", "NewsletterSection~dark", "SlideshowSection~dark", "FAQSection~plain", "ClientReviewsSection~three"]);
/** The settings that decide which grid a grid is. How many side by side and the photo shape have their own places on the panel. */
const DECIDED_BY: Record<string, string[]> = { ProductShowcaseGridSection: ["gridStyle"], ImageCollageSection: ["layout", "photosLayout"] };

/** The design a section is now: the extra design whose settings it still has, else its type's plain design. */
export function currentDesignId(section: AnySection): string {
  const only = DECIDED_BY[section.type];
  const match = EXTRA.filter(e => e.type === section.type && !NOT_A_LAYOUT.has(`${e.type}~${e.key}`)
    && Object.entries(e.settings).every(([k, v]) => (only && !only.includes(k)) || k === "linkStyle" || JSON.stringify(section.settings?.[k]) === JSON.stringify(v)));
  return match.length ? `${section.type}~${match[match.length - 1].key}` : section.type;
}

/** The layouts a section can switch to, the one it has among them. */
export function designsToTry(section: AnySection, registry: Meta[]): SectionDesign[] {
  if (!registry.some(m => m.type === section.type) || kindOf(section.type) === "build") return [];
  const all = sectionDesigns(registry), own = currentDesignId(section);
  const family = LAYOUTS.find(ids => ids.some(id => id.split("~")[0] === section.type)) || (section.type === "HeroSection" || section.type === "ImageBannerSection" ? LAYOUTS[0] : undefined);
  // A plain design that is the same as one of its named layouts is left out, so no picture shows twice.
  const twin = (d: SectionDesign) => !d.id.includes("~") && EXTRA.some(e => e.type === d.type && !NOT_A_LAYOUT.has(`${e.type}~${e.key}`)
    && Object.entries(e.settings).every(([k, v]) => JSON.stringify(registry.find(m => m.type === d.type)?.defaults?.[k]) === JSON.stringify(v)));
  const list = family ? family.map(id => all.find(d => d.id === id)).filter((d): d is SectionDesign => !!d)
    : all.filter(d => d.type === section.type && !NOT_A_LAYOUT.has(d.id) && (d.id === own || !twin(d)));
  const now = all.find(d => d.id === own);
  return now && !list.includes(now) ? [now, ...list] : list;
}

/** What a card's field does, so cards keep their words, photo and link when a design changes the kind of card. */
const CARD_ROLES: string[][] = [
  ["title", "heading", "question", "planName", "label"],
  ["body", "description", "answer", "excerpt", "content", "subtitle", "caption", "quote"],
  ["imageUrl", "logoUrl"],
  ["imageAlt", "alt"],
  ["linkText", "text", "ctaText", "buttonText"],
  ["linkUrl", "url", "ctaUrl", "ctaLink", "buttonUrl"],
  ["author", "source"],
  ["role", "publication"],
];
/** Formatted words (made bold, lists) for a setting that holds plain ones, and plain words for one that holds formatted ones. */
const hasTags = (v: string): boolean => /<\/?[a-z][^>]*>/i.test(v);
const plainWords = (v: string) => v.replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\n{2,}/g, "\n").trim();
const wordsFor = (v: any, formatted: boolean) => typeof v !== "string" ? v : !formatted ? (hasTags(v) ? plainWords(v) : v)
  : hasTags(v) || !/[<\n]/.test(v) ? v : v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
const sameWords = (a: any, b: any) => typeof a === "string" && typeof b === "string" && plainWords(a) === plainWords(b);

/** Cards moved into another kind of card, field by role; null when the new kind can't hold their words. */
function carryCards(oldCards: any[], fromKeys: string[], toKeys: string[], toDefaults: any[], back: any[] = []): any[] | null {
  // A name both kinds have stays under it; the rest pair up by what they do.
  const shared = [...new Set(CARD_ROLES.flat())].filter(n => fromKeys.includes(n) && toKeys.includes(n));
  const byRole = CARD_ROLES.filter(names => !names.some(n => shared.includes(n))).map(names => [names.find(n => fromKeys.includes(n)), names.find(n => toKeys.includes(n))] as const);
  const pairs = [...shared.map(n => [n, n] as const), ...byRole]
    .filter((pair): pair is readonly [string, string] => !!pair[0] && !!pair[1]);
  if (!pairs.some(([, to]) => CARD_ROLES.slice(0, 3).flat().includes(to))) return null;
  const roleKeys = new Set(CARD_ROLES.flat());
  const cards = oldCards.map((card, i) => {
    const base = toDefaults.length ? toDefaults[i % toDefaults.length] || {} : {};
    // Keep the new kind's own extras (an icon, a number, a switch), never its sample words.
    const next: Record<string, any> = Object.fromEntries(Object.entries(base)
      .filter(([k, v]) => !roleKeys.has(k) && k !== "id" && (k === "icon" || typeof v !== "string")));
    if (card?.id) next.id = card.id;
    // The same card as it was in this layout before: everything it had there comes back, with today's words.
    const before = back.find(b => b?.id && b.id === card?.id);
    if (before) Object.assign(next, copyOf(before));
    for (const [from, to] of pairs) {
      const value = wordsFor(card?.[from], to === "content" || to === "html");
      if (filled(value)) { if (!sameWords(before?.[to], value)) next[to] = value; } else if (before) next[to] = "";
    }
    return next;
  });
  // A card this layout showed and the last one couldn't (a colour tile among photos) was never the owner's to remove there.
  const photos = pairs.some(([from]) => from === "imageUrl" || from === "logoUrl");
  if (photos) back.forEach((b, i) => { if (b?.id && !filled(b.imageUrl) && !cards.some(c => c.id === b.id)) cards.splice(i, 0, copyOf(b)); });
  return cards.some(c => pairs.some(([, to]) => filled(c[to]))) ? cards : null;
}

/** Content that isn't on the page now because this layout has no room for it, and the settings each earlier layout had. */
export type KeptContent = { values: Record<string, any>; from: Record<string, Record<string, any>> };
type FieldInfo = { key: string; kind?: string };

/** Section-wide settings that belong to the old layout's shape or its photo, so another layout starts with its own. */
const LAYOUT_ONLY = /^(headingSize|headingColor|bodyColor|headingGradient|letterSpacing|lineHeight|headingLineHeight|padding|mobilePadding|minHeight|maxWidth|height|bgImage|sectionTilt|overlap|dividerTop|dividerBottom)/;
/** Kinds whose samples are only words and pictures. A sign-up's button or a product row's heading does a job, so it stays. */
const WORDS_ONLY = new Set<SectionKind>(["opening", "words", "pictures", "trust", "offers"]);
/** What a layout never decides: which products show and what a form asks. */
const NOT_LAYOUT = new Set(["productSource", "productCategory", "manualSlugs", "productSort", "items", "title", "subtitle", "formName",
  "colorSchemeId", "linkStyle", "showQuickAdd", "showCategoryTag"]);
/** The owner's own choices a grid keeps when only its columns change. */
const OWN_IF_SET = ["productLimit", "imageAspectRatio"];
/** A card look or form layout the owner chose that is no layout of its own here ("Ruled", "On the left") stays when the layout changes. */
const LOOK_KEPT = ["gridStyle", "cardStyle", "layout"];
const isOwnLook = (type: string, key: string, value: unknown) => filled(value) && EXTRA.some(e => e.type === type && key in e.settings) && LOOK_KEPT.includes(key)
  && !EXTRA.some(e => e.type === type && e.settings[key] === value) && type !== "RowSection";
const SLIDES = "SlideshowSection";
/** Layouts whose cards are nothing without a photo. */
const ONLY_PHOTOS = new Set(["GallerySection"]);
const copyOf = <T,>(v: T): T => v === undefined ? v : JSON.parse(JSON.stringify(v));

/**
 * The section as another design. The same type keeps everything and takes the design's own settings. Another type takes
 * over what the owner sees now, piece by piece (its words, photo and where the photo is centred, buttons, products, cards);
 * once anything is the owner's, no sample words of the new design appear. What the new design has no room for waits in
 * `kept` and comes back with the next layout that has room, and going back to a type brings its own settings back.
 */
export function withDesign(section: AnySection, designId: string, registry: Meta[], blocksKey: (type: string) => string = () => "items",
  blockFields: (type: string) => string[] = () => [], fieldsOf: (type: string) => FieldInfo[] = () => []): AnySection {
  const { type, settings } = designParts(designId);
  const { sample: _sample, ...rest } = section as AnySection & { sample?: boolean };
  if (type === section.type) {
    const plainReset = Object.fromEntries(EXTRA.filter(e => e.type === type).flatMap(e => Object.keys(e.settings)).filter(k => !NOT_LAYOUT.has(k))
      .map(k => [k, registry.find(m => m.type === type)?.defaults?.[k]]));
    // A row of products keeps how many it shows, side by side and in what shape: only the cards change.
    const { gridStyle, ...own } = settings as Record<string, any>;
    if (type === "ProductShowcaseGridSection" && !NOT_A_LAYOUT.has(designId)) return { ...rest, settings: { ...section.settings, ...Object.fromEntries(Object.entries(own).filter(([k]) => section.settings?.[k] === undefined)), gridStyle } };
    // Other looks set under More choices (photo to the edge, a panel) stay when only the side changes.
    if (type === "ImageWithTextSection" && section.settings?.design !== "over") delete plainReset.design;
    // The settings this layout had wait too, so picking it again draws it as it was.
    const was = `=${currentDesignId(section)}`, earlier = (section as { kept?: KeptContent }).kept;
    const had = Object.fromEntries(Object.keys(plainReset).filter(k => section.settings?.[k] !== undefined).map(k => [k, copyOf(section.settings[k])]));
    const kept: KeptContent = { values: earlier?.values || {}, from: { ...(earlier?.from || {}), [was]: had } };
    const again = kept.from[`=${designId}`] || {};
    delete kept.from[`=${designId}`];
    const ownKept = Object.fromEntries(OWN_IF_SET.filter(k => filled(section.settings?.[k])).map(k => [k, section.settings[k]]));
    for (const k of LOOK_KEPT) if (!(k in settings) && isOwnLook(type, k, section.settings?.[k])) ownKept[k] = section.settings[k];
    // A few categories fill their row: four in a layout made for three would leave one alone underneath.
    const tiles = type === "CollectionListSection" && !("columns" in again) ? section.settings?.items?.length : 0;
    const fits = tiles > 1 && tiles < 6 && settings.columns && tiles % settings.columns ? { columns: tiles } : {};
    return { ...rest, settings: { ...section.settings, ...plainReset, ...settings, ...fits, ...again, ...ownKept }, kept };
  }
  const from = registry.find(m => m.type === section.type);
  const to = registry.find(m => m.type === type);
  const fromKeys = new Set([...Object.keys(from?.defaults || {}), ...fieldsOf(section.type).map(f => f.key)]);
  const toDefaults = to?.defaults || {}, toKeys = new Set([...Object.keys(toDefaults), ...fieldsOf(type).map(f => f.key)]);
  const oldBlocks = section.settings?.[blocksKey(section.type)];
  // A slideshow's first slide holds what every other opening holds itself.
  const slide = section.type === SLIDES && Array.isArray(oldBlocks) ? oldBlocks[0] : undefined;
  const now: Record<string, any> = slide ? { ...section.settings, ...slide } : section.settings || {};
  if (slide) for (const k of blockFields(SLIDES)) fromKeys.add(k);
  const sampleOf = (key: string) => slide ? from?.defaults?.[blocksKey(SLIDES)]?.[0]?.[key] ?? from?.defaults?.[key] : from?.defaults?.[key];
  const mine = (key: string) => filled(now[key]) && JSON.stringify(now[key]) !== JSON.stringify(sampleOf(key));
  const contentKeys = [...Object.values(ROLES).flat(), ...SAME_NAME];
  const earlier = (section as { kept?: KeptContent }).kept;
  const ownCards = Array.isArray(oldBlocks) && oldBlocks.length > 0 && JSON.stringify(oldBlocks) !== JSON.stringify(from?.defaults?.[blocksKey(section.type)]);
  const owned = contentKeys.some(mine) || ownCards || !!(earlier && Object.keys(earlier.values).length);

  // What is on the page now, by role; a role this type has but shows empty stays empty (the owner cleared it).
  const values: Record<string, any> = { ...(earlier?.values || {}) };
  const roleOf: [string, string[]][] = [...Object.entries(ROLES), ...SAME_NAME.map(k => [k, [k]] as [string, string[]])];
  for (const [role, names] of roleOf) {
    const name = names.find(n => filled(now[n])) || names.find(n => fromKeys.has(n));
    if (!name) continue;
    if (!filled(now[name])) { if (fromKeys.has(name)) delete values[role]; continue; }
    if (owned || mine(name)) values[role] = { value: now[name], extras: Object.fromEntries(Object.entries(now).filter(([k]) => k.startsWith(`${name}__`)).map(([k, v]) => [k.slice(name.length), v])) };
  }

  const back = earlier?.from?.[type];
  const next: Record<string, any> = { ...copyOf(back || toDefaults), ...settings };
  if (owned && !back && WORDS_ONLY.has(kindOf(type))) {
    const wordKinds = new Map(fieldsOf(type).map(f => [f.key, f.kind || ""]));
    for (const [k, v] of Object.entries(toDefaults)) if (typeof v === "string" && (contentKeys.includes(k) || /^(text|textarea|link)$/.test(wordKinds.get(k) || "")) && !(k in settings)) next[k] = "";
  }
  // Section-wide choices (its colours, fonts, when and where it shows) stay with it.
  for (const [k, v] of Object.entries(section.settings || {})) {
    if (filled(v) && !fromKeys.has(k) && !k.includes("__") && k !== blocksKey(section.type) && !LAYOUT_ONLY.test(k) && !contentKeys.includes(k) && !(k in settings)) next[k] = v;
  }

  const toSlides = type === SLIDES;
  const first: Record<string, any> = toSlides ? copyOf((back?.[blocksKey(SLIDES)] || [])[0]) || {} : next;
  const roomFor = toSlides ? new Set(blockFields(SLIDES)) : toKeys;
  // "Objects of" + "desire." is one headline where there is no second line for it, and two again where there is.
  const word = values.accentWord?.value, head = values.title?.value;
  if (typeof word === "string" && typeof head === "string") {
    if (!roomFor.has("accentWord")) { if (!head.endsWith(word)) values.title = { ...values.title, value: `${head} ${word}` }; }
    else if (head.endsWith(` ${word}`)) values.title = { ...values.title, value: head.slice(0, -word.length - 1) };
    else if (!mine("accentWord")) delete values.accentWord; // the headline was rewritten since
  }
  for (const [role, names] of roleOf) {
    const target = names.find(n => roomFor.has(n));
    if (!target) continue;
    const kept = values[role];
    if (kept) { const value = wordsFor(kept.value, /richtext|html/.test(fieldsOf(type).find(f => f.key === target)?.kind || "")); if (!sameWords(back?.[target], value)) first[target] = value; for (const [suffix, v] of Object.entries(kept.extras || {})) first[`${target}${suffix}`] = v; }
    else if (owned && names.some(n => fromKeys.has(n)) && WORDS_ONLY.has(kindOf(type))) first[target] = "";
  }
  // Two photos side by side can use a second photo that was in a photo grid.
  if (!first.secondImageUrl && toKeys.has("secondImageUrl") && filled(now.photo2Url)) { first.secondImageUrl = now.photo2Url; first.secondImageAlt = now.photo2Alt || ""; }

  // The plain link has no room for a second button.
  if (/^(PhotoOpening|SplitOpening)Section$/.test(type) && !next.linkStyle && filled(first.secondaryCtaText)) { next.linkStyle = "buttons"; if (type === "SplitOpeningSection") next.buttonShape = "site"; }

  if (toSlides) { if (owned) next[blocksKey(SLIDES)] = [first, ...copyOf((back?.[blocksKey(SLIDES)] || []).slice(1))]; }
  else if (to?.blockType && Array.isArray(oldBlocks) && oldBlocks.length) {
    const defaults = toDefaults[blocksKey(type)];
    const carried = carryCards(oldBlocks, blockFields(section.type), blockFields(type), Array.isArray(defaults) ? defaults : [], back?.[blocksKey(type)] || []);
    if (carried && ONLY_PHOTOS.has(type)) next[blocksKey(type)] = carried.filter(c => filled(c.imageUrl));
    else if (carried) next[blocksKey(type)] = carried;
  }

  const waiting = Object.fromEntries(Object.entries(values).filter(([role]) => !(ROLES[role] || [role]).some(n => roomFor.has(n)) || role === "accentWord"));
  const { label: _label, kept: _kept, ...base } = rest as typeof rest & { kept?: KeptContent };
  const kept: KeptContent = { values: waiting, from: { ...(earlier?.from || {}), [section.type]: copyOf(section.settings || {}) } };
  delete kept.from[type];
  return { ...base, type, settings: next, ...(owned ? { kept } : {}) };
}

const WAITING_WORDS: Record<string, string> = { image: "photo", video: "video", buttonText: "button", secondaryCtaText: "second button", body: "short text", eyebrow: "small line", mobileImageUrl: "phone photo" };
/** What the picked layout doesn't show but keeps, in the owner's words ("" = everything is on the page). */
export function keptWords(section: AnySection): string {
  const names = Object.keys((section as { kept?: KeptContent }).kept?.values || {}).map(k => WAITING_WORDS[k]).filter(Boolean);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "";
}
