// What an owner types when they want to do something, not find a setting by its name: "video", "map", "questions" (a part
// to add to the page), "text too small", "square photos", "products in a row" (a known answer). Find shows these first.
import { normalizeSearchText, planQuery, type SearchEntry } from "./studioSearch";
import { partName } from "./partNames";
import { isSectionAvailable, type StudioFeatures } from "./studioFeatures";

/** Other words for a part, by the kind of part. Add a part's own search reads them too. */
const PART_WORDS: Record<string, string> = {
  HeroSection: "hero banner big photo headline", PhotoOpeningSection: "hero banner", SplitOpeningSection: "hero banner", ImageBannerSection: "image banner picture",
  VideoSection: "youtube vimeo film clip movie", VideoHeroSection: "youtube vimeo film background video",
  SlideshowSection: "slide show slider carousel rotating photos", ProductCoverCarouselSection: "slider carousel",
  FeatureGridSection: "features icons benefits reasons usp", MulticolumnSection: "column side by side", RowSection: "column side by side layout",
  ImageWithTextSection: "image and text photo beside words", RichTextSection: "text paragraph write", TextContentSection: "text paragraph write", BigIntroSection: "about text", StoryOrbitSection: "about our story",
  FAQSection: "faq faqs q and a answers", CollapsibleSection: "accordion faq folding", TableSection: "size chart",
  TestimonialsSection: "testimonials testimonial customer reviews quotes", PraiseQuotesSection: "testimonials reviews quotes press", LogoListSection: "logos as seen in brands partners press",
  StatsCounterSection: "stats statistics counter", TeamSection: "staff people about us", StockistsSection: "stockists stores shops locations",
  NewsletterSection: "newsletter mailing list signup subscribe", ContactFormSection: "contact us message enquiry get in touch", FormSection: "form questionnaire survey application",
  MapSection: "google maps directions address location find us", BookingHoursSection: "opening hours address map", FollowUsSection: "instagram tiktok facebook social icons",
  GallerySection: "gallery images pictures photo grid", ImageCollageSection: "gallery collage images pictures",
  BlogPostsSection: "blog news journal articles posts", CountdownSection: "timer count down clock", LaunchSection: "coming soon release",
  PricingTableSection: "price list plans packages", ServiceMenuSection: "price list services menu", MarqueeSection: "scrolling text ticker banner", PromoStripSection: "promo banner strip",
  FeaturedProductSection: "featured product", BookSpotlightSection: "featured product", ShoppablePhotoSection: "hotspots shop the look", LookbookSection: "lookbook shop the look",
  CollectionListSection: "collections category tiles", FeaturedCollectionSection: "collection category products", ProductShowcaseGridSection: "product grid bestsellers new arrivals", ProductGridHeaderSection: "product grid",
  CustomHTMLSection: "custom code html embed widget iframe", BookTimeSection: "booking appointment calendar", BookCallSection: "booking appointment button", BookingTeamSection: "team staff",
};
export const partWords = (type: string): string => PART_WORDS[type] || "";
/** Always on their page, or added from somewhere else. */
const NOT_ADDED = new Set(["PageContentSection", "AppBlockSection", "StickyAddToBagSection"]);

type Meta = { type: string; label: string };
const SAY_ADD = /^(add|new|insert|put|create|need|want|show) /;

/** Something to take away, or a page of its own: not a part to add. */
const NOT_ASKED = /^(hide|remove|delete|move|rename|change|edit) | page$/;

/** Parts that can be added to a page and fit what was typed: every word is in the part's name or the words for it. */
export function partsToAdd(registry: Meta[], query: string, features?: StudioFeatures, max = 3): SearchEntry[] {
  if (NOT_ASKED.test(normalizeSearchText(query))) return [];
  const asked = SAY_ADD.test(normalizeSearchText(query));
  const words = planQuery([], query).relaxed.filter(w => !["section", "part", "block", "page", "website", "home"].includes(w));
  if (!words.length || words.join("").length < 3) return [];
  const found = new Map<string, { entry: SearchEntry; score: number }>();
  for (const meta of registry) {
    if (NOT_ADDED.has(meta.type) || (features && !isSectionAvailable(features, meta))) continue;
    const name = partName(meta.type, meta.label), own = normalizeSearchText(name), other = normalizeSearchText(`${meta.label} ${partWords(meta.type)}`);
    const starts = (hay: string, w: string) => (` ${hay}`).includes(` ${w}`) || (w.length > 4 && w.endsWith("s") && (` ${hay}`).includes(` ${w.slice(0, -1)}`));
    if (!words.every(w => starts(own, w) || starts(other, w))) continue;
    const said = words.join(" ");
    const score = (own === said ? 8 : 0) + (normalizeSearchText(meta.label) === said ? 4 : 0) + words.reduce((n, w) => n + (starts(own, w) ? 2 : 1), 0) + ((` ${other} `).includes(` ${said} `) ? 3 : 0) + (asked ? 1 : 0);
    const was = found.get(name);
    if (!was || was.score < score) found.set(name, { score, entry: { id: `part:${meta.type}`, kind: "section", title: name, where: "Add to this page", keywords: "", target: { type: "part", find: name }, ...((` ${own} ${other} `).includes(` ${said} `) || asked ? { bias: 1 } : {}) } });
  }
  return [...found.values()].sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).slice(0, max).map(x => x.entry);
}

