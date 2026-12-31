// Ritual: a make-up shop where every photo has its own colour (sample brand Carlaw). Rebuilt on 23 December 2026 with one
// real photo shoot. The opening is a wall of tiles; the words stay small and plain so the colours do the work.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/carlaw/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, finish: string, description: string, material: string, choice?: [string, Record<string, string>], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, details: { "Finish": finish },
  ...(choice ? { options: [{ name: choice[0], values: Object.keys(choice[1]) }], swatches: { [choice[0]]: choice[1] } } : {}), ...more,
});
const any = (n: string) => `/starters/${n}.webp`;

export const CARLAW: Recipe = {
  id: "starter-ritual", name: "Ritual", brand: "Carlaw",
  mood: "A wall of bright picture tiles, wide rounded type and one loud pink",
  bestFor: ["Bright, colourful things", "Small items in many colours", "Shops with a full range"],
  colours: { paper: "#ffffff", ink: "#120a0f", soft: "#f3eff1", muted: "#66575f", line: "#ddd2d8", accent: "#c81e4f", onAccent: "#ffffff", footer: "#f78ba6", onFooter: "#120a0f", footerMuted: "#4c1526" },
  fonts: { heading: "Syne", headingWeight: 700, body: "Figtree" },
  frame: { header: ["split"], product: ["market"], card: [""], shop: [""], footer: ["moving"], bag: ["right"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Free delivery over $50", shopHeading: "Everything in the shop", shopIntro: "",
  products: [
    p("Everyday foundation", "foundation", "Face", 32, "Satin", "Medium cover you can build with a second pump. Comes in light, medium and deep.", "30 ml. Water, squalane, iron oxides. No fragrance.", ["Shade", { Light: "#ecc9a5", Medium: "#cf9c70", Deep: "#7d4a2c" }]),
    p("Lipstick", "lipstick", "Lips", 18, "Soft matte", "Goes on in one coat and stays put through a coffee, though not through a burger. The case is refillable.", "3.5 g. Castor oil, candelilla wax, pigments.", ["Colour", { Coral: "#e8735f", Rose: "#d9566a", Brick: "#a9442f" }]),
    p("Pressed powder", "powder", "Face", 26, "Matte", "Takes the shine off without adding colour. The mirror is in the lid and the pan lifts out to refill.", "9 g. Talc-free: mica, rice starch, silica."),
    p("Nail polish", "polish", "Nails", 12, "Gloss", "Two coats, dry to the touch in about six minutes. The brush is wide and flat, so most nails take three strokes.", "11 ml. Free of formaldehyde and toluene.", ["Colour", { Mint: "#a9d0c4", Blush: "#eeb7ae", Clay: "#cf8274" }]),
    p("Brush set, three", "brushes", "Brushes", 38, "Synthetic", "One for powder, one for blush and a small one for eyes. The hair is synthetic, so they dry overnight after a wash.", "Birch handles, brass-coloured ferrules, nylon hair."),
    p("Liquid liner", "liner", "Eyes", 17, "Matte black", "A felt tip that tapers to a hair. Hold it flat for a thick line or upright for a thin one.", "0.6 ml. Comes off with warm water and soap."),
    p("Stick concealer", "concealer", "Face", 19, "Natural", "A small sponge tip that covers a spot or the whole of an under-eye. Pat it in, don't rub.", "6 ml. Glycerin, titanium dioxide, iron oxides.", ["Shade", { Light: "#edcda9", Medium: "#cf9c70", Deep: "#7d4a2c" }]),
    p("Eyeshadow, eight pans", "shadows", "Eyes", 36, "Matte and shimmer", "Five mattes and three shimmers that work in any order. Each pan is magnetic, so you can swap one out when it's gone.", "8 x 1.5 g. Mica, squalane, pigments."),
    p("Highlighter", "highlighter", "Face", 28, "Shimmer", "A pale pink-gold that shows on every skin tone we've tried it on. Use less than you think.", "8 g. Mica, silica, jojoba oil."),
    p("Nail polish, lilac set", "polish-lilac", "Nails", 30, "Gloss", "Three bottles that go from pale lilac to bright orchid. Cheaper than buying them one at a time.", "3 x 11 ml. Free of formaldehyde and toluene."),
    p("Loose setting powder", "loose-powder", "Face", 24, "Invisible", "Press it on after everything else. It goes on white and disappears in a few seconds.", "12 g. Rice starch, silica.", undefined, { soldOut: true }),
    p("Lipstick, set of three", "lip-trio", "Lips", 46, "Soft matte", "Coral, rose and brick together. Good for working out which one you'll finish first.", "3 x 3.5 g. Castor oil, candelilla wax, pigments."),
    p("Powder brush", "powder-brush", "Brushes", 22, "Synthetic", "The big one from the set, sold on its own. Dense enough for pressed powder and soft enough for loose.", "Birch handle, 19 cm long."),
    p("Blush", "blush", "Face", 21, "Matte", "A brick pink that looks strong in the pan and soft on the cheek.", "4 g. Mica, squalane, iron oxides."),
    p("Brush and sponge", "sponge", "Brushes", 20, "Synthetic", "A blush brush with a pear-shaped sponge. Wet the sponge first and it doubles in size.", "Latex-free sponge, birch handle."),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-ritual", "Nail polish", "Colour"], ["starter-ritual", "Lipstick", "Colour"], ["starter-ritual", "Loose setting powder", "Colour"], ["juniper-catalogue", "Large notebook, blue", "Colour"], ["juniper-catalogue", "Sketchbook, green", "Colour"], ["juniper-catalogue", "Address book, orange", "Colour"],
    ["starter-salon", "Everyday shampoo", "Care"], ["starter-salon", "Curl cream", "Care"], ["starter-salon", "Detangling brush", "Care"],
    ["juniper-slow-season", "Glazed cup candle", "At home"], ["starter-toolroom", "Kalanchoe, orange", "At home"], ["starter-workshop", "Speckled cup", "At home"], ["starter-homeware", "Pleated vase", "At home"],
    ["starter-ritual", "Lipstick, set of three", "Gifts"], ["starter-salon", "Gift card, $50", "Gifts"], ["starter-salon", "Fig room diffuser", "Gifts"], ["starter-ritual", "Brush and sponge", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "ImageCollageSection", settings: { layout: "tiles", pageTop: true, gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: any("wabash/clear/cups"), alt: "A drawing of three speckled cups on a pink background", title: "At home", linkUrl: "/collections/at-home", size: "big" },
        { title: "Bright little things from $12", caption: "Shop everything", tileColor: "#ffd23f", tileTextColor: "#1b1016", linkUrl: "/collections/all" },
        { imageUrl: any("brunton/clear/blue"), alt: "A drawing of a blue notebook on a yellow background", title: "Colour", linkUrl: "/collections/colour" },
        { imageUrl: any("palmerston/clear/shelf"), alt: "A drawing of shelves of bottles and jars on a pink background", title: "Care", linkUrl: "/collections/care" },
        { imageUrl: any("carlaw/clear/lip-trio"), alt: "A drawing of three lipsticks standing in a row", title: "Gifts", linkUrl: "/collections/gifts" } ] } },
      plainRow("Bestsellers", "Shop everything", "/collections/all", { productSource: "all", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "4:5" }),
      { type: "ShoppablePhotoSection", settings: { containerWidth: "full", title: "A few favourites, laid out", body: "Pick a dot to see what it is and what it costs.", layout: "words-above", aspect: "landscape", imageUrl: any("brunton/clear/navy"), imageAlt: "A drawing of four notebooks, pencils, paper clips and a rubber", items: [{ productSlug: "large-notebook-blue", x: 17, y: 40 }, { productSlug: "sketchbook-green", x: 40, y: 55 }, { productSlug: "address-book-orange", x: 64, y: 42 }] } },
      plainRow("In every colour", "All colour", "/collections/colour", { productSource: "category", productCategory: "Colour", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5", leadImageUrl: any("carlaw/clear/shades"), leadImageAlt: "Nine drawn ovals of colour on a pink tile", leadLinkUrl: "/collections/colour", leadSide: "left" }),
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: any("haddon/clear/bench"), alt: "A drawing of a pot, a few tools and a basket on a wooden bench", linkUrl: "/collections/at-home", size: "wide" },
        { title: "Three small things for $30", caption: "Shop gifts", tileColor: "#a9d9cb", tileTextColor: "#1b1016", linkUrl: "/collections/gifts", size: "wide" } ] } },
      { type: "FAQSection", settings: { layout: "ruled", title: "Colours, delivery and returns", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "How do I pick a colour?", answer: "Send us a photo and we'll reply with the closest two. If it's wrong when it arrives, we'll swap it." },
        { question: "Can I return something I've opened?", answer: "Yes, once. Send it back within 30 days and we'll refund you." },
        { question: "Do you sell gift cards?", answer: "Yes. We email it straight away." },
        { question: "How long does delivery take?", answer: "Two to four working days. It's free over $50 and $8 below that." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "A short range, on purpose", showTitle: true, showBody: true, imageUrl: any("carlaw/clear/shades"), imageAlt: "Nine drawn ovals of colour on a pink tile" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: any("brunton/clear/blue"), alt: "A drawing of a blue notebook on a yellow background", title: "Colour", linkUrl: "/collections/colour" },
        { imageUrl: any("palmerston/clear/shelf"), alt: "A drawing of shelves of bottles and jars on a pink background", title: "Care", linkUrl: "/collections/care" },
        { imageUrl: any("haddon/clear/kalanchoe"), alt: "A drawing of an orange flowering plant in a pot", title: "At home", linkUrl: "/collections/at-home" },
        { imageUrl: any("carlaw/clear/lip-trio"), alt: "A drawing of three lipsticks standing in a row", title: "Gifts", linkUrl: "/collections/gifts" } ] } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Send us a message", subtitle: "Send a photo if it helps. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Wednesday to Sunday, 11 to 6.", imageUrl: any("wabash/clear/pair"), imageAlt: "A drawing of two people in aprons, one holding a mug", fieldLook: "boxes", photoSide: "left" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: any("carlaw/clear/lip-trio"), imageAlt: "A drawing of three lipsticks", bodyRows: "lines", rowHeads: "plain", photoSide: "left" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "ImageCollageSection", settings: { layout: "tiles", pageTop: true, gap: 0, showCaptions: false, title: "", items: [
          { imageUrl: any("wabash/clear/pair"), alt: "A drawing of two people in aprons, one holding a mug", title: "", linkUrl: "/book", size: "big" },
          { title: "Book a time that suits you", caption: "Book now", tileColor: "#ffd23f", tileTextColor: "#1b1016", linkUrl: "/book" },
          { imageUrl: any("wabash/clear/teacher-3"), alt: "A drawing of a person in a green apron", title: "", linkUrl: "/book" },
          { imageUrl: any("palmerston/clear/mirror"), alt: "A drawing of a person smiling in a round mirror", title: "", linkUrl: "/book" },
          { imageUrl: any("palmerston/clear/room"), alt: "A drawing of two armchairs with a small table and a lamp", title: "", linkUrl: "/book" } ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left", title: "Pick a time" } },
        { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
          { imageUrl: any("wabash/clear/teacher-4"), alt: "A drawing of a person in a brown apron", title: "", linkUrl: "/book", size: "wide" },
          { title: "First visit? Start here", caption: "Book a time", tileColor: "#a9d9cb", tileTextColor: "#1b1016", linkUrl: "/book", size: "wide" } ] } },
        { type: "FAQSection", settings: { layout: "ruled", title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Which one is right for me?", answer: "If you're not sure, choose the shortest one and we'll plan the rest together." },
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." },
          { question: "Can I bring someone?", answer: "Yes. Tell us in the notes so we have room." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "A short range, on purpose", showTitle: true, showBody: true, imageUrl: any("carlaw/clear/shades"), imageAlt: "Nine drawn ovals of colour on a pink tile" } },
        { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
          { imageUrl: any("wabash/clear/pair"), alt: "A drawing of two people in aprons, one holding a mug", title: "", linkUrl: "/book" },
          { imageUrl: any("wabash/clear/teacher-3"), alt: "A drawing of a person in a green apron", title: "", linkUrl: "/book" },
          { imageUrl: any("wabash/clear/teacher-4"), alt: "A drawing of a person in a brown apron", title: "", linkUrl: "/book" },
          { imageUrl: any("palmerston/clear/room"), alt: "A drawing of two armchairs with a small table and a lamp", title: "", linkUrl: "/book" } ] } },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "cards", pageTitleUppercase: false, footerSignup: true, cardTitleTracking: 0, hideNewsletter: false, footerCardRadius: 0, pageTitleSizePx: 44, pageTitleSizePxMobile: 32, catalogHeadingSize: 44, catalogHeadingSizeMobile: 32, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.1, wordmarkWeight: "800", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardSwatches: true, showCardHoverPhoto: true, showQuickView: false, announcementBg: "#f78ba6", announcementColor: "#1b1016", pdpTitleSize: 40, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, buttonRadius: 999, pdpChipRadius: 999, productImageLayout: "grid",
    pageGridSide: 28, pageGridSpace: 88, utilityPagesDesign: "soft" },
};
