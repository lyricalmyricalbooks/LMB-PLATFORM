// What a part of the page is called in the owner's words (page fills the screen, 23 December 2026). The list of parts,
// a picked part's panel and its bar on the page use these; "Add a part" keeps the design's own name, which says how it looks.
const NAMES: Record<string, string> = {
  HeroSection: "Opening", PhotoOpeningSection: "Opening", SplitOpeningSection: "Opening", ProductCoverCarouselSection: "Opening",
  VideoHeroSection: "Opening video", ImageBannerSection: "Photo banner", BigIntroSection: "Introduction", StoryOrbitSection: "Story",
  FeatureGridSection: "Highlights", ImageWithTextSection: "Photo and words", RichTextSection: "Words", TextContentSection: "Words",
  MulticolumnSection: "Columns", RowSection: "Columns", CompositionSection: "Free layout",
  ProductShowcaseGridSection: "Products", ProductGridHeaderSection: "Products", FeaturedCollectionSection: "Products", EphemeraRowSection: "Small products",
  FeaturedProductSection: "One product", CollectionListSection: "Categories",
  TestimonialsSection: "Kind words", FAQSection: "Questions", CollapsibleSection: "Fold-out rows",
  NewsletterSection: "Email sign-up", ContactFormSection: "Contact form", LogoListSection: "Logos", StatsCounterSection: "Numbers",
  PricingTableSection: "Prices", GallerySection: "Photos", ImageCollageSection: "Photos", MarqueeSection: "Moving words", LaunchSection: "Next launch",
  PromoStripSection: "Message strip", BlogPostsSection: "Blog posts", PraiseQuotesSection: "Press quotes", ShoppablePhotoSection: "Shop the photo",
  ServiceMenuSection: "Prices", BookTimeSection: "Book a time", BookingTeamSection: "Your team", BookingHoursSection: "Hours and place", BookCallSection: "Book button",
};
export const partName = (type: string, fallback = "Section"): string => NAMES[type] || fallback;

// A layout's name under its picture. Named layouts ("Photo on top") keep theirs; these are the plain ones.
const LAYOUTS: Record<string, string> = {
  HeroSection: "Words over a photo", ImageBannerSection: "Photo banner", VideoHeroSection: "Video, centred", SlideshowSection: "Slideshow, centred", "VideoHeroSection~photo": "Video", "SlideshowSection~photo": "Slideshow", SplitOpeningSection: "Photo beside words", PhotoOpeningSection: "Full photo, big words",
  ProductGridHeaderSection: "Heading and grid", ProductShowcaseGridSection: "Cards", ProductCoverCarouselSection: "Carousel", FeaturedProductSection: "One product", FeaturedCollectionSection: "One category",
  BookSpotlightSection: "One, up close", CollectionListSection: "Categories", StaffNotesTableSection: "List with notes", PricingTableSection: "Price table", ShoppablePhotoSection: "Shop the photo", LookbookSection: "Lookbook", BuildBoxSection: "Build a box",
  TextContentSection: "Plain words", RichTextSection: "Words", ImageWithTextSection: "Photo and words", BigIntroSection: "Big introduction", FeatureDuoSection: "Two colour blocks", StoryOrbitSection: "Big letter",
  MulticolumnSection: "Columns", FeatureGridSection: "Highlights", FAQSection: "Questions", CollapsibleSection: "Fold-out rows", BlogPostsSection: "Blog posts",
  GallerySection: "Photo grid", ImageCollageSection: "Collage", TestimonialsSection: "Kind words", PraiseQuotesSection: "Press quotes", LogoListSection: "Logos", StatsCounterSection: "Numbers",
  MarqueeSection: "Moving words", PromoStripSection: "Message strip", EphemeraRowSection: "Small products", NewsletterSection: "Email sign-up", ContactFormSection: "Contact form", LaunchSection: "Photo on the left",
};
export const layoutName = (design: { id: string; type: string; label: string }): string => LAYOUTS[design.id] || design.label;

/** What a part says, in a few words, so two parts of the same kind can be told apart ("Most often bought"). */
export function partSays(settings: any): string {
  for (const key of ["title", "titleOverride", "heading", "headline", "sectionTitle", "text"]) {
    const words = typeof settings?.[key] === "string" ? settings[key].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
    if (words && !words.includes("{{")) return words.length > 48 ? `${words.slice(0, 47).trimEnd()}…` : words;
  }
  return "";
}

const PHOTO_KEYS = ["imageUrl", "sideImageUrl", "bgImageUrl", "posterUrl", "logoUrl"];
/** The first photo a part shows, for its row in the list. */
export function partPhoto(settings: any, blocks: any[] = []): string | null {
  for (const record of [settings, ...(Array.isArray(blocks) ? blocks : [])]) {
    const key = PHOTO_KEYS.find(k => typeof record?.[k] === "string" && record[k].trim());
    if (key) return record[key];
  }
  return null;
}

/** "Your second category": a row without a title that takes the next category in turn (merchandising.ts `withTurns`). */
export function turnSays(sections: any[], index: number): string {
  const takes = (s: any) => s?.settings?.productSource === "turn" && s.visible !== false;
  if (!takes(sections[index])) return "";
  const at = sections.slice(0, index).filter(takes).length;
  return `Your ${["first", "second", "third", "fourth", "fifth", "sixth"][at] || "next"} category`;
}
