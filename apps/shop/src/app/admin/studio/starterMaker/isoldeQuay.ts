// Ritual: a beauty brand with a routine to follow (sample brand Isolde Quay). It never says what a product does to skin
// beyond how it feels and who it suits: a sample shop makes no promises a real shop would have to prove.
import type { Recipe } from "./starterMaker";
import { row } from "./recipeParts";
const at = (n: string) => `/starters/isolde-quay/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, suits: string, description: string, material: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, details: { "Suits": suits },
  ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});

export const ISOLDE_QUAY: Recipe = {
  id: "starter-ritual", name: "Ritual", brand: "Isolde Quay",
  mood: "For beauty and self-care: a centred opening over a row of photos, a routine in three steps and a row for each step",
  bestFor: ["Beauty and skincare", "Products used together", "Established brands"],
  colours: { paper: "#f8f6f9", ink: "#231a26", soft: "#ece6ee", muted: "#64586a", line: "#d9cfdc", accent: "#8a2f5c", onAccent: "#ffffff", footer: "#2b1c2c", onFooter: "#f8f3f8", footerMuted: "#c5b1c5" },
  fonts: { heading: "Hedvig Letters Serif", headingWeight: 400, body: "Figtree" },
  frame: { header: ["centered", "split", "modern"], product: ["market", "quiet", "open"], card: ["centred", "framed", ""], shop: [""], footer: ["centred", "card", ""], bag: ["right", "left", "full"] },
  shape: { corners: 14, photo: "4:5", columns: 4 },
  notice: "Free delivery over $75", shopHeading: "All products", shopIntro: "Twelve things for face and body, made in small batches and meant to be finished before you buy another.",
  products: [
    p("Oat milk cleanser", "cleanser", "Cleanse", 34, "Every skin", "A soft, milky cleanser that takes off the day without leaving your face tight. Massage it in dry, then rinse.", "Oat milk, glycerin, squalane. No fragrance.", ["Size", ["50 ml", "150 ml"]]),
    p("Rosehip night oil", "night-oil", "Treat", 58, "Dry skin", "Three drops, warmed between your palms, last thing at night. It sinks in within a few minutes.", "Cold-pressed rosehip, plum kernel and vitamin E", ["Size", ["15 ml", "30 ml"]]),
    p("Everyday cream", "day-cream", "Moisturise", 46, "Normal to dry skin", "A light cream for every morning. It sits well under sunscreen and make-up.", "Shea butter, squalane, oat extract", ["Size", ["30 ml", "50 ml"]]),
    p("Bath salts", "bath-salts", "Body", 32, "A long soak", "Coarse sea salt with dried lavender. Two scoops for a full bath.", "Sea salt, lavender flowers, lavender oil", undefined, { dimensions: "500 g" }),
    p("Cleansing balm", "balm", "Cleanse", 38, "Make-up wearers", "A firm balm that melts into an oil in your hands. Use it first, then follow with the cleanser.", "Sunflower oil, beeswax, chamomile", undefined, { dimensions: "90 g" }),
    p("Dew serum", "serum", "Treat", 62, "Dull or thirsty skin", "A clear, watery serum to press into damp skin before your cream.", "Hyaluronic acid, glycerin, cucumber water", ["Size", ["15 ml", "30 ml"]]),
    p("Rich winter cream", "winter-cream", "Moisturise", 54, "Very dry skin", "Thicker than our everyday cream, for cold months and dry rooms. A little goes a long way.", "Shea and cocoa butter, plum kernel oil", undefined, { dimensions: "50 ml" }),
    p("Hand and body wash", "body-wash", "Body", 29, "Every skin", "A gentle wash that smells of fig leaf and rinses clean. The bottle is glass, and refills cost less.", "Coconut-derived cleansers, aloe, fig leaf fragrance", ["Kind", ["Bottle", "Refill"]], { dimensions: "300 ml" }),
    p("Clay mask", "clay-mask", "Treat", 36, "Oily skin", "Pink clay you wear for ten minutes, once a week. Rinse it off before it dries completely.", "Pink kaolin clay, oat flour, aloe", undefined, { dimensions: "75 ml" }),
    p("Muslin cloths, set of 3", "cloths", "Cleanse", 18, "Every skin", "Soft double-layer cotton for taking off balm or a mask. Wash them hot and use them again.", "Unbleached organic cotton", undefined, { dimensions: "30 x 30 cm" }),
    p("Lip balm", "lip-balm", "Moisturise", 14, "Dry lips", "A plain, glossy balm in a tin that fits a coin pocket.", "Beeswax, castor oil, shea butter", ["Colour", ["Clear", "Plum"]], { swatches: { Colour: { Clear: "#f0dfc9", Plum: "#7b3350" } } }),
    p("Body oil", "body-oil", "Body", 44, "Dry skin", "Smooth it over damp skin straight after a shower. It dries down soft, with no shine left on your clothes.", "Sweet almond, apricot kernel, neroli", undefined, { dimensions: "100 ml", soldOut: true }),
  ],
  pages: {
    heroPage: [
      { type: "ImageCollageSection", settings: { layout: "opening", gap: 14, showCaptions: false, title: "Care for your skin,\nslowly.", eyebrow: "Skincare in small batches", body: "Twelve products, no more. Start with three and take your time.", ctaText: "Start a routine", ctaUrl: "/collections/cleanse", secondaryCtaText: "Shop everything", secondaryCtaUrl: "/collections/all", items: [
        { imageUrl: at("cleanser"), alt: "A frosted bottle of cleanser on a lilac stone", linkUrl: "/collections/cleanse" }, { imageUrl: at("texture"), alt: "A thick swirl of white cream", linkUrl: "/collections/moisturise" },
        { imageUrl: at("night-oil"), alt: "An amber dropper bottle of rosehip oil", linkUrl: "/collections/treat" }, { imageUrl: at("bath-salts"), alt: "A glass jar of bath salts with lavender", linkUrl: "/collections/body" } ] } },
      { type: "MulticolumnSection", settings: { title: "A routine in three steps", cardStyle: "cards", numbered: true, columns: 3, align: "left", items: [
        { title: "Cleanse", body: "Balm first if you wear make-up, then the oat milk cleanser.", imageUrl: at("step-cleanse"), imageAlt: "Cleansing balm being scooped from its jar", linkText: "Shop cleansers", linkUrl: "/collections/cleanse" },
        { title: "Treat", body: "One serum or one oil, on damp skin. You don't need both on the same day.", imageUrl: at("step-treat"), imageAlt: "A drop falling from a glass dropper", linkText: "Shop serums and oils", linkUrl: "/collections/treat" },
        { title: "Moisturise", body: "Everyday cream most of the year, the rich one when it's cold.", imageUrl: at("step-moisturise"), imageAlt: "An open jar of cream seen from above", linkText: "Shop creams", linkUrl: "/collections/moisturise" } ] } },
      row("Serums, oils and masks", "Treat", 3),
      { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", eyebrow: "What's inside", title: "A short list,\nin plain words.", body: "Every ingredient is on the front of the page and the back of the bottle. If we can't explain why something is in there, it isn't.", ctaText: "How we make it", ctaUrl: "/page/about", imageUrl: at("ingredients"), imageAlt: "Oats, rosehips and lavender in small dishes" } },
      row("For the bath and after", "Body", 3),
      { type: "FAQSection", settings: { title: "Good questions", subtitle: "What to use, when, and how to send it back.", showSearch: false, imageUrl: at("shelf"), imageAlt: "Bottles and jars on a bathroom shelf", contactText: "Ask us about your skin", contactUrl: "/page/contact", items: [
        { question: "Where should I start?", answer: "With the cleanser and the everyday cream. Use them for two weeks, then add one more thing if you want to." },
        { question: "Is it scented?", answer: "Everything for the face is free of added fragrance. The body wash, bath salts and body oil have a light scent, and each page says which." },
        { question: "I have sensitive skin. What should I do?", answer: "Try a little on the inside of your arm and wait a day. The full ingredient list is on every product page, so you can check it first." },
        { question: "Can I return something I've opened?", answer: "Yes, within 30 days. Tell us what didn't suit you and we'll refund it or suggest something else." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageWithTextSection", settings: { design: "band", layout: "text-left", eyebrow: "Small batches", title: "Made on Mondays,\nfilled by Friday.", body: "We make a few hundred of each at a time, so nothing sits in a warehouse for long. The date is stamped on the base.", imageUrl: at("shelf"), imageAlt: "Bottles and jars on a bathroom shelf", ctaText: "Shop everything", ctaUrl: "/collections/all" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { footerSignup: true, hideNewsletter: false, showCollectionMeta: false, showQuickView: false, pdpTitleSize: 46, pdpPriceSize: 22, pdpDescSize: 17, navLinkSize: 15, navLinkWeight: "500", cardTitleSize: 16, cardPriceSize: 14, cardPriceWeight: "500", pdpChipRadius: 999, buttonRadius: 999, productImageLayout: "slider" },
};
