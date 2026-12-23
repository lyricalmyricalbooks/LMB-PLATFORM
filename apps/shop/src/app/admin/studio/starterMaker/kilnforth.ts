// Toolroom: tools and electronics with the numbers up front (sample brand Kilnforth).
import type { Recipe } from "./starterMaker";
import { row } from "./recipeParts";
const at = (n: string) => `/starters/kilnforth/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, choice: string, values: string[], power: string, description: string, material: string, dimensions: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Power": power },
  options: [{ name: choice, values }], ...more,
});
const BATTERY = "18 V battery", MAINS = "Mains", HAND = "By hand", KIT = ["Tool only", "With battery and charger"];

export const KILNFORTH: Recipe = {
  id: "starter-toolroom", name: "Toolroom", brand: "Kilnforth",
  mood: "For tools and electronics: dark and exact, search up front, and the numbers people compare",
  bestFor: ["Tools and equipment", "Electronics", "Ranges people compare"],
  colours: { paper: "#16181b", ink: "#f3f4f2", soft: "#22262a", muted: "#b3b8ba", line: "#3a4045", accent: "#ffc51f", onAccent: "#16181b", footer: "#0e1012", onFooter: "#f3f4f2", footerMuted: "#a4aaad" },
  fonts: { heading: "Saira", headingWeight: 600, body: "IBM Plex Sans" },
  frame: { header: ["market", "shelf", "modern"], product: ["split", "market", "open"], card: ["framed", "", "numbered"], shop: ["ruled", "", "list"], footer: ["card", "contact", "wordmark"], bag: ["right", "left", "full"] },
  shape: { corners: 4, photo: "1:1", columns: 4 },
  notice: "Order by 3 pm and it leaves today", shopHeading: "All tools", shopIntro: "Every tool here runs on the same battery, and every part can be replaced. Filter by power to see what fits what you own.",
  products: [
    p("Compact drill driver", "drill", "Power tools", 189, "Kit", KIT, BATTERY, "Small enough for the inside of a cabinet, with the strength to drill masonry. The light stays on for ten seconds after you let go.", "Glass-filled nylon, metal chuck", "165 mm long, 1.1 kg"),
    p("Bench power supply", "power-supply", "Electronics", 249, "Plug", ["North America", "UK", "Europe"], MAINS, "Steady power for the bench, from 0 to 30 volts. Two knobs and one clear screen, with nothing hidden in a menu.", "Steel case", "210 x 110 x 160 mm"),
    p("Ratchet set, 42 pieces", "ratchet-set", "Hand tools", 129, "Measure", ["Metric", "Imperial"], HAND, "The sizes you use, in a case that shows at a glance what's missing. The ratchet clicks every five degrees.", "Chrome vanadium steel", "310 x 220 x 60 mm"),
    p("Site radio", "radio", "Electronics", 159, "Kit", KIT, BATTERY, "Loud enough over a saw, and it survives a fall from a ladder. It charges your phone from the same battery.", "Rubber-cased", "280 x 190 x 180 mm"),
    p("Circular saw", "saw", "Power tools", 239, "Kit", KIT, BATTERY, "Cuts a full sheet in one pass and stops the moment you release it. The blade guide is easy to see from either side.", "Magnesium shoe", "165 mm blade, 2.9 kg"),
    p("Digital caliper", "caliper", "Measuring", 64, "Length", ["150 mm", "200 mm"], "Coin battery", "Reads to a hundredth of a millimetre and holds the number when you lift it away.", "Hardened stainless steel", "236 mm long, 150 g"),
    p("Laser level", "laser-level", "Measuring", 219, "Beam", ["Red", "Green"], BATTERY, "Two crossed lines on the wall, level in three seconds. It blinks if the surface is too steep to trust.", "Rubber-cased", "95 x 60 x 105 mm"),
    p("Screwdriver set, 8 pieces", "screwdrivers", "Hand tools", 58, "Tip", ["Mixed", "Precision"], HAND, "Eight drivers with handles you can grip with wet hands. The tips are cut to fit, so screws don't strip.", "S2 steel, two-part handles", "Up to 230 mm long"),
    p("Orbital sander", "sander", "Power tools", 149, "Kit", KIT, BATTERY, "Smooth enough for a table top, and quiet enough for indoors. The dust goes into the box, not the room.", "Glass-filled nylon", "125 mm pad, 1.3 kg"),
    p("Multimeter", "multimeter", "Measuring", 98, "Leads", ["Standard", "Fine tip"], "AA batteries", "Clear numbers, a loud beep and leads that stay flexible in the cold. It switches itself off.", "Rubber-cased", "180 x 85 x 48 mm"),
    p("Soldering station", "soldering", "Electronics", 179, "Plug", ["North America", "UK", "Europe"], MAINS, "Hot in eight seconds, and it cools itself down when you put the iron back. Tips change without a tool.", "Steel case, silicone cord", "120 x 150 x 100 mm"),
    p("Claw hammer", "hammer", "Hand tools", 46, "Weight", ["450 g", "570 g"], HAND, "One piece of steel from end to end, so the head can't come loose. The grip takes the sting out of it.", "Forged steel, rubber grip", "330 mm long", { soldOut: true }),
  ],
  pages: {
    heroPage: [
      { type: "SplitOpeningSection", settings: { layout: "image-left", panel: "button", linkStyle: "buttons", buttonShape: "site", phonePhotoFirst: true, accentWord: "", titleSizePx: 76, titleSizePxMobile: 42, eyebrow: "The 18 V range", title: "One battery. Every tool.", body: "Buy the battery once. It runs the drill, the saw, the sander and the radio.", ctaText: "Shop power tools", ctaUrl: "/collections/power-tools", secondaryCtaText: "", secondaryCtaUrl: "", imageUrl: at("drill"), imageAlt: "A compact drill driver", photo2Url: at("saw"), photo2Alt: "A circular saw", photo3Url: at("radio"), photo3Alt: "A site radio", photo4Url: at("sander"), photo4Alt: "An orbital sander" } },
      { type: "CollectionListSection", settings: { design: "bar", title: "Find it by the job", columns: 4, align: "left", countLabel: "{count} tool|{count} tools", items: [
        { title: "Power tools", linkUrl: "/collections/power-tools", imageUrl: at("saw") }, { title: "Hand tools", linkUrl: "/collections/hand-tools", imageUrl: at("ratchet-set") },
        { title: "Measuring", linkUrl: "/collections/measuring", imageUrl: at("caliper") }, { title: "Electronics", linkUrl: "/collections/electronics", imageUrl: at("power-supply") } ] } },
      row("Runs on the 18 V battery", "Power tools", 3, "1:1"),
      { type: "ImageWithTextSection", settings: { design: "panel", layout: "image-left", eyebrow: "Made to be mended", title: "Every part has a number.", body: "Brushes, switches, cords and cases are all sold on their own. Send us a photo and we'll tell you which one you need.", ctaText: "Ask for a part", ctaUrl: "/page/contact", imageUrl: at("parts"), imageAlt: "A drill taken apart with its pieces laid out in rows" } },
      row("For measuring", "Measuring", 3, "1:1"),
      { type: "MulticolumnSection", settings: { title: "", cardStyle: "ruled", numbered: false, columns: 3, align: "left", items: [
        { title: "Five years covered", body: "If a tool fails in normal use, we mend it or send another." },
        { title: "Leaves the same day", body: "Order by 3 pm on a weekday and it leaves that afternoon." },
        { title: "Trade accounts", body: "Buying for a team? Write to us for prices and one monthly bill." } ] } },
      { type: "FAQSection", settings: { title: "Good to know", subtitle: "Batteries, parts and cover.", showSearch: false, imageUrl: at("bench"), imageAlt: "A tidy workbench with tools on the wall", contactText: "Ask the workshop", contactUrl: "/page/contact", items: [
        { question: "Do all the batteries fit?", answer: "Yes. Every 18 V tool we sell takes the same battery, old or new." },
        { question: "What does tool only mean?", answer: "It comes without a battery or charger, for people who already have one." },
        { question: "How long do you keep parts?", answer: "At least ten years after we stop making a tool." },
        { question: "How do I claim on the cover?", answer: "Write to us with your order number and a photo. We'll post you a label and mend it, usually within a week." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageWithTextSection", settings: { design: "panel", layout: "text-left", eyebrow: "The workshop", title: "We use what we sell.", body: "Every tool spends a month on our own bench before it goes on the shelf. If it annoys us, it goes back.", imageUrl: at("bench"), imageAlt: "A tidy workbench with tools on the wall", ctaText: "Ask us something", ctaUrl: "/page/contact" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  // A dark page: the parts a recipe has no name for would keep a light page's colours.
  extra: { buttonRadius: 8, surfaceRaisedColor: "#2a2f34", logoColor: "#f3f4f2", cartDrawerMuted: "#b3b8ba", cartDrawerSurface: "#22262a", cartDrawerBorder: "#3a4045", overlayColor: "#0e1012", hideNewsletter: true, showCollectionMeta: false, showCardSwatches: false, showQuickView: false, pdpTitleSize: 38, pdpPriceSize: 26, pdpDescSize: 16, cardTitleSize: 17, cardPriceSize: 18, cardPriceWeight: "600", navLinkSize: 15, navLinkWeight: "500", contentWidthMode: "margins", contentSideMargin: 3 },
};