/** Known answers, best first, by the words that ask for them (spelling unified, "how do I change the" left out). */
const ANSWERS: [RegExp, string[]][] = [
  [/^(text|font|letters?|words?|writing) (size )?(too )?(small(er)?|tiny|big(ger)?|larger?|size)$|^(small(er)?|big(ger)?|larger?) (text|font|letters?|words?|writing)( size)?$|^text size$/, ["style:type:baseFontSize", "style:smallPrint:phoneMinTextSize"]],
  [/^line (spacing|height|gap)$|^space between lines$/, ["style:type:lineHeight"]],
  [/^(square|portrait|landscape|tall|wide|round)?\s?(products? )?(photos?|images?|pictures?) (shape|proportions?|ratio|square|cropped|crop|cut off|cut)$|^(square|portrait|landscape|tall|wide) (products? )?(photos?|images?|pictures?)$|^crop (photos?|images?|pictures?)$/, ["style:products:imageAspectRatio"]],
  [/^(number |how many |more |fewer |less )?(products?|books?|items?|cards?|columns?) (many )?(per |each |across )?(row|line|across|columns?)$|^(more|fewer|number) columns?$|^columns$/, ["style:products:productColumnsDesktop", "style:products:productColumnsMobile"]],
  [/^(big(ger)?|larger?|small(er)?) (products? )?(photos?|images?|pictures?)$|^products? (photos?|images?|pictures?) (size|big(ger)?|larger?|small(er)?)$/, ["style:products:productColumnsDesktop", "style:productPage:productImageMaxWidth"]],
  [/^(add |new |create |another )+page$|^page (add|new)$/, ["howto:new-page", "place:nav:pages"]],
  [/^(delete|remove|hide|rename) page$/, ["place:nav:pages"]],
  [/^(about|contact|info|faq|policy|returns?|shipping)( us)? page$/, ["place:nav:pages", "howto:new-page"]],
  [/^(hide|show|not|don t show|only)( section| part)?( on)? (phones?|mobiles?|computers?|desktop)$/, ["howto:hide-on-phone"]],
  [/^undo$/, ["action:undo", "place:action:history"]],
  [/^(delete|remove|hide|move|copy|duplicate) (section|part|block)$/, ["howto:section-tools", "place:nav:parts"]],
  [/^(browser |tab )*(tab |browser )?icon$|^favicon$/, ["style:logo:faviconUrl"]],
  [/^(whatsapp|tiktok|pinterest|youtube link|facebook|threads)( link| icon)?$/, ["place:footer:social"]],
  [/^round(ed)? corners?$|^square corners?$|^sharp corners?$|^corners?$/, ["style:tokens:siteCorners"]],
  [/^(open|opening|shop|store) (hours|times)$|^hours$/, ["style:footer:showFooterHours"]],
  [/^(sort|order|arrange|reorder|product|move) (of )?(the )?(products?|books?|items?|order|sort)( order)?$|^(product|book|item) order$/, ["style-list:catalog:order"]],
  [/^(hide|show|no|without) prices?$/, ["style:products:showPriceOnHover"]],
  [/^(hamburger|burger|mobile|phone)( menu| navigation| icon)?$|^menu (on )?(phone|mobile)s?$/, ["style-list:header:phoneMenu"]],
  [/^(round(ed)?|pill|square|sharp) buttons?$|^buttons? (shape|corners?|round(ed)?|radius)$/, ["style:buttons:buttonRadius"]],
  [/^(too much |too little |more |less |empty |extra |white ?)?(space|spacing|gaps?|white ?space)( between (sections?|parts?))?$/, ["style:layout:sectionGap"]],
  [/^(make )?(text |words? |letters? )?(bold(er)?|thick(er)?)( text| words?| letters?)?$/, ["style:type:bodyWeight"]],
  [/^(related|similar|recommended|other) (products?|books?|items?)$|^(you )?(may )?also like$/, ["copy:relatedHeading", "style:productPage:relatedByArtist"]],
  [/^(sale|promo|promotion|offer|message|notice) (banner|bar|strip)$/, ["place:header:announcement"]],
  [/^(add|remove|delete|hide|new) (a )?(menu|header|navigation) (link|item|page)s?$|^(add|remove|delete) (link|item|page) (to |from |in )?menu$/, ["place:header:links"]],
  [/^instagram (feed|photos?|posts?)$/, ["place:footer:social"]],
  [/^signup (box|form)$|^email signup$|^mailing list$/, ["place:footer:signup"]],
];

/** The settings, places or pages that answer it, when what was typed is one of the things owners ask for. */
export function knownAnswers(index: SearchEntry[], query: string): SearchEntry[] {
  const typed = normalizeSearchText(query), words = planQuery([], query).words.join(" ");
  const ids = ANSWERS.find(([re]) => re.test(words) || re.test(typed))?.[1] || [];
  return ids.flatMap(id => index.find(e => e.id === id) || []);
}
export const ANSWER_IDS = [...new Set(ANSWERS.flatMap(([, ids]) => ids))];
