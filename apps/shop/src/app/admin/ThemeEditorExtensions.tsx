import { CHOICE_ART, ChoiceList, ChoicePictures, ChoiceSegments, inSegments } from "./studio/settingChoices";
import { useCatalogWords } from "./shopWords";
import { choicesFit, FieldName } from "./studio/fieldName";
import { useId, useRef, useState } from "react";
import { partOf } from "../features/site/pageParts";
import { MediaLibraryButton, uploadIntoField, useMediaPicker } from "./studio/mediaPicker";
import { SortableList, SortableRow } from "./dndSortable";
import {
  ChevronDown,
  Plus,
  GripVertical,
  Trash2,
  Image as ImageIcon,
} from "lucide-react";
import RichTextEditor from "../components/RichTextEditor";
import { uploadErrorMessage } from "./studio/mediaUpload";
import { PHOTO_RATIO_OPTIONS } from "../features/site/photoShapes";
import { IMAGE_FILTER_PRESETS, imageFilterCss, imageObjectPositionFromFocal } from "../components/sectionStyleHelpers";
import { ColourPicker } from "./studio/StudioColour";
import { isPickerKind, LinkPicker, PickerField, useStudioPickerData, type PickerKind } from "./studio/StudioPickers";
import { withOwnFonts } from "./studio/fontFile";

function normalizeHexForColorInput(hex: string): string {
  let clean = (hex || "").trim().toLowerCase();
  if (clean.startsWith("#")) clean = clean.slice(1);
  clean = clean.replace(/[^0-9a-f]/g, "");
  if (clean.length === 3 || clean.length === 4) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  } else if (clean.length === 8) {
    clean = clean.slice(0, 6);
  }
  if (clean.length !== 6) return "#000000";
  return "#" + clean;
}

/**
 * A drop-down whose saved value isn't one of its choices (usually: never set, so the section's own
 * default applies) must not show its first choice as if it were picked: the owner would read the
 * wrong setting and couldn't pick that first choice (no change event). It shows "Automatic" instead.
 */
const UNSET_OPTION_LABEL = "Automatic";
const fieldInputClass = "studio-field-input";
function needsDefaultOption(options: { value: string }[], value: any): boolean {
  return !options.some(o => o.value === String(value ?? ""));
}
function selectValue(options: { value: string }[], value: any): string {
  return needsDefaultOption(options, value) ? "" : String(value ?? "");
}

/**
 * Colour box shared by section, block, Style and colour-scheme fields. An empty value means
 * "not set" (the section or theme default applies), so it must not look like black: its dot is
 * an empty ring and the box says "Automatic".
 */
function ColorField({ label, value, onChange, tidy = false, size = "w-7 h-7" }: {
  label: string; value: any; onChange: (value: string) => void; tidy?: boolean; size?: string;
}) {
  const text = typeof value === "string" ? value : "";
  const unset = !text.trim();
  const [open, setOpen] = useState(false);
  return (
    <div className="studio-row-colour">
    <div className="studio-color-field flex items-center gap-2 border rounded-xl px-2 py-1.5" data-color-unset={unset ? "true" : undefined}>
      <button type="button" className={`${size} studio-color-swatch flex-shrink-0 rounded-lg border relative overflow-hidden`} aria-label={`Choose ${label}`} aria-expanded={open} data-colour-open
        onClick={() => setOpen(o => !o)} data-empty={unset || undefined} style={unset ? undefined : { background: text }} title={unset ? "Not set" : text} />
      <input aria-label={label}
        value={text}
        placeholder="Automatic" title={unset ? "Not set: the website’s own colour shows" : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={tidy ? (e) => {
          // Only tidy things that are meant to be hex ("abc", "#AABBCC", "aabbcc"). Blank must stay
          // blank (= inherit) and non-hex CSS colors (transparent, rgba(), var(--x)) must survive.
          const typed = e.target.value.trim();
          if (/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(typed)) onChange(normalizeHexForColorInput(typed));
        } : undefined}
        className="studio-color-hex flex-1 min-w-0 bg-transparent text-[11px] font-bold uppercase placeholder:normal-case placeholder:font-normal"
      />
    </div>
    {open && <ColourPicker label={label} value={text} onChange={onChange} />}
    </div>
  );
}

export { DEFAULT_COLOR_SCHEMES, type ColorScheme } from "../features/site/colorSchemes";

// ─────────────────────────────────────────────────────────────────────────────
// Section type registry — drives the Add Section library + per-type editor
// ─────────────────────────────────────────────────────────────────────────────

export type SectionTypeMeta = {
  type: string;
  label: string;
  description: string;
  category: "Layout" | "Media" | "Promo" | "Trust" | "Commerce" | "Engagement" | "Advanced";
  defaults: Record<string, any>;
  // List of block kinds (if any). e.g. Slideshow → "slide". Empty = atomic section.
  blockType?: string;
  blockDefaults?: Record<string, any>;
  blockLabel?: string;
  /** Where the section works best (Add section shows it, and offers to add it there). */
  bestIn?: { group?: "headerSections" | "globalSections" | "overlaySections"; template?: string; note: string };
};

export const SECTION_REGISTRY: SectionTypeMeta[] = [
  {
    type: "PageContentSection",
    label: "Page content",
    description: "This page's own title and text (written in Studio › Pages) — move it, restyle it, and add sections around it.",
    category: "Layout",
    defaults: { ownStyle: false, eyebrow: "PAGE", showEyebrow: false, showTitle: true, showBody: true, titleSize: "xl", bodySize: "md", align: "left", maxWidth: "header", showRule: true, ruleWidth: 2, ruleSpacing: 32, textMeasure: "readable" },
  },
  {
    type: "CompositionSection",
    label: "Flexible composition",
    description: "Place words, photos and buttons anywhere on a grid, with a different arrangement for phones if you like.",
    category: "Layout",
    defaults: {
      title: "Flexible composition",
      gridColumns: 12,
      items: [
        { id: "composition-group", type: "group", title: "Content group", children: [
          { id: "composition-heading", type: "text", title: "A flexible story", body: "Build nested editorial layouts without a bespoke section." },
          { id: "composition-button", type: "button", text: "Explore", url: "#shop" },
        ] },
      ],
    },
    blockType: "composition",
    blockDefaults: { type: "text", title: "New block", body: "Add your content." },
    blockLabel: "Content block",
  },
  {
    type: "HeroSection",
    label: "Hero Banner",
    description: "A photo that fills the screen, with a big headline and a button.",
    category: "Layout",
    defaults: {
      title: "NEW HERO",
      subtitle: "Something special",
      ctaText: "EXPLORE",
      overlayOpacity: 0.5,
      align: "center",
    },
  },
  {
    type: "ImageBannerSection",
    label: "Image Banner",
    description: "A wide photo with words and buttons on top of it.",
    category: "Media",
    defaults: {
      eyebrow: "NEW COLLECTION",
      title: "Stories worth keeping",
      body: "Pair a strong image with a concise message and a clear next step.",
      imageUrl: "",
      mobileImageUrl: "",
      imageAlt: "",
      height: "large",
      contentPosition: "center-center",
      textAlign: "center",
      overlayOpacity: 0.4,
      ctaText: "Shop the collection",
      ctaUrl: "#shop",
      secondaryCtaText: "Our story",
      secondaryCtaUrl: "#about",
    },
  },
  {
    type: "FeatureGridSection",
    label: "Feature Grid",
    description: "A few short points side by side, each with an icon or a line of words.",
    category: "Promo",
    defaults: {
      title: "FEATURE HIGHLIGHTS",
      columns: 3,
      items: [
        { title: "Free Shipping", description: "On eligible orders" },
        { title: "Curated Catalogue", description: "Handpicked editions" },
        { title: "Worldwide Delivery", description: "Ships internationally" },
      ],
    },
    blockType: "feature",
    blockDefaults: { title: "New feature", description: "Describe it." },
    blockLabel: "Feature",
  },
  {
    type: "TestimonialsSection",
    label: "Testimonials",
    description: "Kind words from customers, each with their name.",
    category: "Trust",
    defaults: {
      title: "WHAT COLLECTORS SAY",
      items: [
        { quote: "Beautiful curation and packaging.", author: "A. Reader", role: "" },
        { quote: "Always find rare gems here.", author: "N. Collector", role: "" },
      ],
    },
    blockType: "testimonial",
    blockDefaults: { quote: "New testimonial", author: "Customer", role: "" },
    blockLabel: "Quote",
  },
  {
    type: "FAQSection",
    label: "FAQ",
    description: "Questions that open to show their answers.",
    category: "Trust",
    defaults: {
      title: "FREQUENTLY ASKED QUESTIONS",
      showSearch: true,
      items: [
        { question: "Do you ship internationally?", answer: "Yes, we ship worldwide.", group: "Shipping" },
        { question: "How long is delivery?", answer: "Usually 3–7 business days.", group: "Shipping" },
      ],
    },
    blockType: "faq",
    blockDefaults: { question: "New question?", answer: "New answer.", group: "" },
    blockLabel: "FAQ item",
  },
  {
    type: "NewsletterSection",
    label: "Newsletter",
    description: "A box where shoppers leave their email to hear from you.",
    category: "Engagement",
    defaults: {
      title: "STAY IN TOUCH",
      description: "Get our latest news.",
      placeholder: "Email address",
      buttonLabel: "JOIN",
    },
  },
  {
    type: "FollowUsSection",
    label: "Follow us",
    description: "Your social media accounts as icons (from Settings › Your shop › Social media).",
    category: "Engagement",
    defaults: { title: "Follow us", description: "", iconSize: 24, showNames: false, align: "center" },
  },
  {
    type: "TextContentSection",
    label: "Text Content",
    description: "A heading and a paragraph.",
    category: "Layout",
    defaults: { title: "Our story", content: "Add your mission statement or store introduction here." },
  },
  {
    type: "PhotoOpeningSection",
    label: "Full-photo opening",
    description: "One photo across the whole screen with huge capitals, a short line, an underlined link and a caption.",
    category: "Layout",
    defaults: { eyebrow: "NEW SEASON", title: "Your big\nheadline.", body: "Say what makes your shop special.", ctaText: "Explore the collection", ctaUrl: "/collections/all", captionLeft: "Your season", captionRight: "A short caption" },
  },
  {
    type: "BigIntroSection",
    label: "Big introduction",
    description: "A small label, a huge two-line title and a paragraph beside it.",
    category: "Layout",
    defaults: { eyebrow: "LOOK 01", title: "Your\ncollection", body: "Introduce what this season or collection is about in a few lines." },
  },
  {
    type: "FeatureDuoSection",
    label: "Feature and quote",
    description: "A colour block with one product photo and a button, beside a second block with a big quote.",
    category: "Layout",
    defaults: { number: "01", detail: "A short detail about this product", buttonText: "Shop now", buttonUrl: "/collections/all", kicker: "WHAT WE BELIEVE", quote: "A short line that sums up your shop." },
  },
  {
    type: "StoryOrbitSection",
    label: "Story with a big letter",
    description: "A big letter in two circles beside your story, a heading with an accent word and a link.",
    category: "Layout",
    defaults: { eyebrow: "OUR APPROACH", title: "Your story,\ntold", accentWord: "well.", body: "Share who you are and why you started.", ctaText: "Read our story", ctaUrl: "/page/about" },
  },
  {
    type: "SplitOpeningSection",
    label: "Split opening",
    description: "A big headline with an accent word beside one edge-to-edge photo, a caption and an underlined link.",
    category: "Layout",
    defaults: {
      eyebrow: "NEW SEASON",
      title: "Objects of",
      accentWord: "desire.",
      body: "Considered essentials, made in small runs.",
      ctaText: "Explore the collection",
      ctaUrl: "/collections/all",
      layout: "image-right",
    },
  },
  {
    type: "ImageWithTextSection",
    label: "Image with Text",
    description: "A photo beside a heading, words and a button.",
    category: "Layout",
    defaults: {
      eyebrow: "FEATURED",
      title: "About the collection",
      body: "Pair text with an image to give focus to your chosen product or collection.",
      ctaText: "Read more",
      ctaUrl: "#",
      layout: "image-left",
    },
  },
  {
    type: "RichTextSection",
    label: "Rich Text",
    description: "Words you format yourself: headings, lists, links and pictures.",
    category: "Layout",
    defaults: {
      align: "center",
      html: "<h2>Talk to your customers</h2><p>Use this rich text section to share information about your store with your customers.</p>",
    },
  },
  {
    type: "MarqueeSection",
    label: "Scrolling Text",
    description: "A line of words that slides slowly across the page.",
    category: "Promo",
    defaults: {
      text: "Free shipping over $100 · New arrivals weekly · Independent & original",
      separator: "·",
      speed: 20,
      fontSize: 28,
      bold: true,
      uppercase: true,
      background: "",
      color: "",
    },
  },
  {
    type: "MulticolumnSection",
    label: "Multicolumn",
    description: "Columns side by side, each with a picture or icon, words and a link.",
    category: "Layout",
    defaults: {
      title: "Why choose us",
      columns: 3,
      items: [
        { title: "Quality", body: "Crafted with care.", imageUrl: "" },
        { title: "Service", body: "Always responsive.", imageUrl: "" },
        { title: "Story", body: "Independent and original.", imageUrl: "" },
      ],
    },
    blockType: "column",
    blockDefaults: { title: "Column heading", body: "Column body copy.", imageUrl: "", linkText: "", linkUrl: "" },
    blockLabel: "Column",
  },
  {
    type: "SlideshowSection",
    label: "Slideshow",
    description: "Photos that change one after another, each with its own words and button.",
    category: "Media",
    defaults: {
      autoplay: true,
      autoplaySpeed: 5000,
      slides: [
        { title: "Spring drop", subtitle: "Limited editions", ctaText: "Shop now", ctaUrl: "#", imageUrl: "" },
        { title: "Studio favourites", subtitle: "Hand selected", ctaText: "Explore", ctaUrl: "#", imageUrl: "" },
      ],
    },
    blockType: "slide",
    blockDefaults: {
      eyebrow: "",
      title: "New slide",
      subtitle: "",
      ctaText: "",
      ctaUrl: "#",
      imageUrl: "",
      overlayOpacity: 0.4,
      accentColor: "#ffffff",
    },
    blockLabel: "Slide",
  },
  {
    type: "VideoSection",
    label: "Video",
    description: "A video from YouTube or Vimeo, or one you upload.",
    category: "Media",
    defaults: { title: "Watch", videoUrl: "", posterUrl: "" },
  },
  {
    type: "LogoListSection",
    label: "Logo List",
    description: "Logos of the press, shops or partners you work with.",
    category: "Trust",
    defaults: {
      title: "AS SEEN IN",
      items: [
        { logoUrl: "", alt: "Brand A" },
        { logoUrl: "", alt: "Brand B" },
        { logoUrl: "", alt: "Brand C" },
        { logoUrl: "", alt: "Brand D" },
      ],
    },
    blockType: "logo",
    blockDefaults: { logoUrl: "", alt: "Logo" },
    blockLabel: "Logo",
  },
  {
    type: "CollapsibleSection",
    label: "Collapsible Rows",
    description: "Rows that open when clicked, for a size guide, shipping and the like.",
    category: "Layout",
    defaults: {
      title: "Details",
      items: [
        { heading: "Materials", content: "<p>Describe materials.</p>" },
        { heading: "Shipping", content: "<p>Describe shipping.</p>" },
      ],
    },
    blockType: "row",
    blockDefaults: { heading: "New row", content: "" },
    blockLabel: "Row",
  },
  {
    type: "CollectionListSection",
    label: "Collection List",
    description: "A picture for each of your collections, linking to it.",
    category: "Commerce",
    defaults: {
      title: "Shop by collection",
      columns: 3,
      items: [
        { title: "Publications", subtitle: "", imageUrl: "", linkUrl: "/?catalog=true" },
        { title: "Prints", subtitle: "", imageUrl: "", linkUrl: "/?catalog=true" },
        { title: "Editions", subtitle: "", imageUrl: "", linkUrl: "/?catalog=true" },
      ],
    },
    blockType: "tile",
    blockDefaults: { title: "Collection", subtitle: "", imageUrl: "", linkUrl: "#" },
    blockLabel: "Tile",
  },
  {
    type: "FeaturedProductSection",
    label: "Featured Product",
    description: "One product, large, with a button to buy it.",
    category: "Commerce",
    defaults: { eyebrow: "FEATURED", productSlug: "", ctaText: "View product", accentColor: "#A855F7" },
  },
  {
    type: "ProductGridHeaderSection",
    label: "Reference Product Grid",
    description: "A big title over a grid of your products.",
    category: "Commerce",
    defaults: {
      title: "{{shop.name}}",
      navText: "Products · About · Project Submissions · Contact",
      cartLabel: "Cart",
      cartTotalText: "CA$130.00",
      columnsDesktop: 3,
      columnsMobile: 1,
      productLimit: 6,
      imageAspectRatio: "1:1",
      imageFit: "cover",
      focalX: 50,
      focalY: 50,
      gridGap: 18,
      rowGap: 54,
      headerRuleWidth: 4,
      mastheadDesktop: 58,
      mastheadMobile: 38,
      navGap: 40,
      backgroundColor: "#000000",
      textColor: "#ffffff",
      ruleColor: "#B1B1AA",
      titleTransform: "none",
      showPrices: true,
      showBadges: true,
      productSource: "all",
      manualSlugs: "",
    },
  },
  {
    type: "BlogPostsSection",
    label: "Blog Posts",
    description: "Your latest posts as cards: news, announcements and journal entries.",
    category: "Engagement",
    defaults: {
      eyebrow: "JOURNAL",
      title: "Latest notes",
      subtitle: "Share publishing news, behind-the-scenes updates, and reader resources.",
      columns: 3,
      showDates: true,
      showExcerpts: true,
      ctaText: "Read more",
      // Blank: the link takes the theme's own colours (a fixed violet was unreadable on light themes such as Poster).
      accentColor: "",
      // No cards: it lists the shop's own posts (Studio › Pages › New post), newest first, until cards are added here
      // or "What it shows" picks one way (blogSource in SectionComponents.tsx).
      postLimit: 3,
      items: [],
    },
    blockType: "article",
    blockDefaults: { title: "New article", date: "2026-06-27", excerpt: "Write a short article summary.", imageUrl: "", linkUrl: "/page/news" },
    blockLabel: "Article",
  },
  {
    type: "CountdownSection",
    label: "Countdown",
    description: "Days, hours and minutes counting down to a date, with a button.",
    category: "Promo",
    defaults: {
      eyebrow: "LIMITED TIME",
      title: "Sale ends soon",
      subtitle: "",
      targetDate: "",
      ctaText: "Shop the sale",
      ctaUrl: "#",
      accentColor: "#A855F7",
    },
  },
  {
    type: "LaunchSection",
    label: "Next launch",
    description: "The product coming out next: its photo, the time left and Join the list.",
    category: "Promo",
    defaults: { title: "", body: "Leave your email and we'll write when it's out.", layout: "image-left", showCountdown: true, showSignup: true },
  },
  {
    type: "ContactFormSection",
    label: "Contact Form",
    description: "Name, email, message form — messages are emailed to you.",
    category: "Engagement",
    defaults: {
      title: "Get in touch",
      subtitle: "Send us a message and we'll reply soon.",
      buttonLabel: "Send message",
      showPhone: false,
    },
  },
  {
    type: "FormSection",
    label: "Form",
    description: "Your own questions: short or long answers, choices, tick boxes, dates and numbers. Answers arrive in Messages.",
    category: "Engagement",
    defaults: {
      eyebrow: "",
      title: "Tell us a little more",
      subtitle: "We read every answer and reply within two working days.",
      formName: "",
      buttonLabel: "Send",
      showMessage: false,
      items: [
        { label: "What is it about?", kind: "choice", required: "yes", options: "An order\nA custom piece\nWorking together", hint: "" },
        { label: "Tell us more", kind: "long", required: "no", options: "", hint: "" },
      ],
    },
    blockType: "question",
    blockDefaults: { label: "New question", kind: "short", required: "no", options: "", hint: "" },
    blockLabel: "Question",
  },
  {
    type: "BookTimeSection",
    label: "Book a time",
    description: "Your bookable services, each with a button to book it. Shows only while you take bookings.",
    category: "Engagement",
    defaults: {
      eyebrow: "BOOK A TIME",
      title: "Come and see us",
      subtitle: "Pick what you'd like and choose a time that suits you.",
      buttonLabel: "Book",
      allLabel: "See everything you can book",
      maxServices: 3,
      showPrice: true,
      showDescription: true,
      showLength: true,
      showAll: true,
    },
  },
  {
    type: "ServiceMenuSection",
    label: "Price list",
    description: "Every service you take bookings for, with its length, price and a Book button. Shows only while you take bookings.",
    category: "Engagement",
    defaults: {
      eyebrow: "PRICES",
      title: "Services & prices",
      subtitle: "",
      buttonLabel: "Book",
      showLength: true,
      showDescription: true,
      showBook: true,
    },
  },
  {
    type: "BookingTeamSection",
    label: "Your team",
    description: "The people clients can book, what each one does and a button to book with them. Shows once you list people under Bookings › Team & rooms.",
    category: "Engagement",
    defaults: {
      eyebrow: "THE TEAM",
      title: "Meet the team",
      subtitle: "",
      buttonLabel: "Book with {name}",
      showServices: true,
    },
  },
  {
    type: "BookCallSection",
    label: "Big Book button",
    description: "A bold band with one large Book button and your cancel rule under it. Shows only while you take bookings.",
    category: "Engagement",
    defaults: {
      eyebrow: "",
      title: "Ready when you are",
      subtitle: "Pick a time that suits you. It takes a minute.",
      buttonLabel: "Book now",
      showCancelRule: true,
    },
  },
  {
    type: "BookingHoursSection",
    label: "Hours & where to find us",
    description: "Your opening hours from Bookings, today marked, your address with directions and a map, and a Good to know box with your cancel rule.",
    category: "Engagement",
    defaults: {
      eyebrow: "VISIT",
      title: "Hours & where to find us",
      subtitle: "",
      address: "",
      directionsLabel: "Get directions",
      showMap: true,
      goodToKnow: "Good to know",
      showCancelRule: true,
      note: "",
    },
  },
  {
    type: "ClientReviewsSection",
    label: "Client reviews",
    description: "Reviews your clients left after a visit, once you've approved them. Turn on Bookings › Hours & rules › Show reviews on your website first.",
    category: "Engagement",
    defaults: {
      eyebrow: "REVIEWS",
      title: "What clients say",
      subtitle: "",
      maxReviews: 6,
      showService: true,
      showDate: true,
      showReply: true,
      replyLabel: "Our reply",
    },
  },
  {
    type: "MapSection",
    label: "Map",
    description: "A Google map showing your address.",
    category: "Engagement",
    defaults: { title: "Visit us", address: "Brooklyn, NY" },
  },
  {
    type: "GallerySection",
    label: "Image Gallery",
    description: "A grid of photos that open larger when clicked.",
    category: "Media",
    defaults: {
      title: "Gallery",
      columns: 3,
      items: [
        { imageUrl: "", linkUrl: "" },
        { imageUrl: "", linkUrl: "" },
        { imageUrl: "", linkUrl: "" },
      ],
    },
    blockType: "image",
    blockDefaults: { imageUrl: "", linkUrl: "", alt: "" },
    blockLabel: "Image",
  },
  {
    type: "RowSection",
    label: "Row / Columns",
    description: "Pick a column split and fill each column with text, image, button or video.",
    category: "Layout",
    defaults: {
      title: "",
      layout: "50-50",
      gap: 48,
      verticalAlign: "center",
      items: [
        { kind: "text", title: "Tell your story", body: "Combine any blocks side by side — text, images, buttons or video.", buttonText: "", buttonUrl: "#" },
        { kind: "image", imageUrl: "" },
      ],
    },
    blockType: "column",
    blockDefaults: { kind: "text", title: "New column", body: "", imageUrl: "", buttonText: "", buttonUrl: "#", videoUrl: "" },
    blockLabel: "Column",
  },
  {
    type: "CustomHTMLSection",
    label: "Your own code",
    description: "Paste code from another service, such as a booking or sign-up form.",
    category: "Advanced",
    defaults: { html: "<!-- Your custom HTML here -->", fullBleed: false },
  },
  {
    type: "AppBlockSection",
    label: "App block",
    description: "A block from an app you added in Settings › Apps, such as reviews or a size finder.",
    category: "Advanced",
    defaults: { appId: "", eyebrow: "", title: "", subtitle: "", align: "left" },
  },
  {
    type: "VideoHeroSection",
    label: "Video Hero",
    description: "A video that fills the screen, with words on top of it.",
    category: "Media",
    defaults: {
      videoUrl: "",
      overlayOpacity: 40,
      headline: "Our Story",
      subheadline: "Where passion meets craft",
      ctaText: "Shop Now",
      ctaLink: "/collections/all",
      textAlign: "center",
      minHeight: "80vh",
    },
  },
  {
    type: "StatsCounterSection",
    label: "Stats Counter",
    description: "Big numbers that count up, like books sold or years open.",
    category: "Promo",
    defaults: {
      sectionTitle: "By The Numbers",
      backgroundColor: "transparent",
      items: [
        { value: "10,000+", label: "Happy Customers", prefix: "", suffix: "+", description: "and counting" },
        { value: "500", label: "Products", prefix: "", suffix: "+", description: "in our catalog" },
        { value: "50", label: "Countries", prefix: "", suffix: "", description: "worldwide shipping" },
      ],
    },
    blockType: "stat-item",
    blockDefaults: { value: "10,000+", label: "Happy Customers", prefix: "", suffix: "+", description: "and counting" },
    blockLabel: "Stat",
  },
  {
    type: "PricingTableSection",
    label: "Pricing Table",
    description: "Your plans or packages side by side, with prices.",
    category: "Commerce",
    defaults: {
      sectionTitle: "Choose Your Plan",
      sectionSubtitle: "Simple, transparent pricing",
      highlightPlan: "Pro",
      items: [
        { planName: "Starter", price: "$29", period: "/month", description: "Perfect for getting started", features: "Feature one\nFeature two\nFeature three", ctaText: "Get Started", ctaLink: "/", isHighlighted: false },
        { planName: "Pro", price: "$79", period: "/month", description: "For growing businesses", features: "Everything in Starter\nAdvanced analytics\nPriority support", ctaText: "Get Started", ctaLink: "/", isHighlighted: true },
        { planName: "Enterprise", price: "$199", period: "/month", description: "For large teams", features: "Everything in Pro\nCustom integrations\nDedicated account manager", ctaText: "Contact Us", ctaLink: "/", isHighlighted: false },
      ],
    },
    blockType: "pricing-plan",
    blockDefaults: { planName: "Starter", price: "$29", period: "/month", description: "Perfect for getting started", features: "Feature one\nFeature two\nFeature three", ctaText: "Get Started", ctaLink: "/", isHighlighted: false },
    blockLabel: "Plan",
  },
  {
    type: "ProductCoverCarouselSection",
    label: "Cover Carousel Hero",
    description: "A full-screen opening that shows your covers one after another, with your shop's name over them.",
    category: "Commerce",
    defaults: {
      title: "{{shop.name}}",
      tagline: "An independent press for new writing and well-made books.",
      titleItalic: true,
      productSource: "all",
      manualSlugs: "",
      productLimit: 12,
      autoplayMs: 4000,
      showDots: true,
      scrimOpacity: 0.55,
      colorOverlay: "#A855F7",
      colorOverlayOpacity: 0.3,
      colorOverlayBlend: true,
      grainOpacity: 0.45,
      height: "punk",
      ctaText: "",
      ctaUrl: "",
    },
  },
  {
    type: "ProductShowcaseGridSection",
    label: "Showcase Product Grid",
    description: "Your books in a grid with their category, a quick Add button and a soft grain over the covers.",
    category: "Commerce",
    defaults: {
      title: "Recent Releases",
      eyebrow: "",
      productSource: "all",
      manualSlugs: "",
      productLimit: 12,
      columnsDesktop: 3,
      columnsMobile: 1,
      imageAspectRatio: "4:5",
      showCategoryTag: true,
      showQuickAdd: true,
      showFormatLine: true,
      showPrices: true,
      overlayColor: "#A855F7",
      overlayOpacity: 0.22,
      overlayBlend: true,
      grainOpacity: 0.35,
      tagBg: "rgba(0,0,0,0.7)",
      tagText: "",
    },
  },
  {
    type: "StaffNotesTableSection",
    label: "Staff Notes Table",
    description: "A list of books, each with a short note from you, linking to its page.",
    category: "Commerce",
    defaults: {
      title: "Staff Notes",
      backgroundColor: "",
      showCategory: true,
      showFormat: true,
      colTitleLabel: "TITLE",
      colCategoryLabel: "CATEGORY",
      colFormatLabel: "FORMAT",
      colNoteLabel: "NOTE",
      fallbackLimit: 8,
      items: [],
    },
    blockType: "note-row",
    blockDefaults: { slug: "", note: "" },
    blockLabel: "Book note",
  },
  {
    type: "ShoppablePhotoSection",
    label: "Shoppable photo",
    description: "A big photo with dots on the products in it. Each dot opens a small card with Add to bag.",
    category: "Commerce",
    defaults: {
      title: "Shop the look",
      body: "",
      imageUrl: "",
      imageAlt: "",
      layout: "words-above",
      aspect: "landscape",
      addText: "Add to bag",
      addedText: "Added to your bag",
      soldOutText: "Sold out",
      viewText: "View",
      closeText: "Close",
      showPrices: true,
      items: [
        { productSlug: "", x: 32, y: 46 },
        { productSlug: "", x: 66, y: 62 },
      ],
    },
    blockType: "dot",
    blockDefaults: { productSlug: "", x: 50, y: 50 },
    blockLabel: "Dot",
  },
  {
    type: "BuildBoxSection",
    label: "Build a box",
    description: "Numbered steps, each a row of products from one category with Add to box. Picks go into the bag; the last step is checkout.",
    category: "Commerce",
    defaults: {
      title: "Build a box",
      body: "Three steps, and it arrives tomorrow morning.",
      stepsLabel: "Steps",
      lastStepLabel: "Choose a morning",
      lastStepShort: "Morning",
      columns: 3,
      boxTitle: "Your box",
      imageUrl: "",
      imageAlt: "",
      emptyText: "Nothing in your box yet.",
      totalLabel: "So far",
      soFarText: "so far",
      nextText: "Next: choose a morning",
      note: "You choose delivery or pick-up, and the morning, at checkout.",
      addText: "Add to box",
      removeText: "Remove",
      inBoxText: "In your box",
      viewText: "Choose",
      soldOutText: "Sold out",
      failedText: "That couldn’t be added. Try again in a moment.",
      showPrices: true,
      showDescriptions: true,
      items: [
        { label: "Pick your first things", shortLabel: "First", title: "1. Pick your first things", body: "", productCategory: "", productSort: "", productLimit: 3 },
        { label: "Add a few more", shortLabel: "More", title: "2. Add a few more", body: "", productCategory: "", productSort: "", productLimit: 4 },
      ],
    },
    blockType: "step",
    blockDefaults: { label: "A new step", shortLabel: "", title: "", body: "", productCategory: "", productSort: "", productLimit: 4, columns: "" },
    blockLabel: "Step",
  },
  {
    type: "LookbookSection",
    label: "Lookbook",
    description: "Several shoppable photos in a row or a slider, each with dots on the products in it.",
    category: "Commerce",
    defaults: {
      title: "The lookbook",
      body: "",
      layout: "row",
      columns: 3,
      aspect: "portrait",
      addText: "Add to bag",
      addedText: "Added to your bag",
      soldOutText: "Sold out",
      viewText: "View",
      closeText: "Close",
      showPrices: true,
      items: [
        { imageUrl: "", imageAlt: "", caption: "", productSlug: "", x: 45, y: 45 },
        { imageUrl: "", imageAlt: "", caption: "", productSlug: "", x: 55, y: 55 },
        { imageUrl: "", imageAlt: "", caption: "", productSlug: "", x: 45, y: 60 },
      ],
    },
    blockType: "look",
    blockDefaults: { imageUrl: "", imageAlt: "", caption: "", productSlug: "", x: 50, y: 50, secondProductSlug: "", secondX: 65, secondY: 70 },
    blockLabel: "Look",
  },
  {
    type: "EphemeraRowSection",
    label: "Ephemera Row",
    description: "A decorative row of small printed things: a book spine, a wax seal, a ribbon and more.",
    category: "Layout",
    defaults: {
      align: "center",
      gap: 24,
      items: [
        { kind: "spine", label: "{{shop.name}}", color: "#A855F7", rotation: -2 },
        { kind: "negative", label: "", color: "#d97706", rotation: 1 },
        { kind: "seal", label: "★", color: "#9a2c3c", rotation: -3 },
        { kind: "ribbon", label: "", color: "#A855F7", rotation: 2 },
        { kind: "sticker", label: "ISBN 978-1-00-000000-0", color: "#f3f1ee", rotation: -4 },
      ],
    },
    blockType: "object",
    blockDefaults: { kind: "spine", label: "", color: "#A855F7", rotation: -3 },
    blockLabel: "Ephemera object",
  },
  // ── Studio 2.6 section library ──
  {
    type: "FeaturedCollectionSection",
    label: "Featured collection",
    description: "Books from one shop category with a “View all” link to that collection.",
    category: "Commerce",
    defaults: { eyebrow: "", title: "From the collection", productCategory: "", productSort: "", productLimit: 4, columnsDesktop: 4, columnsMobile: 2, showPrices: true, viewAllText: "View all", align: "left" },
  },
  {
    type: "BookSpotlightSection",
    label: "Book spotlight",
    description: "One book, large: cover, a line of praise, price and a button. On a book page it can show that book.",
    category: "Commerce",
    defaults: { eyebrow: "Spotlight", productSlug: "", quote: "", quoteSource: "", showDescription: true, showPrice: true, ctaText: "View the book", imagePosition: "left" },
  },
  {
    type: "PraiseQuotesSection",
    label: "Praise & press quotes",
    description: "Reviews and blurbs from the press or other writers, each with its source.",
    category: "Trust",
    defaults: { eyebrow: "", title: "Praise", layout: "stacked", quoteSize: "lg", align: "center", items: [] },
    blockType: "quote",
    blockDefaults: { quote: "A quote about the book.", source: "Name", publication: "", linkUrl: "" },
    blockLabel: "Quote",
  },
  {
    type: "TeamSection",
    label: "Team",
    description: "The people behind the shop, each with a photo, what they do and a few words.",
    category: "Trust",
    defaults: { eyebrow: "", title: "Meet the team", subtitle: "", columns: 3, photoShape: "tall", showPhotos: true, align: "left", items: [] },
    blockType: "member",
    blockDefaults: { name: "Name", role: "What they do", bio: "", imageUrl: "", alt: "", linkText: "", linkUrl: "" },
    blockLabel: "Person",
  },
  {
    type: "StockistsSection",
    label: "Where to find us",
    description: "Shops, markets and places that sell your things, grouped by region, each with its address and a link.",
    category: "Trust",
    defaults: { eyebrow: "", title: "Where to find us", subtitle: "", layout: "grid", align: "left", items: [] },
    blockType: "stockist",
    blockDefaults: { name: "Shop name", region: "", address: "", town: "", note: "", linkUrl: "" },
    blockLabel: "Place",
  },
  {
    type: "TableSection",
    label: "Table",
    description: "Sizes, prices or opening times in rows and columns.",
    category: "Layout",
    defaults: { title: "", columns: 3, h1: "", h2: "", h3: "", look: "lines", boldFirst: true, note: "", align: "left", items: [] },
    blockType: "row",
    blockDefaults: { c1: "New row", c2: "", c3: "" },
    blockLabel: "Row",
  },
  {
    type: "ImageCollageSection",
    label: "Image collage",
    description: "Three to five pictures arranged as a mosaic, a staggered row or a strip, with optional captions.",
    category: "Media",
    defaults: { title: "", layout: "mosaic", gap: 12, showCaptions: true, items: [] },
    blockType: "image",
    blockDefaults: { imageUrl: "", alt: "", caption: "", linkUrl: "" },
    blockLabel: "Picture",
  },
  {
    type: "PromoStripSection",
    label: "Promo strip",
    description: "A slim line of text with a link — made for the space under the header on every page.",
    category: "Promo",
    defaults: { text: "New releases every month", linkText: "Shop now", linkUrl: "", align: "center", size: "sm" },
    bestIn: { group: "headerSections", note: "Best under the header (every page)" },
  },
  {
    type: "NewsletterPopupSection",
    label: "Newsletter sign-up (pop-up)",
    description: "A picture, a short invitation and an email box that really signs people up — made for the Pop-up group.",
    category: "Engagement",
    defaults: { imageUrl: "", imageAlt: "", eyebrow: "Newsletter", title: "Stay in touch", description: "New books, events and the occasional discount.", placeholder: "Your email", buttonLabel: "Sign up", successMessage: "Almost there — check your inbox and confirm your email to join the list.", errorMessage: "Please check your email address and try again.", smallPrint: "No spam. Unsubscribe any time." },
    bestIn: { group: "overlaySections", note: "Best in the Pop-up group" },
  },
  {
    type: "StickyAddToBagSection",
    label: "Sticky add-to-bag bar",
    description: "On a book page, a bar with the book and an Add to bag button that stays at the bottom of the screen once the buy box scrolls away.",
    category: "Commerce",
    defaults: { ctaText: "Add to bag", optionsText: "Choose options", soldOutText: "Sold out", addedText: "Added to your bag", showPrice: true, showOnPhonesOnly: false },
    bestIn: { template: "productPage", note: "Book pages only" },
  },
];

export function getSectionMeta(type: string): SectionTypeMeta | undefined {
  const own = SECTION_REGISTRY.find((s) => s.type === type);
  if (own) return own;
  // A page's built-in part (features/site/pageParts.ts): it has a name in lists and notes, but is never added by hand.
  const part = partOf(type);
  return part && { type: part.type, label: part.label, description: part.hint, category: "Commerce", defaults: {} };
}

// ─────────────────────────────────────────────────────────────────────────────
// Block fields — the editable fields of blocks in sections with `items` / `slides` arrays
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Picker kinds (Studio 2.0 › 2.3, `studio/StudioPickers.tsx`). Each stores the same string a
 * plain text field held before, so saved designs render unchanged:
 * `link` an href ("/page/about", "https://…"), `book` a storefront book slug, `books` comma-separated
 * slugs, `category` a shop category name, `page` a custom page slug, `video` a video URL,
 * `font` a Google Fonts family. `empty` = what a blank value means (shown in the picker).
 */
export type PickerFieldSchema = { key: string; label: string; kind: PickerKind; empty?: string };

/** A row field of a `list` block field; `link` rows get the link picker. */
type ListItemField = { key: string; label: string; kind?: "text" | "link" };

type BlockField =
  | { key: string; label: string; kind: "text" }
  | { key: string; label: string; kind: "textarea"; rows?: number }
  | { key: string; label: string; kind: "image" }
  | { key: string; label: string; kind: "html" }
  | { key: string; label: string; kind: "color" }
  | { key: string; label: string; kind: "number"; min?: number; max?: number; step?: number }
  | { key: string; label: string; kind: "select"; options: { value: string; label: string }[] }
  | { key: string; label: string; kind: "list"; itemLabel?: string; itemFields?: ListItemField[] }
  | PickerFieldSchema;

const BOOK_SORT_OPTIONS = [
  { value: "", label: "Shop order (as in the catalog)" },
  { value: "picked", label: "The order I picked them" },
  { value: "newest", label: "Newest first" },
  { value: "title", label: "Title A–Z" },
  { value: "priceLow", label: "Price, low to high" },
  { value: "priceHigh", label: "Price, high to low" },
];

const BLOCK_FIELDS: Record<string, BlockField[]> = {
  CompositionSection: [
    { key: "type", label: "Block type", kind: "select", options: [
      { value: "group", label: "Group / container" }, { value: "text", label: "Text" },
      { value: "image", label: "Image" }, { value: "button", label: "Button" },
    ] },
    { key: "title", label: "Heading", kind: "text" },
    { key: "body", label: "Text", kind: "textarea", rows: 4 },
    { key: "imageUrl", label: "Image", kind: "image" },
    { key: "alt", label: "Image description", kind: "text" },
    { key: "text", label: "Button label", kind: "text" },
    { key: "url", label: "Link", kind: "link" },
  ],
  HeroSection: [],
  FeatureGridSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "description", label: "Description", kind: "textarea", rows: 2 },
    { key: "icon", label: "Icon (emoji or symbol)", kind: "text" },
  ],
  TestimonialsSection: [
    { key: "quote", label: "Quote", kind: "textarea", rows: 3 },
    { key: "author", label: "Author", kind: "text" },
    { key: "role", label: "Role / company", kind: "text" },
  ],
  FAQSection: [
    { key: "question", label: "Question", kind: "text" },
    { key: "answer", label: "Answer", kind: "textarea", rows: 3 },
    { key: "group", label: "Topic (questions with the same topic sit together)", kind: "text" },
  ],
  MulticolumnSection: [
    { key: "imageUrl", label: "Image", kind: "image" },
    { key: "imageAlt", label: "Image description", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "body", label: "Text", kind: "textarea", rows: 3 },
    { key: "eyebrow", label: "Small label above the title (split cards)", kind: "text" },
    { key: "linkText", label: "Link label", kind: "text" },
    { key: "linkUrl", label: "Link", kind: "link" },
    { key: "links", label: "Links", kind: "list", itemLabel: "Link", itemFields: [{ key: "text", label: "Label" }, { key: "url", label: "Link", kind: "link" }] },
  ],
  SlideshowSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Headline", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaUrl", label: "Button goes to", kind: "link" },
    { key: "imageUrl", label: "Background image", kind: "image" },
    { key: "overlayOpacity", label: "Overlay (0–1)", kind: "number", min: 0, max: 1, step: 0.05 },
    { key: "accentColor", label: "Accent", kind: "color" },
  ],
  LogoListSection: [
    { key: "logoUrl", label: "Logo image", kind: "image" },
    { key: "alt", label: "Alt text / fallback", kind: "text" },
  ],
  CollapsibleSection: [
    { key: "heading", label: "Heading", kind: "text" },
    { key: "content", label: "Content (HTML)", kind: "html" },
  ],
  CollectionListSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
    { key: "imageUrl", label: "Image", kind: "image" },
    { key: "linkUrl", label: "Link", kind: "link" },
  ],

  BlogPostsSection: [
    { key: "imageUrl", label: "Card image", kind: "image" },
    { key: "title", label: "Title", kind: "text" },
    { key: "date", label: "Date", kind: "text" },
    { key: "excerpt", label: "Excerpt", kind: "textarea", rows: 3 },
    { key: "linkUrl", label: "Link", kind: "link" },
    { key: "tag", label: "Tag / category", kind: "text" },
  ],
  GallerySection: [
    { key: "imageUrl", label: "Image", kind: "image" },
    { key: "linkUrl", label: "Link", kind: "link" },
    { key: "alt", label: "Alt text", kind: "text" },
    { key: "caption", label: "Caption (portfolio)", kind: "text" },
    { key: "meta", label: "Small line beside the caption, like place and year (portfolio)", kind: "text" },
    { key: "group", label: "Group for the filter buttons (portfolio)", kind: "text" },
  ],
  RowSection: [
    {
      key: "kind",
      label: "Block type",
      kind: "select",
      options: [
        { value: "text", label: "Text" },
        { value: "image", label: "Image" },
        { value: "button", label: "Button" },
        { value: "video", label: "Video" },
      ],
    },
    { key: "title", label: "Title (text blocks)", kind: "text" },
    { key: "body", label: "Body (text blocks)", kind: "textarea", rows: 3 },
    { key: "imageUrl", label: "Image (image blocks)", kind: "image" },
    { key: "buttonText", label: "Button label", kind: "text" },
    { key: "buttonUrl", label: "Button link", kind: "link" },
    { key: "buttons", label: "Buttons", kind: "list", itemLabel: "Button", itemFields: [{ key: "text", label: "Label" }, { key: "url", label: "Link", kind: "link" }] },
    { key: "videoUrl", label: "Video (video blocks)", kind: "video" },
    { key: "accentColor", label: "Accent", kind: "color" },
  ],
  StatsCounterSection: [
    { key: "value", label: "Value", kind: "text" },
    { key: "label", label: "Label", kind: "text" },
    { key: "prefix", label: "Prefix", kind: "text" },
    { key: "suffix", label: "Suffix", kind: "text" },
    { key: "description", label: "Description", kind: "text" },
  ],
  PricingTableSection: [
    { key: "planName", label: "Plan name", kind: "text" },
    { key: "price", label: "Price", kind: "text" },
    { key: "period", label: "Period", kind: "text" },
    { key: "description", label: "Description", kind: "text" },
    { key: "features", label: "Features", kind: "list", itemLabel: "Feature" },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaLink", label: "Button goes to", kind: "link", empty: "Nothing picked: your shop" },
    { key: "isHighlighted", label: "Highlight this plan", kind: "select", options: [{ value: "false", label: "No" }, { value: "true", label: "Yes" }] },
  ],
  StaffNotesTableSection: [
    { key: "slug", label: "The book", kind: "book" },
    { key: "note", label: "Staff note", kind: "textarea", rows: 2 },
  ],
  ShoppablePhotoSection: [
    { key: "productSlug", label: "The book", kind: "book", empty: "Blank = the next book in the shop" },
    { key: "x", label: "Across the photo (% of its width, or drag the dot on the page)", kind: "number", min: 4, max: 96, step: 1 },
    { key: "y", label: "Down the photo (% of its height, or drag the dot on the page)", kind: "number", min: 4, max: 96, step: 1 },
  ],
  BuildBoxSection: [
    { key: "label", label: "Step name (computer)", kind: "text" },
    { key: "shortLabel", label: "Step name (phone, short)", kind: "text" },
    { key: "title", label: "Heading above its products", kind: "text" },
    { key: "body", label: "Words under the heading", kind: "textarea", rows: 2 },
    { key: "productCategory", label: "Shop category", kind: "category", empty: "Blank = every book" },
    { key: "productSort", label: "Order", kind: "select", options: BOOK_SORT_OPTIONS },
    { key: "productLimit", label: "How many products", kind: "number", min: 1, max: 12, step: 1 },
    { key: "columns", label: "Products per row (computer; blank = the section's)", kind: "number", min: 2, max: 4, step: 1 },
  ],
  LookbookSection: [
    { key: "imageUrl", label: "Photo (blank = the first book's photo)", kind: "image" },
    { key: "imageAlt", label: "Photo description", kind: "text" },
    { key: "caption", label: "Caption", kind: "text" },
    { key: "productSlug", label: "The book", kind: "book", empty: "Blank = the next book in the shop" },
    { key: "x", label: "Its dot, across (%)", kind: "number", min: 4, max: 96, step: 1 },
    { key: "y", label: "Its dot, down (%)", kind: "number", min: 4, max: 96, step: 1 },
    { key: "secondProductSlug", label: "Second book (optional)", kind: "book", empty: "None" },
    { key: "secondX", label: "Second dot, across (%)", kind: "number", min: 4, max: 96, step: 1 },
    { key: "secondY", label: "Second dot, down (%)", kind: "number", min: 4, max: 96, step: 1 },
  ],
  EphemeraRowSection: [
    {
      key: "kind",
      label: "Object",
      kind: "select",
      options: [
        { value: "spine", label: "Book spine" },
        { value: "negative", label: "Film negative" },
        { value: "seal", label: "Wax seal" },
        { value: "ribbon", label: "Ribbon bookmark" },
        { value: "sticker", label: "ISBN sticker" },
      ],
    },
    { key: "label", label: "Label text", kind: "text" },
    { key: "color", label: "Color", kind: "color" },
    { key: "rotation", label: "Rotation (deg)", kind: "number", min: -12, max: 12, step: 1 },
  ],
  PraiseQuotesSection: [
    { key: "quote", label: "Quote", kind: "textarea", rows: 3 },
    { key: "source", label: "Who said it", kind: "text" },
    { key: "publication", label: "Publication or title (optional)", kind: "text" },
    { key: "linkUrl", label: "Link to the review (optional)", kind: "link" },
  ],
  TeamSection: [
    { key: "name", label: "Name", kind: "text" },
    { key: "role", label: "What they do", kind: "text" },
    { key: "bio", label: "A few words (optional)", kind: "textarea", rows: 3 },
    { key: "imageUrl", label: "Photo", kind: "image" },
    { key: "alt", label: "Photo description (for screen readers)", kind: "text" },
    { key: "linkText", label: "Link words (optional)", kind: "text" },
    { key: "linkUrl", label: "Link (optional)", kind: "link" },
  ],
  FormSection: [
    { key: "label", label: "Question", kind: "text" },
    { key: "kind", label: "Kind of answer", kind: "select", options: [
      { value: "short", label: "Short answer" }, { value: "long", label: "Long answer" },
      { value: "choice", label: "Pick one" }, { value: "choices", label: "Pick any" },
      { value: "tick", label: "Tick box (yes)" }, { value: "date", label: "Date" }, { value: "number", label: "Number" },
    ] },
    { key: "options", label: "Choices, one per line (Pick one, Pick any; Other is added last)", kind: "textarea", rows: 4 },
    { key: "required", label: "Must be answered", kind: "select", options: [{ value: "no", label: "No" }, { value: "yes", label: "Yes" }] },
    { key: "hint", label: "Help line under the question (optional)", kind: "text" },
  ],
  TableSection: ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"].map((name, i) => ({ key: `c${i + 1}`, label: `${name} column`, kind: "text" as const })),
  StockistsSection: [
    { key: "name", label: "Name of the place", kind: "text" },
    { key: "region", label: "Region (optional, places are grouped by it)", kind: "text" },
    { key: "address", label: "Street address (optional)", kind: "text" },
    { key: "town", label: "Town or city", kind: "text" },
    { key: "note", label: "Note (optional)", kind: "text" },
    { key: "linkUrl", label: "Link (optional)", kind: "link" },
  ],
  ImageCollageSection: [
    { key: "imageUrl", label: "Picture", kind: "image" },
    { key: "alt", label: "Picture description (for screen readers)", kind: "text" },
    { key: "caption", label: "Caption (optional)", kind: "text" },
    { key: "linkUrl", label: "Link (optional)", kind: "link" },
    { key: "linkText", label: "Link words (joined, words under the photo)", kind: "text" },
    { key: "title", label: "Words on the picture (tiles, joined)", kind: "textarea" },
    { key: "size", label: "Tile size (tiles)", kind: "select", options: [{ value: "", label: "Small" }, { value: "wide", label: "Wide" }, { value: "tall", label: "Tall" }, { value: "big", label: "Big" }] },
    { key: "tileColor", label: "Tile colour, when it has no picture (tiles)", kind: "color" },
    { key: "tileTextColor", label: "Colour of its words (tiles, joined)", kind: "color" },
  ],
};

export function getBlockFields(sectionType: string): BlockField[] {
  return BLOCK_FIELDS[sectionType] || [];
}

// Keys on settings where blocks live, per section type
const BLOCKS_KEY: Record<string, string> = {
  SlideshowSection: "slides",
  // everything else uses "items"
};

export function getBlocksKey(sectionType: string): string {
  return BLOCKS_KEY[sectionType] || "items";
}

// ─────────────────────────────────────────────────────────────────────────────
// Image style controls — focal point, object-fit, filter preset, color overlay,
// hover zoom. Shared by both the section-level and block-level `kind: "image"`
// field renderers below. Reads/writes companion keys named `${fieldKey}__suffix`
// (see sectionStyleHelpers.ts) on whatever `record` object the caller owns
// (section settings or a single block) via `onPatch`, leaving the field's own
// URL string value/onChange untouched.
// ─────────────────────────────────────────────────────────────────────────────

function ImageStyleControls({
  fieldKey,
  record,
  onPatch,
  imageUrl,
}: {
  fieldKey: string;
  record: any;
  onPatch: (patch: Record<string, any>) => void;
  imageUrl?: string;
}) {
  const [open, setOpen] = useState(false);
  const dragRef = useRef<HTMLDivElement>(null);
  const activePointerRef = useRef<number | null>(null);
  const idPrefix = useId();
  const panelId = `${idPrefix}-panel`;
  const fitId = `${idPrefix}-fit`;
  const filterId = `${idPrefix}-filter`;
  const overlayColorId = `${idPrefix}-overlay-color`;
  const overlayOpacityId = `${idPrefix}-overlay-opacity`;
  const zoomId = `${idPrefix}-zoom`;
  const hoverZoomId = `${idPrefix}-hover-zoom`;

  const k = (suffix: string) => `${fieldKey}__${suffix}`;
  const fit = record?.[k("fit")] || "cover";
  const focalX = record?.[k("focalX")] ?? 50;
  const focalY = record?.[k("focalY")] ?? 50;
  const filter = record?.[k("filter")] || "none";
  const overlayColor = record?.[k("overlayColor")] || "";
  const overlayOpacity = record?.[k("overlayOpacity")] ?? 0;
  const hoverZoom = !!record?.[k("hoverZoom")];
  const zoom = Math.max(100, Number(record?.[k("zoom")]) || 100);
  const roundedX = Math.round(focalX);
  const roundedY = Math.round(focalY);

  const clampPct = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

  const setFocalFromEvent = (clientX: number, clientY: number) => {
    const el = dragRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = clampPct(((clientX - rect.left) / rect.width) * 100);
    const y = clampPct(((clientY - rect.top) / rect.height) * 100);
    onPatch({ [k("focalX")]: x, [k("focalY")]: y });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setFocalFromEvent(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const captured = e.currentTarget.hasPointerCapture?.(e.pointerId) || activePointerRef.current === e.pointerId;
    if (!captured) return;
    setFocalFromEvent(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current === e.pointerId) activePointerRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  const handleFocalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 1 : 5;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onPatch({ [k("focalX")]: clampPct(focalX - step), [k("focalY")]: roundedY });
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onPatch({ [k("focalX")]: clampPct(focalX + step), [k("focalY")]: roundedY });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onPatch({ [k("focalX")]: roundedX, [k("focalY")]: clampPct(focalY - step) });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onPatch({ [k("focalX")]: roundedX, [k("focalY")]: clampPct(focalY + step) });
    } else if (e.key === "Home") {
      e.preventDefault();
      onPatch({ [k("focalX")]: 50, [k("focalY")]: 50 });
    }
  };

  return (
    <div className="studio-image-style border rounded-xl overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="studio-image-style-toggle w-full flex items-center justify-between px-3 py-2 transition-colors"
      >
        <span>Image style</span>
        <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={panelId} className="studio-image-style-body p-3 space-y-3">
          {/* Focal point */}
          <div>
            <span className="studio-image-style-label mb-1">
              Focal point
            </span>
            {imageUrl ? (
              <div
                ref={dragRef}
                role="group"
                tabIndex={0}
                aria-label={`Focal point, ${roundedX}% across, ${roundedY}% down. Use arrow keys to move, Home to centre.`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                onKeyDown={handleFocalKeyDown}
                className="studio-focal-pad"
              >
                <img src={imageUrl} className="w-full h-full object-cover pointer-events-none" alt="" draggable={false} />
                <div className="studio-focal-grid" aria-hidden="true" />
                <div
                  className="studio-focal-dot"
                  style={{ left: `${focalX}%`, top: `${focalY}%` }}
                />
              </div>
            ) : (
              <p className="studio-hint">Add an image above to set a focal point.</p>
            )}
            <div className="studio-image-style-coords">
              <span>{roundedX}%, {roundedY}%</span>
              {(roundedX !== 50 || roundedY !== 50) && (
                <button
                  type="button"
                  className="studio-link-button"
                  onClick={() => onPatch({ [k("focalX")]: 50, [k("focalY")]: 50 })}
                >
                  Reset
                </button>
              )}
            </div>
            {imageUrl && (
              <div className="studio-crop-previews" role="group" aria-label="Crop previews">
                {(
                  [
                    { ratio: "phone", label: "Phone" },
                    { ratio: "square", label: "Square" },
                    { ratio: "wide", label: "Wide" },
                  ] as const
                ).map(({ ratio, label }) => {
                  const objectPosition = imageObjectPositionFromFocal(focalX, focalY);
                  const filterCss = imageFilterCss(filter);
                  return (
                    <figure key={ratio} className="studio-crop-tile" data-ratio={ratio}>
                      <div className="studio-crop-frame" data-ratio={ratio}>
                        <img
                          src={imageUrl}
                          alt=""
                          draggable={false}
                          style={{
                            objectFit: fit as React.CSSProperties["objectFit"],
                            objectPosition,
                            filter: filterCss,
                            transform: zoom > 100 ? `scale(${zoom / 100})` : undefined,
                            transformOrigin: objectPosition,
                          }}
                        />
                        {overlayColor && overlayOpacity > 0 && (
                          <span
                            className="studio-crop-overlay"
                            aria-hidden="true"
                            style={{ background: overlayColor, opacity: overlayOpacity }}
                          />
                        )}
                      </div>
                      <figcaption>{label}</figcaption>
                    </figure>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={fitId} className="studio-image-style-label mb-1">Object fit</label>
              <select
                id={fitId}
                value={fit}
                onChange={(e) => onPatch({ [k("fit")]: e.target.value })}
                className={fieldInputClass}
              >
                <option value="cover">Cover</option>
                <option value="contain">Contain</option>
                <option value="fill">Fill</option>
              </select>
            </div>
            <div>
              <label htmlFor={filterId} className="studio-image-style-label mb-1">Filter</label>
              <select
                id={filterId}
                value={filter}
                onChange={(e) => onPatch({ [k("filter")]: e.target.value === "none" ? undefined : e.target.value })}
                className={fieldInputClass}
              >
                {IMAGE_FILTER_PRESETS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={overlayColorId} className="studio-image-style-label mb-1">Color overlay</label>
            <div className="studio-color-field flex items-center gap-2 border rounded-xl px-2 py-1.5 mb-2">
              <div className="studio-color-swatch w-5 h-5 rounded-md border relative overflow-hidden flex-shrink-0" style={{ background: overlayColor || "transparent" }}>
                <input
                  type="color"
                  aria-label="Color overlay swatch"
                  value={overlayColor || "#000000"}
                  onChange={(e) => onPatch({ [k("overlayColor")]: e.target.value })}
                  className="absolute inset-0 opacity-0 cursor-pointer scale-150"
                />
              </div>
              <input
                id={overlayColorId}
                value={overlayColor}
                onChange={(e) => onPatch({ [k("overlayColor")]: e.target.value || undefined })}
                placeholder="none"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="studio-color-hex flex-1 min-w-0"
              />
              {overlayColor && (
                <button type="button" aria-label="Clear overlay colour" title="Clear overlay colour" onClick={() => onPatch({ [k("overlayColor")]: undefined })} className="studio-icon-btn studio-icon-btn-sm"><span aria-hidden="true">✕</span></button>
              )}
            </div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor={overlayOpacityId} className="studio-image-style-label">Overlay opacity</label>
              <output htmlFor={overlayOpacityId} className="studio-row-value">{Math.round(overlayOpacity * 100)}%</output>
            </div>
            <input
              id={overlayOpacityId}
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={overlayOpacity}
              aria-valuetext={`${Math.round(overlayOpacity * 100)}%`}
              onChange={(e) => onPatch({ [k("overlayOpacity")]: Number(e.target.value) })}
              className="studio-row-slider"
              style={{ "--at": `${overlayOpacity * 100}%` } as React.CSSProperties}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor={zoomId} className="studio-image-style-label">How close</label>
              <output htmlFor={zoomId} className="studio-row-value">{zoom}%</output>
            </div>
            <input
              id={zoomId}
              type="range"
              min={100}
              max={300}
              step={5}
              value={zoom}
              aria-label="How close"
              aria-valuetext={`${zoom}%`}
              onChange={(e) => onPatch({ [k("zoom")]: Number(e.target.value) > 100 ? Number(e.target.value) : undefined })}
              className="studio-row-slider"
              style={{ "--at": `${((zoom - 100) / 200) * 100}%` } as React.CSSProperties}
            />
          </div>

          <div className="studio-image-style-row">
            <label htmlFor={hoverZoomId} className="studio-image-style-label">Hover zoom</label>
            <button
              id={hoverZoomId}
              type="button"
              role="switch"
              aria-checked={hoverZoom}
              aria-label="Hover zoom"
              onClick={() => onPatch({ [k("hoverZoom")]: !hoverZoom })}
              className="studio-toggle"
              data-on={hoverZoom || undefined}
            >
              <span className="studio-toggle-thumb" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Normalizes a `kind: "list"` field's stored value. Legacy data (saved before
// this field became a list) is a single "\n"-joined string — fall back to
// splitting it so old content keeps rendering/editing correctly. New data is
// always written as a real array going forward.
//
// When `itemFields` is omitted, behaves exactly as before: returns a plain
// string[] (e.g. pricing table "Features").
//
// When `itemFields` is provided, the field is "structured" — each row is a
// Record<string, string> with one key per itemFields entry. There is no
// meaningful migration from a flat string[]/legacy string for structured
// fields (no prior structured data exists to migrate from), so anything that
// isn't already an array of objects just normalizes to an empty array. Any
// missing keys on an existing row are defensively filled in as "".
function normalizeListFieldValue(value: any): string[];
function normalizeListFieldValue(value: any, itemFields: { key: string; label: string }[]): Record<string, string>[];
function normalizeListFieldValue(
  value: any,
  itemFields?: { key: string; label: string }[]
): string[] | Record<string, string>[] {
  if (itemFields && itemFields.length > 0) {
    if (!Array.isArray(value)) return [];
    return value.map((row) => {
      const safeRow = row && typeof row === "object" ? row : {};
      const out: Record<string, string> = {};
      for (const f of itemFields) out[f.key] = safeRow[f.key] ?? "";
      return out;
    });
  }
  if (Array.isArray(value)) return value;
  return String(value || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Generic nested add/remove/reorder sub-list editor for `kind: "list"` block
 * fields. Reuses the same SortableList/SortableRow primitives as the outer
 * block list above, so drag-to-reorder behaves identically (pointer +
 * keyboard, 5px activation).
 *
 * Two modes, selected by whether `field.itemFields` is set:
 *  - Plain mode (no `itemFields`, e.g. pricing table "Features"): each row is
 *    a single unlabeled text input, value is a plain string[]. Unchanged from
 *    before this field gained structured-row support.
 *  - Structured mode (`itemFields` set, e.g. Multicolumn "Links"): each row
 *    renders one labeled input per itemFields entry, value is a
 *    Record<string, string>[].
 */
export function BlockListFieldEditor({
  field,
  value,
  onChange,
}: {
  field: BlockField & { kind: "list" };
  value: any;
  onChange: (v: any) => void;
}) {
  const itemLabel = field.itemLabel || "item";
  const itemFields = field.itemFields;

  if (itemFields && itemFields.length > 0) {
    const items = normalizeListFieldValue(value, itemFields);
    const hasLink = itemFields.some((f) => f.kind === "link");

    const updateItem = (idx: number, key: string, text: string) => {
      onChange(items.map((it, i) => (i === idx ? { ...it, [key]: text } : it)));
    };

    const removeItem = (idx: number) => {
      onChange(items.filter((_, i) => i !== idx));
    };

    const addItem = () => {
      const blank: Record<string, string> = {};
      for (const f of itemFields) blank[f.key] = "";
      onChange([...items, blank]);
    };

    return (
      <div>
        <label className="studio-image-style-label mb-1.5">
          {field.label}
        </label>

        <SortableList
          items={items}
          getId={(_item, idx) => `${field.key}-${idx}`}
          className="space-y-1.5"
          onReorder={(next) => onChange(next)}
        >
          {items.map((item, idx) => {
            const id = `${field.key}-${idx}`;
            return (
              <SortableRow
                key={id}
                id={id}
                className="flex items-center gap-1.5"
              >
                {({ handleProps }) => (
                  <>
                    <span
                      {...handleProps}
                      aria-label={`Reorder ${itemLabel.toLowerCase()} ${idx + 1}`}
                      className="studio-list-grip"
                    >
                      <GripVertical size={14} aria-hidden="true" />
                    </span>
                    <div className={`flex-1 min-w-0 flex gap-1.5 ${hasLink ? "flex-col items-stretch" : "items-center"}`}>
                      {itemFields.map((f) => f.kind === "link" ? (
                        <LinkPicker
                          key={f.key}
                          label={`${itemLabel} ${idx + 1} · ${f.label}`}
                          value={item[f.key] ?? ""}
                          onChange={(v) => updateItem(idx, f.key, v)}
                        />
                      ) : (
                        <input
                          key={f.key}
                          aria-label={`${itemLabel} ${idx + 1} · ${f.label}`}
                          value={item[f.key] ?? ""}
                          onChange={(e) => updateItem(idx, f.key, e.target.value)}
                          placeholder={f.label}
                          className={`${fieldInputClass} flex-1 min-w-0`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="studio-icon-btn studio-icon-btn-danger flex-shrink-0"
                      aria-label={`Remove ${itemLabel.toLowerCase()} ${idx + 1}`}
                      title={`Remove ${itemLabel.toLowerCase()}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </>
                )}
              </SortableRow>
            );
          })}
        </SortableList>

        <button
          type="button"
          onClick={addItem}
          className="studio-list-add"
        >
          <Plus size={14} aria-hidden="true" />
          Add {itemLabel.toLowerCase()}
        </button>
      </div>
    );
  }

  const items = normalizeListFieldValue(value);

  const updateItem = (idx: number, text: string) => {
    onChange(items.map((it, i) => (i === idx ? text : it)));
  };

  const removeItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  const addItem = () => {
    onChange([...items, ""]);
  };

  return (
    <div>
      <label className="studio-image-style-label mb-1.5">
        {field.label}
      </label>

      <SortableList
        items={items}
        getId={(_item, idx) => `${field.key}-${idx}`}
        className="space-y-1.5"
        onReorder={(next) => onChange(next)}
      >
        {items.map((item, idx) => {
          const id = `${field.key}-${idx}`;
          return (
            <SortableRow
              key={id}
              id={id}
              className="flex items-center gap-1.5"
            >
              {({ handleProps }) => (
                <>
                  <span
                    {...handleProps}
                    aria-label={`Reorder ${itemLabel.toLowerCase()} ${idx + 1}`}
                    className="studio-list-grip"
                  >
                    <GripVertical size={14} aria-hidden="true" />
                  </span>
                  <input
                    aria-label={`${field.label} ${idx + 1}`}
                    value={item}
                    onChange={(e) => updateItem(idx, e.target.value)}
                    placeholder={itemLabel}
                    className={`${fieldInputClass} flex-1 min-w-0`}
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="studio-icon-btn studio-icon-btn-danger flex-shrink-0"
                    aria-label={`Remove ${itemLabel.toLowerCase()} ${idx + 1}`}
                    title={`Remove ${itemLabel.toLowerCase()}`}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </>
              )}
            </SortableRow>
          );
        })}
      </SortableList>

      <button
        type="button"
        onClick={addItem}
        className="studio-list-add"
      >
        <Plus size={14} aria-hidden="true" />
        Add {itemLabel.toLowerCase()}
      </button>
    </div>
  );
}

/** A list of choices; a font setting's list starts with the shop's own fonts (ownFonts.ts). */
function SelectInput({ field, value, onChange }: { field: { key: string; label: string; options: { value: string; label: string }[] }; value: any; onChange: (v: string) => void }) {
  const { ownFonts = [] } = useStudioPickerData(), cw = useCatalogWords();
  const options = withOwnFonts(field.key, cw(field.options), ownFonts);
  const now = selectValue(options, value), unset = needsDefaultOption(options, value), art = CHOICE_ART[field.key];
  const props = { field, options, value: unset ? "\0" : now, onChange };
  if (art) return <>
    <ChoicePictures {...props} />
    {art.few && <ChoiceList {...props} value={now} label={`${field.label}: every choice`} unset={unset ? UNSET_OPTION_LABEL : undefined} />}
  </>;
  if (inSegments(options)) return <ChoiceSegments {...props} />;
  return <ChoiceList {...props} value={now} unset={unset ? UNSET_OPTION_LABEL : undefined} />;
}

export function BlockFieldEditor({
  field,
  value,
  onChange,
  uploadFile,
  block,
  onPatchBlock,
}: {
  field: BlockField;
  value: any;
  onChange: (v: any) => void;
  uploadFile?: (file: File) => Promise<string>;
  // Full block record + a sibling-key patcher, used only by `kind: "image"` for
  // the companion `${field.key}__suffix` image-style keys (focal point,
  // fit, filter, overlay, hover zoom). Optional — omitting them just hides
  // the "Image style" panel, the plain URL field still works.
  block?: any;
  onPatchBlock?: (patch: Record<string, any>) => void;
}) {
  const inputId = useId();
  const labelEl = (
    <FieldName label={field.label} fieldKey={field.key} htmlFor={["text", "textarea", "html", "number"].includes(field.kind) ? inputId : undefined} />
  );

  if (isPickerKind(field.kind)) {
    const picker = field as PickerFieldSchema;
    return <PickerField kind={picker.kind} label={picker.label} value={value} onChange={onChange} emptyText={picker.empty} />;
  }

  if (field.kind === "text") {
    return (
      <div className="studio-row">
        {labelEl}
        <input id={inputId} aria-label={field.label}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className={fieldInputClass}
        />
      </div>
    );
  }

  if (field.kind === "textarea") {
    return (
      <div className="studio-row">
        {labelEl}
        <textarea id={inputId} aria-label={field.label}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          rows={field.rows || 3}
          className={`${fieldInputClass} resize-y`}
        />
      </div>
    );
  }

  if (field.kind === "html") {
    return (
      <div className="studio-row">
        {labelEl}
        <textarea id={inputId} aria-label={field.label}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          className={`${fieldInputClass} resize-y font-mono`}
          placeholder="<p>Your HTML here</p>"
        />
      </div>
    );
  }

  if (field.kind === "color") {
    return (
      <div className="studio-row" data-beside>
        {labelEl}
        <ColorField label={field.label} value={value} onChange={onChange} tidy />
      </div>
    );
  }

  if (field.kind === "number") {
    return (
      <div className="studio-row" data-beside>
        {labelEl}
        <input id={inputId} aria-label={field.label}
          type="number"
          placeholder={UNSET_OPTION_LABEL}
          value={value ?? ""}
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
          className={fieldInputClass}
        />
      </div>
    );
  }

  if (field.kind === "select") return <div className="studio-row" data-beside={!CHOICE_ART[field.key] && choicesFit(field.options) || undefined}>{labelEl}<SelectInput field={field} value={value} onChange={onChange} /></div>;

  return <PhotoField label={field.label} fieldKey={field.key} value={value} record={block} onChange={onChange} onPatch={onPatchBlock} uploadFile={uploadFile} />;
}

// Per-section look & layout settings live in studio/sectionStyleSchema.ts (rendered by StudioInspector).


// ─────────────────────────────────────────────────────────────────────────────
// Universal section editor — drives editing for every type via field schema
// ─────────────────────────────────────────────────────────────────────────────

type SectionFieldSchema =
  | { key: string; label: string; kind: "text" }
  | { key: string; label: string; kind: "textarea"; rows?: number }
  | { key: string; label: string; kind: "image" }
  | { key: string; label: string; kind: "html" }
  | { key: string; label: string; kind: "richtext" }
  | { key: string; label: string; kind: "color" }
  | { key: string; label: string; kind: "number"; min?: number; max?: number; step?: number; suffix?: string }
  | { key: string; label: string; kind: "range"; min: number; max: number; step?: number; suffix?: string }
  | { key: string; label: string; kind: "select"; options: { value: string; label: string }[] }
  /** `defaultValue: true` = the storefront treats an unset value as on, so the switch shows on. */
  | { key: string; label: string; kind: "toggle"; defaultValue?: boolean }
  | { key: string; label: string; kind: "date" }
  | PickerFieldSchema;

/** Which books a catalog section shows (`features/site/merchandising.ts` selectBooks). Missing = "all". */
const BOOK_SOURCE_OPTIONS = [
  { value: "all", label: "All published books" },
  { value: "featured", label: "Featured books" },
  { value: "manual", label: "Books I pick" },
  { value: "category", label: "Books in a shop category" },
  { value: "newest", label: "Newest books" },
  { value: "onSale", label: "Books on sale" },
  { value: "preorder", label: "Pre-orders" },
  { value: "turn", label: "One category each: this row takes the next one (an empty title becomes its name)" },
];
/** The shared "Which books" fields of every catalog section (same keys as before, plus category and sort). */
const bookSourceFields = (sourceLabel: string): SectionFieldSchema[] => [
  { key: "productSource", label: sourceLabel, kind: "select", options: BOOK_SOURCE_OPTIONS },
  { key: "manualSlugs", label: "Books to show (for “Books I pick”)", kind: "books" },
  { key: "productCategory", label: "Shop category (for “Books in a shop category”)", kind: "category", empty: "Blank = every book" },
  { key: "productSort", label: "Order", kind: "select", options: BOOK_SORT_OPTIONS },
];

const ALIGN_OPTIONS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];

const SECTION_FIELDS: Record<string, SectionFieldSchema[]> = {
  PageContentSection: [
    { key: "ownStyle", label: "Style this page on its own (off = match every page via Style › Custom pages)", kind: "toggle" },
    { key: "design", label: "Layout", kind: "select", options: [{ value: "", label: "Title over the words" }, { value: "half", label: "Words on one half, a photo filling the other" }, { value: "story", label: "Large words in a column with a photo beside them" }] },
    { key: "photoInside", label: "Keep the photo inside the page's margins (words on one half)", kind: "toggle", defaultValue: false },
    { key: "wordsStart", label: "Words start (large words)", kind: "select", options: [{ value: "", label: "In a column" }, { value: "edge", label: "At the side of the page" }] },
    { key: "titleBeside", label: "Title beside the words (large words, no photo)", kind: "toggle", defaultValue: false },
    { key: "bodyRows", label: "Each heading with its text (layouts with a photo)", kind: "select", options: [{ value: "", label: "One under another" }, { value: "lines", label: "One under another, a thin line between" }, { value: "side", label: "The heading on the left, its text on the right" }] },
    { key: "rowHeads", label: "Those headings", kind: "select", options: [{ value: "", label: "In the heading font" }, { value: "plain", label: "Plain, like the text" }] },
    { key: "imageUrl", label: "Photo (the layouts with a photo; empty = no photo)", kind: "image" },
    { key: "imageAlt", label: "What the photo shows (for people who can't see it)", kind: "text" },
    { key: "photoSide", label: "Photo on (the layouts with a photo)", kind: "select", options: [{ value: "", label: "Right" }, { value: "left", label: "Left" }] },
    { key: "linkText", label: "Link under the words (the layouts with a photo)", kind: "text" },
    { key: "linkUrl", label: "Where the link goes", kind: "link" },
    { key: "showEyebrow", label: "Show small label above title", kind: "toggle", defaultValue: true },
    { key: "eyebrow", label: "Small label", kind: "text" },
    { key: "showTitle", label: "Show page title", kind: "toggle", defaultValue: true },
    { key: "titleOverride", label: "Title (blank = the page's name)", kind: "text" },
    { key: "titleSize", label: "Title size", kind: "select", options: [{ value: "sm", label: "Small" }, { value: "md", label: "Medium" }, { value: "lg", label: "Large" }, { value: "xl", label: "Extra large" }] },
    { key: "titleUppercase", label: "Uppercase title", kind: "toggle" },
    { key: "showPostDate", label: "Show the post's date (blog posts)", kind: "toggle", defaultValue: true },
    { key: "showPostCover", label: "Show the post's cover photo (blog posts)", kind: "toggle", defaultValue: true },
    { key: "showPostAuthor", label: "Show the post's author (blog posts)", kind: "toggle", defaultValue: true },
    { key: "postByText", label: "Author line on posts (use {author} for the name)", kind: "text" },
    { key: "showPostTags", label: "Show the post's tags (blog posts)", kind: "toggle", defaultValue: true },
    { key: "showBody", label: "Show page text", kind: "toggle", defaultValue: true },
    { key: "bodyOverride", label: "Text (blank = the text from Pages)", kind: "textarea", rows: 6 },
    { key: "bodySize", label: "Text size", kind: "select", options: [{ value: "sm", label: "Small" }, { value: "md", label: "Medium" }, { value: "lg", label: "Large" }] },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "maxWidth", label: "Column width", kind: "select", options: [{ value: "header", label: "Line up with header" }, { value: "narrow", label: "Narrow" }, { value: "normal", label: "Medium" }, { value: "wide", label: "Wide" }, { value: "full", label: "Full width" }] },
    { key: "textColor", label: "Text color", kind: "color" },
    { key: "topSpacing", label: "Space above the title", kind: "range", min: 0, max: 160, step: 4, suffix: "px" },
    { key: "titleFont", label: "Title font (Google Fonts)", kind: "font", empty: "Same as heading font" },
    { key: "titleSizePx", label: "Title size · desktop (0 = use Title size)", kind: "range", min: 0, max: 200, step: 2, suffix: "px" },
    { key: "titleSizePxMobile", label: "Title size · phone (0 = same as desktop)", kind: "range", min: 0, max: 120, step: 2, suffix: "px" },
    { key: "titleWeight", label: "Title weight (blank = extra bold)", kind: "select", options: [{ value: "", label: "Automatic" }, ...["300", "400", "500", "600", "700", "800", "900"].map((w) => ({ value: w, label: w }))] },
    { key: "showRule", label: "Line under the title", kind: "toggle" },
    { key: "ruleColor", label: "Line colour", kind: "color" },
    { key: "ruleWidth", label: "Line thickness", kind: "range", min: 0, max: 8, step: 1, suffix: "px" },
    { key: "ruleSpacing", label: "Space above and below the line", kind: "range", min: 0, max: 96, step: 2, suffix: "px" },
    { key: "textMeasure", label: "Text width (line length)", kind: "select", options: [{ value: "readable", label: "Readable (about 62 characters)" }, { value: "comfortable", label: "Comfortable (about 75 characters)" }, { value: "wide", label: "Wide (about 90 characters)" }, { value: "full", label: "Full width (as wide as the column)" }] },
    { key: "textWidthPx", label: "Exact text width (0 = use Text width above)", kind: "range", min: 0, max: 1600, step: 20, suffix: "px" },
  ],
  CompositionSection: [
    { key: "title", label: "Section heading", kind: "text" },
    { key: "gridColumns", label: "Desktop grid columns", kind: "range", min: 1, max: 24, step: 1 },
    { key: "gridGap", label: "Grid gap", kind: "range", min: 0, max: 80, step: 2, suffix: "px" },
  ],
  HeroSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Headline", kind: "text" },
    { key: "titleItalic", label: "Italic headline", kind: "toggle" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
    { key: "imageUrl", label: "Background image", kind: "image" },
    { key: "sideImageUrl", label: "Floating cover card (optional)", kind: "image" },
    { key: "overlayOpacity", label: "Overlay darkness", kind: "range", min: 0, max: 1, step: 0.05 },
    { key: "accentColor", label: "Accent color", kind: "color" },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaUrl", label: "Button goes to (optional)", kind: "link", empty: "Nothing picked: your shop" },
    { key: "secondaryCtaText", label: "Secondary CTA", kind: "text" },
    { key: "secondaryCtaUrl", label: "Second button goes to (shoppers see the button only once it has a link)", kind: "link" },
    { key: "metaText", label: "Meta text next to CTA (e.g. format · pages)", kind: "text" },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    // The hero always read a height; it had no control until the theme check (plan 1.24) found the Punk home layout setting one.
    { key: "height", label: "Height", kind: "select", options: [
      { value: "", label: "Full screen (default)" },
      { value: "medium", label: "Medium (most of the screen)" },
      { value: "small", label: "Small (half the screen)" },
    ] },
  ],
  ImageBannerSection: [
    { key: "wordsOnCard", label: "Words on a rounded card (phones: photo first, words under it)", kind: "toggle" },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Headline", kind: "text" },
    { key: "body", label: "Text", kind: "textarea", rows: 3 },
    { key: "imageUrl", label: "Desktop image", kind: "image" },
    { key: "mobileImageUrl", label: "Mobile image (optional)", kind: "image" },
    { key: "imageAlt", label: "Image alt text", kind: "text" },
    { key: "height", label: "Banner height", kind: "select", options: [
      { value: "small", label: "Small" },
      { value: "medium", label: "Medium" },
      { value: "large", label: "Large" },
      { value: "full", label: "Full screen" },
    ] },
    { key: "contentPosition", label: "Content position", kind: "select", options: [
      { value: "top-left", label: "Top left" },
      { value: "top-center", label: "Top center" },
      { value: "top-right", label: "Top right" },
      { value: "center-left", label: "Center left" },
      { value: "center-center", label: "Center" },
      { value: "center-right", label: "Center right" },
      { value: "bottom-left", label: "Bottom left" },
      { value: "bottom-center", label: "Bottom center" },
      { value: "bottom-right", label: "Bottom right" },
    ] },
    { key: "textAlign", label: "Text alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "overlayOpacity", label: "Overlay darkness", kind: "range", min: 0, max: 0.9, step: 0.05 },
    { key: "overlayStyle", label: "Shade", kind: "select", options: [
      { value: "", label: "Even over the photo" },
      { value: "fade", label: "Behind the words only" },
    ] },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaUrl", label: "Button goes to", kind: "link", empty: "Nothing picked: your shop" },
    { key: "secondaryCtaText", label: "Second button words", kind: "text" },
    { key: "secondaryCtaUrl", label: "Second button goes to", kind: "link" },
    { key: "accentColor", label: "Accent color", kind: "color" },
  ],
  FeatureGridSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "columns", label: "Columns", kind: "range", min: 2, max: 4 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  TestimonialsSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "", label: "Boxes, two side by side" }, { value: "columns", label: "Side by side, no boxes" }, { value: "huge", label: "One under the other, in very large letters" }] },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Accent color", kind: "color" },
  ],
  FAQSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "", label: "One column of boxes" }, { value: "ruled", label: "Heading on the left, questions between thin lines" }] },
    { key: "showSearch", label: "Search box above the questions", kind: "toggle" },
    { key: "searchPlaceholder", label: "Search box words", kind: "text" },
    { key: "noMatchText", label: "Words when no question matches", kind: "text" },
    { key: "contactText", label: "Contact link words", kind: "text" },
    { key: "contactUrl", label: "Contact link (empty = no link)", kind: "link" },
    { key: "imageUrl", label: "Photo beside the questions (empty = no photo)", kind: "image" },
    { key: "imageAlt", label: "Photo description", kind: "text" },
  ],
  NewsletterSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "description", label: "Description", kind: "textarea", rows: 3 },
    { key: "placeholder", label: "Input placeholder", kind: "text" },
    { key: "buttonLabel", label: "Button label", kind: "text" },
    { key: "successMessage", label: "Message after signing up", kind: "text" },
    { key: "errorMessage", label: "Message when the email isn't valid", kind: "text" },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "", label: "Words above the form" }, { value: "split", label: "Words on the left, the form on the right (one slim strip on computers)" }, { value: "large", label: "Large words on the left, the form low on the right" }] },
  ],
  FollowUsSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "description", label: "Description", kind: "textarea", rows: 2 },
    { key: "iconSize", label: "Icon size", kind: "range", min: 16, max: 48, step: 2, suffix: "px" },
    { key: "showNames", label: "Show each network's name beside its icon", kind: "toggle" },
    { key: "iconColor", label: "Icon color (empty = the text color)", kind: "color" },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  TextContentSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
    { key: "content", label: "Content", kind: "richtext" },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    {
      key: "maxWidth",
      label: "Max width",
      kind: "select",
      options: [
        { value: "narrow", label: "Narrow" },
        { value: "normal", label: "Normal" },
        { value: "wide", label: "Wide" },
        { value: "full", label: "Full" },
      ],
    },
  ],
  PhotoOpeningSection: [
    { key: "eyebrow", label: "Small line above the headline", kind: "text" },
    { key: "title", label: "Headline (a new line starts a second line)", kind: "textarea", rows: 2 },
    { key: "body", label: "Short text", kind: "textarea", rows: 3 },
    { key: "ctaText", label: "Link words", kind: "text" },
    { key: "ctaUrl", label: "Link", kind: "link" },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "", label: "Words over one photo" }, { value: "bottom", label: "Words along the bottom of one photo" }, { value: "card", label: "Words on a coloured card over one photo" }, { value: "clear", label: "Words on the right, for a photo that is plain on that side" }, { value: "words", label: "Big words, no photo" }, { value: "pair", label: "Two tall photos side by side, words underneath" }, { value: "drawing", label: "Only your drawing or logo, words small underneath" }, { value: "under", label: "One wide photo inside the margins, the words in a row under it" }] },
    { key: "wordsWidth", label: "Words at an exact spot: how wide they are (plain photo; 0 = where the layout puts them)", kind: "range", min: 0, max: 60, step: 0.5, suffix: "%" },
    { key: "wordsLeft", label: "Exact spot: from the left", kind: "range", min: 0, max: 90, step: 1, suffix: "%" },
    { key: "wordsTop", label: "Exact spot: from the top", kind: "range", min: 0, max: 90, step: 1, suffix: "%" },
    { key: "wordsAlign", label: "Exact spot: the lines", kind: "select", options: [{ value: "", label: "Start on the left" }, { value: "center", label: "Centred" }] },
    { key: "phoneWordsAt", label: "Words on phones (plain photo with a phone photo)", kind: "select", options: [{ value: "", label: "Where the layout puts them" }, { value: "foot", label: "At the foot, over a soft shade" }] },
    { key: "drawingUrl", label: "Drawing or logo (empty shows your website's own)", kind: "image" },
    { key: "drawingSize", label: "How big the drawing is", kind: "select", options: [{ value: "small", label: "Small" }, { value: "", label: "Medium" }, { value: "large", label: "Large" }] },
    { key: "wordsAt", label: "Where the words sit", kind: "select", options: [{ value: "", label: "Where the layout puts them" }, { value: "top-left", label: "Top left" }, { value: "top-center", label: "Top middle" }, { value: "top-right", label: "Top right" }, { value: "center-left", label: "Middle left" }, { value: "center-center", label: "Middle" }, { value: "center-right", label: "Middle right" }, { value: "bottom-left", label: "Bottom left" }, { value: "bottom-center", label: "Bottom middle" }, { value: "bottom-right", label: "Bottom right" }] },
    { key: "height", label: "Height", kind: "select", options: [{ value: "", label: "Full screen" }, { value: "full", label: "The whole screen, up behind a see-through header" }, { value: "medium", label: "Tall" }, { value: "short", label: "Short" }] },
    { key: "linkStyle", label: "Link look", kind: "select", options: [{ value: "", label: "An underlined link with an arrow" }, { value: "buttons", label: "Solid buttons" }, { value: "shop", label: "Solid buttons in your button colour" }] },
    { key: "secondaryCtaText", label: "Second link words (solid buttons or two photos)", kind: "text" },
    { key: "secondaryCtaUrl", label: "Second link", kind: "link" },
    { key: "imageUrl", label: "Photo", kind: "image" },
    { key: "imageAlt", label: "Photo description (alt text)", kind: "text" },
    { key: "phoneImageUrl", label: "Photo for phones (optional; the words and button stay on it)", kind: "image" },
    { key: "secondImageUrl", label: "Second photo (two photos side by side)", kind: "image" },
    { key: "secondImageAlt", label: "Second photo description (alt text)", kind: "text" },
    { key: "pairWords", label: "Words with two photos", kind: "select", options: [{ value: "", label: "Under the photos" }, { value: "on", label: "On the photos, each link on its own photo" }] },
    { key: "pairGap", label: "Space between two photos", kind: "select", options: [{ value: "", label: "A thin gap" }, { value: "none", label: "None, the photos touch" }] },
    { key: "shadeOpacity", label: "Shade behind the words", kind: "range", min: 0, max: 1, step: 0.05 },
    { key: "cardColor", label: "Card colour (words on a coloured card; empty is your block colour)", kind: "color" },
    { key: "textColor", label: "Text colour", kind: "color" },
    { key: "captionLeft", label: "Caption, left", kind: "text" },
    { key: "captionRight", label: "Caption, right", kind: "text" },
    { key: "showScrollCue", label: "Round scroll-down button", kind: "toggle", defaultValue: true },
    { key: "scrollUrl", label: "Scroll-down button link", kind: "link" },
    { key: "scrollLabel", label: "Scroll-down button name read aloud", kind: "text" },
  ],
  BigIntroSection: [
    { key: "eyebrow", label: "Small label", kind: "text" },
    { key: "title", label: "Title (a new line starts a second line)", kind: "textarea", rows: 2 },
    { key: "body", label: "Paragraph", kind: "textarea", rows: 4 },
  ],
  FeatureDuoSection: [
    { key: "number", label: "Number in the corner", kind: "text" },
    { key: "imageUrl", label: "Product photo", kind: "image" },
    { key: "imageAlt", label: "Photo description (alt text)", kind: "text" },
    { key: "detail", label: "Detail line", kind: "text" },
    { key: "buttonText", label: "Button words", kind: "text" },
    { key: "buttonUrl", label: "Button link", kind: "link" },
    { key: "leftBgColor", label: "Left block colour", kind: "color" },
    { key: "kicker", label: "Small label above the quote", kind: "text" },
    { key: "quote", label: "Quote", kind: "textarea", rows: 3 },
    { key: "sideImageUrl", label: "Small picture under the quote (optional)", kind: "image" },
    { key: "rightBgColor", label: "Right block colour", kind: "color" },
    { key: "accentFont", label: "Quote font (Google Fonts)", kind: "font", empty: "Same as heading font" },
  ],
  StoryOrbitSection: [
    { key: "letter", label: "Big letter (empty = your shop name's first letter)", kind: "text" },
    { key: "accentColor", label: "Big letter colour", kind: "color" },
    { key: "eyebrow", label: "Small label", kind: "text" },
    { key: "title", label: "Heading (a new line starts a second line)", kind: "textarea", rows: 2 },
    { key: "accentWord", label: "Accent words (in the accent font)", kind: "text" },
    { key: "body", label: "Story", kind: "textarea", rows: 4 },
    { key: "ctaText", label: "Link words", kind: "text" },
    { key: "ctaUrl", label: "Link", kind: "link" },
    { key: "accentFont", label: "Accent font (Google Fonts)", kind: "font", empty: "Same as heading font" },
  ],
  SplitOpeningSection: [
    { key: "eyebrow", label: "Small line above the headline", kind: "text" },
    { key: "title", label: "Headline", kind: "text" },
    { key: "accentWord", label: "Accent words (a new line in italics and your accent colour)", kind: "text" },
    { key: "body", label: "Short text", kind: "textarea", rows: 3 },
    { key: "ctaText", label: "Link words", kind: "text" },
    { key: "ctaUrl", label: "Link", kind: "link" },
    { key: "linkStyle", label: "Link look", kind: "select", options: [{ value: "", label: "An underlined link with an arrow" }, { value: "buttons", label: "Round buttons" }] },
    { key: "secondaryCtaText", label: "Second button words (round buttons only)", kind: "text" },
    { key: "secondaryCtaUrl", label: "Second button link", kind: "link" },
    { key: "buttonShape", label: "Button shape (round buttons only)", kind: "select", options: [{ value: "", label: "Round, in the words' colour" }, { value: "site", label: "Your website's buttons (Style › Buttons)" }] },
    { key: "badgeText", label: "Round sticker, big words (empty = no sticker; computers only)", kind: "text" },
    { key: "badgeSubtext", label: "Round sticker, small line", kind: "text" },
    { key: "imageUrl", label: "Photo", kind: "image" },
    { key: "imageAlt", label: "Photo description (alt text)", kind: "text" },
    { key: "photo2Url", label: "Second photo (two or more make a grid of four)", kind: "image" },
    { key: "photo2Alt", label: "Second photo description (alt text)", kind: "text" },
    { key: "photo3Url", label: "Third photo", kind: "image" },
    { key: "photo3Alt", label: "Third photo description (alt text)", kind: "text" },
    { key: "photo4Url", label: "Fourth photo", kind: "image" },
    { key: "photo4Alt", label: "Fourth photo description (alt text)", kind: "text" },
    { key: "layout", label: "Photo side", kind: "select", options: [{ value: "image-right", label: "Photo on the right" }, { value: "image-left", label: "Photo on the left" }, { value: "image-top", label: "Photo on top, the words in three columns under it (the caption on computers, the small line on phones)" }] },
    { key: "phonePhotoFirst", label: "Photo first on phones (the words follow under it)", kind: "toggle", defaultValue: false },
    { key: "captionNumber", label: "Caption number (e.g. 01)", kind: "text" },
    { key: "captionText", label: "Caption on the photo (a new line starts a second line)", kind: "textarea", rows: 2 },
    { key: "plusUrl", label: "Round + button link (empty = no button)", kind: "link" },
    { key: "plusLabel", label: "Round + button name read aloud", kind: "text" },
    { key: "accentColor", label: "Accent colour", kind: "color" },
    { key: "photoBgColor", label: "Colour behind the photo", kind: "color" },
    { key: "panel", label: "Background", kind: "select", options: [{ value: "", label: "The page or the section's colour scheme" }, { value: "button", label: "Your button colour, with the button's word colour" }] },
    { key: "titleSizePx", label: "Headline size · desktop (0 = automatic)", kind: "range", min: 0, max: 220, step: 2, suffix: "px" },
    { key: "titleSizePxMobile", label: "Headline size · phone (0 = automatic)", kind: "range", min: 0, max: 120, step: 2, suffix: "px" },
  ],
  ImageWithTextSection: [
    { key: "imageAlt", label: "Image description (alt text)", kind: "text" },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "body", label: "Text", kind: "textarea", rows: 4 },
    { key: "imageUrl", label: "Image", kind: "image" },
    {
      key: "layout",
      label: "Layout",
      kind: "select",
      options: [
        { value: "image-left", label: "Photo on the left" },
        { value: "text-left", label: "Photo on the right" },
      ],
    },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaUrl", label: "Button goes to", kind: "link" },
    { key: "accentColor", label: "Accent", kind: "color" },
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "Rounded photo beside the words" }, { value: "over", label: "Wide photo, the words on a card over its side" }, { value: "edge", label: "Photo to the edge, the words on a soft panel" }, { value: "band", label: "Edge to edge: half photo, half your accent colour (line breaks kept)" }, { value: "panel", label: "Square photo beside a panel in your accent colour" }, { value: "quote", label: "Rounded photo beside a large quote (the small label says who)" }, { value: "cta", label: "A rounded box in your accent colour with the button, no photo" }, { value: "wide", label: "Wide photo from the side of the page, the words in a slim column" }] },
    { key: "bandWords", label: "Words (half and half, wide photo)", kind: "select", options: [{ value: "", label: "Together" }, { value: "apart", label: "Title at the top, the rest at the foot" }] },
    { key: "subtitle", label: "Line under the title (wide photo)", kind: "text" },
    { key: "note", label: "Small line after the text (wide photo)", kind: "text" },
    { key: "linkStyle", label: "Link look (wide photo)", kind: "select", options: [{ value: "", label: "An underlined link" }, { value: "button", label: "A button" }] },
    { key: "panelColor", label: "Colour of the half with the words (half and half; empty = your accent)", kind: "color" },
    { key: "panelTextColor", label: "Colour of its words (half and half)", kind: "color" },
    { key: "showDrawing", label: "Show your own drawing in its corner (half and half)", kind: "toggle", defaultValue: false },
    { key: "phoneHidePhoto", label: "Hide the photo on phones (accent panel only)", kind: "toggle", defaultValue: false },
    { key: "fact1Title", label: "Fact 1 (photo to the edge only), big words", kind: "text" },
    { key: "fact1Text", label: "Fact 1, small line", kind: "text" },
    { key: "fact2Title", label: "Fact 2, big words", kind: "text" },
    { key: "fact2Text", label: "Fact 2, small line", kind: "text" },
    { key: "fact3Title", label: "Fact 3, big words", kind: "text" },
    { key: "fact3Text", label: "Fact 3, small line", kind: "text" },
  ],
  RichTextSection: [
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "html", label: "Content", kind: "richtext" },
  ],
  MarqueeSection: [
    { key: "text", label: "Text", kind: "text" },
    { key: "separator", label: "Separator", kind: "text" },
    { key: "still", label: "Hold still (spread the lines across one row)", kind: "toggle", defaultValue: false },
    { key: "speed", label: "Scroll duration", kind: "range", min: 5, max: 120, step: 1, suffix: "s" },
    { key: "fontSize", label: "Font size", kind: "range", min: 10, max: 120, step: 1, suffix: "px" },
    { key: "headingLetters", label: "Use your heading font", kind: "toggle", defaultValue: false },
    { key: "bold", label: "Bold", kind: "toggle", defaultValue: true },
    { key: "fontWeight", label: "Font weight override", kind: "number", min: 100, max: 900, step: 100 },
    { key: "letterSpacing", label: "Letter spacing (em)", kind: "number", min: 0, max: 0.5, step: 0.02 },
    { key: "uppercase", label: "Uppercase", kind: "toggle", defaultValue: true },
    { key: "background", label: "Background color", kind: "color" },
    { key: "color", label: "Text color", kind: "color" },
  ],
  MulticolumnSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "columns", label: "Columns", kind: "range", min: 2, max: 6 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "cardStyle", label: "Look", kind: "select", options: [{ value: "", label: "Round photos" }, { value: "plain", label: "Photos on top, no boxes" }, { value: "cards", label: "Cards with a photo on top" }, { value: "ruled", label: "Columns between thin lines, numbers large in the accent colour" }, { value: "lead", label: "First card filled with your second colour, its links as round buttons" }, { value: "split", label: "Photo beside the words, the first card's words on your accent colour" }, { value: "notes", label: "Short notes: words only, side by side" }, { value: "halves", label: "Two halves: a photo on one side, each card a line on the other" }] },
    { key: "imageUrl", label: "One photo for the whole part (Short notes and Two halves; empty = no photo)", kind: "image" },
    { key: "imageAlt", label: "What that photo shows (for people who can't see it)", kind: "text" },
    { key: "leadSide", label: "That photo's side (Two halves)", kind: "select", options: [{ value: "", label: "Left" }, { value: "right", label: "Right" }] },
    { key: "photoShape", label: "Photo shape (photos on top only)", kind: "select", options: PHOTO_RATIO_OPTIONS },
    { key: "numbered", label: "Number each card", kind: "toggle", defaultValue: false },
    { key: "quietBody", label: "Small plain titles, like the text (photos on top only)", kind: "toggle", defaultValue: false },
    { key: "phoneSwipe", label: "Swipe sideways on phones (photos on top only)", kind: "toggle", defaultValue: false },
    { key: "phoneColumns", label: "On phones (photos on top only)", kind: "select", options: [{ value: "", label: "Two side by side" }, { value: "1", label: "One under another" }] },
  ],
  SlideshowSection: [
    { key: "wordsLook", label: "Words over the photo", kind: "select", options: [{ value: "", label: "In your page colours" }, { value: "photo", label: "Light words, with the photo shaded behind them" }] },
    { key: "wordsAt", label: "Where the words sit", kind: "select", options: [{ value: "", label: "Where the layout puts them" }, { value: "top-left", label: "Top left" }, { value: "top-center", label: "Top middle" }, { value: "top-right", label: "Top right" }, { value: "center-left", label: "Middle left" }, { value: "center-center", label: "Middle" }, { value: "center-right", label: "Middle right" }, { value: "bottom-left", label: "Bottom left" }, { value: "bottom-center", label: "Bottom middle" }, { value: "bottom-right", label: "Bottom right" }] },
    { key: "height", label: "Height", kind: "select", options: [{ value: "", label: "Full screen" }, { value: "medium", label: "Tall" }, { value: "short", label: "Short" }] },
    { key: "prevAria", label: "Previous-slide button label (screen readers)", kind: "text" },
    { key: "nextAria", label: "Next-slide button label (screen readers)", kind: "text" },
    { key: "dotAria", label: "Slide dot label (screen readers, {n} = slide number)", kind: "text" },
    { key: "autoplay", label: "Autoplay", kind: "toggle" },
    { key: "autoplaySpeed", label: "Autoplay speed (ms)", kind: "number", min: 2000, max: 15000, step: 250 },
  ],
  VideoSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "videoUrl", label: "Video (YouTube, Vimeo, MP4)", kind: "video" },
    { key: "posterUrl", label: "Poster image", kind: "image" },
  ],
  LogoListSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
  ],
  CollapsibleSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
  ],
  CollectionListSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "columns", label: "Columns", kind: "range", min: 1, max: 5 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "Rounded photos with the name over them" }, { value: "bar", label: "Photos edge to edge over a ruled name bar (buttons on phones)" }, { value: "cards", label: "Rounded photos with the name underneath" }, { value: "wide", label: "Big photos nearly edge to edge, plain words underneath" }, { value: "names", label: "Very large names, with a photo that follows the one you point at" }] },
    { key: "photoShape", label: "Photo shape", kind: "select", options: PHOTO_RATIO_OPTIONS },
    { key: "nameOn", label: "Names on big photos", kind: "select", options: [{ value: "", label: "Under each photo" }, { value: "photo", label: "On the photo, in light words" }] },
    { key: "tileGap", label: "Space between big photos", kind: "select", options: [{ value: "", label: "A little" }, { value: "none", label: "None, the photos touch" }] },
    { key: "textColor", label: "Words colour (very large names only)", kind: "color" },
    { key: "countLabel", label: "Count beside each name, not for names over the photo ({count} = products in that category; “{count} style|{count} styles” for one and for more; empty = none)", kind: "text" },
  ],
  FeaturedProductSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "productSlug", label: "The book", kind: "book", empty: "Blank = the first book in the shop" },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "accentColor", label: "Accent", kind: "color" },
  ],
  ProductGridHeaderSection: [
    { key: "title", label: "Masthead title", kind: "text" },
    { key: "navText", label: "Navigation text", kind: "text" },
    { key: "cartLabel", label: "Cart label", kind: "text" },
    { key: "cartTotalText", label: "Cart total text", kind: "text" },
    ...bookSourceFields("Which books"),
    { key: "productLimit", label: "How many products", kind: "range", min: 1, max: 24, step: 1 },
    { key: "columnsDesktop", label: "Side by side on computers", kind: "range", min: 2, max: 6, step: 1 },
    { key: "columnsMobile", label: "Mobile columns", kind: "range", min: 1, max: 3, step: 1 },
    { key: "gridGap", label: "Column gap", kind: "range", min: 8, max: 72, step: 2, suffix: "px" },
    { key: "rowGap", label: "Row gap", kind: "range", min: 24, max: 120, step: 2, suffix: "px" },
    { key: "imageAspectRatio", label: "Image aspect ratio", kind: "select", options: PHOTO_RATIO_OPTIONS },
    { key: "imageFit", label: "Image fit", kind: "select", options: [
      { value: "cover", label: "Cover" },
      { value: "contain", label: "Contain" },
    ] },
    { key: "focalX", label: "Image focal X", kind: "range", min: 0, max: 100, step: 1, suffix: "%" },
    { key: "focalY", label: "Image focal Y", kind: "range", min: 0, max: 100, step: 1, suffix: "%" },
    { key: "mastheadDesktop", label: "Masthead desktop", kind: "range", min: 28, max: 96, step: 1, suffix: "px" },
    { key: "mastheadMobile", label: "Masthead mobile", kind: "range", min: 24, max: 72, step: 1, suffix: "px" },
    { key: "navGap", label: "Navigation gap", kind: "range", min: 8, max: 80, step: 2, suffix: "px" },
    { key: "headerRuleWidth", label: "Rule thickness", kind: "range", min: 0, max: 8, step: 1, suffix: "px" },
    { key: "backgroundColor", label: "Background", kind: "color" },
    { key: "textColor", label: "Text color", kind: "color" },
    { key: "ruleColor", label: "Rule color", kind: "color" },
    { key: "badgeColor", label: "Badge color", kind: "color" },
    { key: "badgeTextColor", label: "Badge text color", kind: "color" },
    { key: "titleTransform", label: "Product title case", kind: "select", options: [
      { value: "none", label: "Natural" },
      { value: "uppercase", label: "Uppercase" },
      { value: "capitalize", label: "Capitalize" },
    ] },
    { key: "showPrices", label: "Show prices", kind: "toggle", defaultValue: true },
    { key: "showBadges", label: "Show sale/new badges", kind: "toggle", defaultValue: true },
    { key: "saleLabel", label: "Sale badge text", kind: "text" },
  ],

  BlogPostsSection: [
    { key: "source", label: "What it shows", kind: "select", options: [
      { value: "posts", label: "Your newest blog posts (the default with no cards)" },
      { value: "cards", label: "Cards you type here" },
    ] },
    { key: "postLimit", label: "How many posts", kind: "range", min: 1, max: 24, step: 1 },
    { key: "tag", label: "Only posts with this tag (blank = all posts)", kind: "text" },
    { key: "showTagFilter", label: "Show tag buttons above the posts", kind: "toggle" },
    { key: "allTagsText", label: "First tag button (all posts)", kind: "text" },
    { key: "tagNavLabel", label: "Tag buttons' name for screen readers", kind: "text" },
    { key: "emptyText", label: "Words when there are no posts yet", kind: "text" },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "columns", label: "Columns", kind: "range", min: 1, max: 4, step: 1 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "showDates", label: "Show dates", kind: "toggle", defaultValue: true },
    { key: "showExcerpts", label: "Show excerpts", kind: "toggle", defaultValue: true },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "accentColor", label: "Accent color", kind: "color" },
  ],
  CountdownSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
    { key: "countTo", label: "Counts down to", kind: "select", options: [{ value: "", label: "The date below" }, { value: "launch", label: "A book's launch time" }] },
    { key: "targetDate", label: "Ends at (your shop's time)", kind: "date" },
    { key: "productSlug", label: "Launching product (set its launch time in Products › edit › Coming soon)", kind: "book", empty: "Blank = the next book to launch" },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaUrl", label: "Button goes to", kind: "link", empty: "Nothing picked (a launch goes to its product)" },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Accent", kind: "color" },
    { key: "labelDays", label: "Label: days", kind: "text" },
    { key: "labelHours", label: "Label: hours", kind: "text" },
    { key: "labelMinutes", label: "Label: minutes", kind: "text" },
    { key: "labelSeconds", label: "Label: seconds", kind: "text" },
  ],
  LaunchSection: [
    { key: "productSlug", label: "Product (choose what's coming in Products › Launches)", kind: "book", empty: "Blank = the next one to come out" },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title (blank = the product's name)", kind: "text" },
    { key: "body", label: "Your words", kind: "textarea", rows: 3 },
    { key: "showCountdown", label: "Show the time left", kind: "toggle", defaultValue: true },
    { key: "showSignup", label: "Show Join the list", kind: "toggle", defaultValue: true },
    { key: "imageUrl", label: "Photo (blank = the product's first photo)", kind: "image" },
    { key: "layout", label: "Photo side", kind: "select", options: [{ value: "image-left", label: "Photo on the left" }, { value: "image-right", label: "Photo on the right" }] },
  ],
  ContactFormSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "text" },
    { key: "buttonLabel", label: "Button label", kind: "text" },
    { key: "sendingLabel", label: "Button label while sending", kind: "text" },
    { key: "successMessage", label: "Thank-you message", kind: "text" },
    { key: "errorMessage", label: "Error message (if sending fails)", kind: "text" },
    { key: "showPhone", label: "Show phone field", kind: "toggle" },
    { key: "showSubject", label: "Show subject field", kind: "toggle" },
    { key: "namePlaceholder", label: "Name field placeholder", kind: "text" },
    { key: "emailPlaceholder", label: "Email field placeholder", kind: "text" },
    { key: "phonePlaceholder", label: "Phone field placeholder", kind: "text" },
    { key: "subjectPlaceholder", label: "Subject field placeholder", kind: "text" },
    { key: "messagePlaceholder", label: "Message field placeholder", kind: "text" },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "", label: "Centred, with the words in the fields" }, { value: "left", label: "On the left, in line with the page's words" }, { value: "card", label: "A card with labels over the fields, and a Visit card beside it" }, { value: "photo", label: "The form on one half, a photo filling the other" }] },
    { key: "imageUrl", label: "Photo (photo layout)", kind: "image" },
    { key: "imageAlt", label: "What the photo shows (for people who can't see it)", kind: "text" },
    { key: "photoSide", label: "Photo on (photo layout)", kind: "select", options: [{ value: "", label: "Right" }, { value: "left", label: "Left" }] },
    { key: "pageTop", label: "Its title is the page's main title (photo layout)", kind: "toggle", defaultValue: true },
    { key: "photoInside", label: "Keep the photo inside the page's margins (photo layout)", kind: "toggle", defaultValue: false },
    { key: "fieldLook", label: "Boxes to fill in (photo layout)", kind: "select", options: [{ value: "", label: "A line under each" }, { value: "boxes", label: "Filled boxes" }] },
    { key: "fieldColor", label: "Colour of the filled boxes (photo layout)", kind: "color" },
    { key: "nameLabel", label: "Name label (card layout)", kind: "text" },
    { key: "emailLabel", label: "Email label (card layout)", kind: "text" },
    { key: "phoneLabel", label: "Phone label (card layout)", kind: "text" },
    { key: "subjectLabel", label: "Subject label (card layout)", kind: "text" },
    { key: "subjectChoices", label: "Subject choices, one per line (card layout; Other is added last)", kind: "textarea", rows: 4 },
    { key: "otherChoice", label: "Words for the Other choice", kind: "text" },
    { key: "messageLabel", label: "Message label (card layout)", kind: "text" },
    { key: "note", label: "Small line beside the button (card layout) or at the foot (photo layout)", kind: "text" },
    { key: "visitTitle", label: "Visit card title (card layout)", kind: "text" },
    { key: "visitAddress", label: "Visit card address", kind: "text" },
    { key: "visitHours", label: "Opening times, one per line: Days | Times", kind: "textarea", rows: 3 },
    { key: "accentColor", label: "Accent", kind: "color" },
  ],
  FormSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "formName", label: "Form name in your Messages (the title when blank)", kind: "text" },
    { key: "nameLabel", label: "Name label", kind: "text" },
    { key: "emailLabel", label: "Email label", kind: "text" },
    { key: "showMessage", label: "Add a message box after the questions", kind: "toggle" },
    { key: "messageLabel", label: "Message box label", kind: "text" },
    { key: "otherChoice", label: "Words for the Other choice", kind: "text" },
    { key: "otherPlaceholder", label: "Words in the Other box", kind: "text" },
    { key: "missingMessage", label: "Line under a question left blank", kind: "text" },
    { key: "buttonLabel", label: "Button label", kind: "text" },
    { key: "sendingLabel", label: "Button label while sending", kind: "text" },
    { key: "note", label: "Small line beside the button", kind: "text" },
    { key: "successMessage", label: "Thank-you message", kind: "text" },
    { key: "errorMessage", label: "Error message (if sending fails)", kind: "text" },
  ],
  BookTimeSection: [
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "Cards with a frame (default)" }, { value: "photos", label: "Large photos, the words under them" }] },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "buttonLabel", label: "Button label", kind: "text" },
    { key: "maxServices", label: "How many services to show", kind: "range", min: 1, max: 6, step: 1 },
    { key: "showPrice", label: "Show the price", kind: "toggle", defaultValue: true },
    { key: "showDescription", label: "Show the description", kind: "toggle", defaultValue: true },
    { key: "showLength", label: "Show length, place and class size", kind: "toggle", defaultValue: true },
    { key: "showAll", label: "Link to all services when there are more", kind: "toggle", defaultValue: true },
    { key: "allLabel", label: "Link to all services: words", kind: "text" },
    { key: "align", label: "Heading alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Button colour", kind: "color" },
  ],
  ServiceMenuSection: [
    { key: "design", label: "Design", kind: "select", options: [
      { value: "", label: "A list, one service per row (default)" },
      { value: "tabs", label: "Tabs: one tab per group, each service on a rounded card" },
      { value: "columns", label: "Columns: one per group, like a printed price list" },
    ] },
    { key: "imageUrl", label: "Photo beside the list (Tabs design, computers)", kind: "image" },
    { key: "imageAlt", label: "Photo description", kind: "text" },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "buttonLabel", label: "Button label", kind: "text" },
    { key: "showLength", label: "Show length and class size", kind: "toggle", defaultValue: true },
    { key: "showDescription", label: "Show the description", kind: "toggle", defaultValue: true },
    { key: "showBook", label: "Show a Book button on each service", kind: "toggle", defaultValue: true },
    { key: "align", label: "Heading alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Button colour", kind: "color" },
  ],
  BookingTeamSection: [
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "Cards with a small round photo (default)" }, { value: "portraits", label: "Large portraits, the words under them" }] },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "buttonLabel", label: "Button label ({name} is the person)", kind: "text" },
    { key: "showServices", label: "Show what each person does", kind: "toggle", defaultValue: true },
    { key: "align", label: "Heading alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Button colour", kind: "color" },
  ],
  BookCallSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "buttonLabel", label: "Button label", kind: "text" },
    { key: "showCancelRule", label: "Show your cancel rule under the button", kind: "toggle", defaultValue: true },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Button colour", kind: "color" },
  ],
  BookingHoursSection: [
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "With frames (default)" }, { value: "plain", label: "Plain: larger words, no frames" }] },
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "address", label: "Address", kind: "text" },
    { key: "directionsLabel", label: "Directions link words", kind: "text" },
    { key: "showMap", label: "Show a map", kind: "toggle", defaultValue: true },
    { key: "goodToKnow", label: "Good to know heading", kind: "text" },
    { key: "showCancelRule", label: "Show your cancel rule", kind: "toggle", defaultValue: true },
    { key: "note", label: "Your own note (parking, what to bring…)", kind: "textarea", rows: 3 },
    { key: "align", label: "Heading alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  ClientReviewsSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle", kind: "textarea", rows: 2 },
    { key: "maxReviews", label: "How many reviews", kind: "range", min: 1, max: 12 },
    { key: "showService", label: "Show which service they had", kind: "toggle", defaultValue: true },
    { key: "showDate", label: "Show the date", kind: "toggle", defaultValue: true },
    { key: "showReply", label: "Show your replies", kind: "toggle", defaultValue: true },
    { key: "replyLabel", label: "Above your reply", kind: "text" },
    { key: "align", label: "Heading alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Star colour", kind: "color" },
  ],
  MapSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "address", label: "Address", kind: "text" },
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "A map of the address" }, { value: "card", label: "A card with the address and a directions button" }] },
    { key: "buttonText", label: "Directions button words (card design)", kind: "text" },
  ],
  GallerySection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Subtitle / Description", kind: "textarea", rows: 2 },
    { key: "columns", label: "Columns", kind: "range", min: 2, max: 6 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "design", label: "Design", kind: "select", options: [{ value: "", label: "Pictures in a grid" }, { value: "portfolio", label: "Portfolio: rounded pictures with captions and filter buttons" }] },
    { key: "showFilters", label: "Show filter buttons (portfolio, when pictures have groups)", kind: "toggle", defaultValue: true },
    { key: "allLabel", label: "Word on the show-everything button (portfolio)", kind: "text" },
  ],
  AppBlockSection: [
    { key: "appId", label: "Which app's block", kind: "app" },
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "title", label: "Title (optional)", kind: "text" },
    { key: "subtitle", label: "Words under the title", kind: "textarea", rows: 2 },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  CustomHTMLSection: [
    { key: "html", label: "HTML", kind: "html" },
    { key: "fullBleed", label: "Full bleed (no padding)", kind: "toggle" },
  ],
  RowSection: [
    { key: "title", label: "Title (optional)", kind: "text" },
    {
      key: "layout",
      label: "Column layout",
      kind: "select",
      options: [
        { value: "50-50", label: "50 / 50" },
        { value: "33-67", label: "33 / 67" },
        { value: "67-33", label: "67 / 33" },
        { value: "thirds", label: "3 columns" },
        { value: "quarters", label: "4 columns" },
      ],
    },
    { key: "gap", label: "Column gap", kind: "range", min: 8, max: 120, step: 4, suffix: "px" },
    {
      key: "verticalAlign",
      label: "Vertical alignment",
      kind: "select",
      options: [
        { value: "top", label: "Top" },
        { value: "center", label: "Center" },
        { value: "bottom", label: "Bottom" },
      ],
    },
  ],
  VideoHeroSection: [
    { key: "videoUrl", label: "Video (YouTube, Vimeo or MP4)", kind: "video" },
    { key: "wordsLook", label: "Words over the photo", kind: "select", options: [{ value: "", label: "In your page colours" }, { value: "photo", label: "Light words, with the photo shaded behind them" }] },
    { key: "wordsAt", label: "Where the words sit", kind: "select", options: [{ value: "", label: "Where the layout puts them" }, { value: "top-left", label: "Top left" }, { value: "top-center", label: "Top middle" }, { value: "top-right", label: "Top right" }, { value: "center-left", label: "Middle left" }, { value: "center-center", label: "Middle" }, { value: "center-right", label: "Middle right" }, { value: "bottom-left", label: "Bottom left" }, { value: "bottom-center", label: "Bottom middle" }, { value: "bottom-right", label: "Bottom right" }] },
    { key: "height", label: "Height", kind: "select", options: [{ value: "", label: "Full screen" }, { value: "medium", label: "Tall" }, { value: "short", label: "Short" }] },
    { key: "posterUrl", label: "Photo to show until there is a video", kind: "image" },
    { key: "overlayOpacity", label: "Overlay opacity", kind: "range", min: 0, max: 90, step: 5, suffix: "%" },
    { key: "headline", label: "Headline", kind: "text" },
    { key: "subheadline", label: "Subheadline", kind: "text" },
    { key: "ctaText", label: "Button words", kind: "text" },
    { key: "ctaLink", label: "Button goes to", kind: "link", empty: "Nothing picked: your shop" },
    {
      key: "textAlign",
      label: "Text alignment",
      kind: "select",
      options: [
        { value: "center", label: "Center" },
        { value: "left", label: "Left" },
        { value: "right", label: "Right" },
      ],
    },
    {
      key: "minHeight",
      label: "Min height",
      kind: "select",
      options: [
        { value: "50vh", label: "50vh" },
        { value: "60vh", label: "60vh" },
        { value: "70vh", label: "70vh" },
        { value: "80vh", label: "80vh" },
        { value: "100vh", label: "100vh (full screen)" },
      ],
    },
  ],
  StatsCounterSection: [
    { key: "sectionTitle", label: "Section title", kind: "text" },
    { key: "backgroundColor", label: "Background color", kind: "color" },
  ],
  PricingTableSection: [
    { key: "sectionTitle", label: "Section title", kind: "text" },
    { key: "sectionSubtitle", label: "Section subtitle", kind: "text" },
    { key: "highlightPlan", label: "Highlighted plan name", kind: "text" },
    { key: "highlightLabel", label: "Highlight badge text", kind: "text" },
  ],
  ProductCoverCarouselSection: [
    { key: "title", label: "Wordmark headline", kind: "text" },
    { key: "tagline", label: "Tagline", kind: "textarea", rows: 2 },
    { key: "titleItalic", label: "Italic headline", kind: "toggle" },
    ...bookSourceFields("Which book covers"),
    { key: "productLimit", label: "Max covers", kind: "range", min: 1, max: 24, step: 1 },
    { key: "autoplayMs", label: "Auto-advance speed (ms)", kind: "number", min: 2000, max: 15000, step: 250 },
    { key: "showDots", label: "Show dots", kind: "toggle", defaultValue: true },
    { key: "scrimOpacity", label: "Bottom scrim darkness", kind: "range", min: 0, max: 1, step: 0.05 },
    { key: "taglineColor", label: "Tagline color", kind: "color" },
    { key: "colorOverlay", label: "Color overlay", kind: "color" },
    { key: "colorOverlayOpacity", label: "Color overlay opacity", kind: "range", min: 0, max: 1, step: 0.05 },
    { key: "colorOverlayBlend", label: "Blend overlay into covers (duotone)", kind: "toggle" },
    { key: "grainOpacity", label: "Film grain", kind: "range", min: 0, max: 1, step: 0.05 },
    { key: "height", label: "Height", kind: "select", options: [
      { value: "punk", label: "Tall (88vh, capped)" },
      { value: "full", label: "Full screen" },
      { value: "medium", label: "70vh" },
    ] },
    { key: "ctaText", label: "Button words (optional)", kind: "text" },
    { key: "ctaUrl", label: "Button goes to", kind: "link", empty: "Nothing picked: your shop" },
  ],
  ProductShowcaseGridSection: [
    { key: "eyebrow", label: "Small line above", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    ...bookSourceFields("Which books"),
    { key: "linkText", label: "Link beside the heading (empty = no link)", kind: "text" },
    { key: "linkUrl", label: "Link beside the heading goes to", kind: "link" },
    { key: "note", label: "Line under the heading", kind: "text" },
    { key: "productLimit", label: "How many products", kind: "range", min: 1, max: 24, step: 1 },
    { key: "productLimitMobile", label: "Products on phones (0 = the same as computers)", kind: "range", min: 0, max: 24, step: 1 },
    { key: "columnsDesktop", label: "Side by side on computers", kind: "range", min: 1, max: 6, step: 1 },
    { key: "columnsMobile", label: "Mobile columns", kind: "range", min: 1, max: 2, step: 1 },
    { key: "stagger", label: "Hang the first two staggered on computers (one wide, one narrower and lower)", kind: "toggle", defaultValue: false },
    { key: "cardNumbers", label: "Number each card (01, 02…)", kind: "toggle", defaultValue: false },
    { key: "gridStyle", label: "Card look", kind: "select", options: [{ value: "", label: "Cards with space between them" }, { value: "ruled", label: "Ruled: cards share thin lines, like a table" }, { value: "plain", label: "Plain: cards close together, edge to edge" }, { value: "wall", label: "Wall: photos in joined cells from edge to edge, the first one large" }, { value: "names", label: "Names: a list of large names and prices beside one photo" }, { value: "band", label: "Colour band: up to four products standing on one colour, a very large word behind them" }, { value: "rows", label: "Big list: one line per product, its name very large" }, { value: "line", label: "On a line: products side by side on one floor" }, { value: "halves", label: "Two halves: a photo on one side, a plain list on the other" }] },
    { key: "bandWordAt", label: "Colour band: where the large word sits (the word is your title)", kind: "select", options: [{ value: "", label: "Top left" }, { value: "top-right", label: "Top right" }, { value: "bottom-left", label: "Bottom left" }, { value: "bottom-right", label: "Bottom right" }] },
    { key: "bandHeight", label: "Colour band: height", kind: "select", options: [{ value: "", label: "Fills the screen" }, { value: "short", label: "Shorter" }] },
    { key: "bandSizes", label: "Colour band: size of the products", kind: "select", options: [{ value: "", label: "One large, the rest smaller" }, { value: "even", label: "All the same" }] },
    { key: "bandWordColor", label: "Colour band: colour of the large word (empty = a shade of the band)", kind: "color" },
    { key: "lineScale", label: "On a line: how tall the products stand", kind: "select", options: [{ value: "", label: "To scale, when each product says its size" }, { value: "even", label: "All the same" }] },
    { key: "showLabels", label: "Two halves: a short word before each name (the category)", kind: "toggle", defaultValue: true },
    { key: "firstLarge", label: "Wall: the first product large", kind: "toggle", defaultValue: true },
    { key: "wordsAfter", label: "Wall: products before the cell of words (0 = the words come first)", kind: "range", min: 0, max: 24, step: 1 },
    { key: "showBar", label: "A row of your categories above it (Wall and Big list)", kind: "toggle", defaultValue: true },
    { key: "showPick", label: "Wall: one choice to pick at the end of that row, such as a size", kind: "toggle", defaultValue: true },
    { key: "pickName", label: "Wall: which choice (its name on your products, such as Size; empty = the one most of them have)", kind: "text" },
    { key: "leadImageUrl", label: "Big photo beside the products (three or more columns, Names, or Two halves)", kind: "image" },
    { key: "leadImageAlt", label: "Big photo description (alt text)", kind: "text" },
    { key: "leadLinkUrl", label: "Big photo goes to", kind: "link" },
    { key: "leadSide", label: "Big photo side", kind: "select", options: [{ value: "", label: "Left" }, { value: "right", label: "Right" }] },
    { key: "showSizes", label: "List each product's sizes beside its colours (products with a Size choice)", kind: "toggle", defaultValue: false },
    { key: "imageAspectRatio", label: "Cover aspect ratio", kind: "select", options: PHOTO_RATIO_OPTIONS },
    { key: "showCategoryTag", label: "Show category tag", kind: "toggle", defaultValue: true },
    { key: "showQuickAdd", label: "Show quick-add button", kind: "toggle", defaultValue: true },
    { key: "showPrices", label: "Show prices", kind: "toggle", defaultValue: true },
    { key: "showFormatLine", label: "Show format line", kind: "toggle", defaultValue: true },
    { key: "overlayColor", label: "Cover color overlay", kind: "color" },
    { key: "overlayOpacity", label: "Overlay opacity", kind: "range", min: 0, max: 1, step: 0.02 },
    { key: "overlayBlend", label: "Blend overlay into covers (duotone)", kind: "toggle" },
    { key: "grainOpacity", label: "Film grain", kind: "range", min: 0, max: 1, step: 0.05 },
    { key: "tagBg", label: "Tag background", kind: "color" },
    { key: "tagText", label: "Tag text color", kind: "color" },
  ],
  ShoppablePhotoSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "body", label: "Words", kind: "textarea", rows: 3 },
    { key: "imageUrl", label: "Photo", kind: "image" },
    { key: "imageAlt", label: "Photo description", kind: "text" },
    { key: "layout", label: "Words", kind: "select", options: [{ value: "words-above", label: "Above the photo" }, { value: "words-left", label: "Left of the photo" }, { value: "words-right", label: "Right of the photo" }, { value: "products", label: "Beside the photo, with its products" }, { value: "scene", label: "On the photo, which runs across the whole page with its products named under it" }] },
    { key: "sceneWords", label: "Across the whole page: where the words sit", kind: "select", options: [{ value: "", label: "On the photo" }, { value: "under", label: "Under the photo" }] },
    { key: "sceneLabel", label: "Across the whole page: open the first dot from the start", kind: "toggle", defaultValue: true },
    { key: "aspect", label: "Photo shape", kind: "select", options: [{ value: "landscape", label: "Landscape" }, { value: "wide", label: "Wide" }, { value: "square", label: "Square" }, { value: "portrait", label: "Portrait" }] },
    { key: "addText", label: "Add to bag button", kind: "text" },
    { key: "addedText", label: "Added message (read aloud by screen readers)", kind: "text" },
    { key: "soldOutText", label: "Sold out button", kind: "text" },
    { key: "viewText", label: "Button for products with choices", kind: "text" },
    { key: "closeText", label: "Close link", kind: "text" },
    { key: "showPrices", label: "Show prices", kind: "toggle", defaultValue: true },
  ],
  BuildBoxSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "body", label: "Words under the title", kind: "textarea", rows: 2 },
    { key: "columns", label: "Products per row (computer)", kind: "range", min: 2, max: 4, step: 1 },
    { key: "stepsLabel", label: "Steps (read aloud by screen readers)", kind: "text" },
    { key: "lastStepLabel", label: "Last step (checkout), computer", kind: "text" },
    { key: "lastStepShort", label: "Last step (checkout), phone", kind: "text" },
    { key: "boxTitle", label: "Box heading", kind: "text" },
    { key: "imageUrl", label: "Box photo", kind: "image" },
    { key: "imageAlt", label: "Box photo description", kind: "text" },
    { key: "emptyText", label: "Empty box", kind: "text" },
    { key: "totalLabel", label: "Total label", kind: "text" },
    { key: "soFarText", label: "After the total in the phone bar", kind: "text" },
    { key: "nextText", label: "Button to checkout", kind: "text" },
    { key: "note", label: "Line under the button", kind: "text" },
    { key: "addText", label: "Add button", kind: "text" },
    { key: "removeText", label: "Remove button", kind: "text" },
    { key: "inBoxText", label: "Label on a chosen product", kind: "text" },
    { key: "viewText", label: "Button for products with choices", kind: "text" },
    { key: "soldOutText", label: "Sold out button", kind: "text" },
    { key: "failedText", label: "Message when a product can't be added", kind: "text" },
    { key: "showFreeDelivery", label: "Show how far the bag is from free delivery (follows your shipping settings)", kind: "toggle", defaultValue: true },
    { key: "freeAwayText", label: "Words after the amount left for free delivery", kind: "text" },
    { key: "freeDoneText", label: "Words once delivery is free", kind: "text" },
    { key: "showPrices", label: "Show prices", kind: "toggle", defaultValue: true },
    { key: "showDescriptions", label: "Show each product's short line (computer)", kind: "toggle", defaultValue: true },
  ],
  LookbookSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "body", label: "Words", kind: "textarea", rows: 3 },
    { key: "layout", label: "Looks", kind: "select", options: [{ value: "row", label: "In a row" }, { value: "slider", label: "In a slider" }] },
    { key: "columns", label: "Looks per row (computer)", kind: "range", min: 2, max: 4, step: 1 },
    { key: "aspect", label: "Photo shape", kind: "select", options: [{ value: "portrait", label: "Portrait" }, { value: "square", label: "Square" }, { value: "landscape", label: "Landscape" }] },
    { key: "addText", label: "Add to bag button", kind: "text" },
    { key: "addedText", label: "Added message (read aloud by screen readers)", kind: "text" },
    { key: "soldOutText", label: "Sold out button", kind: "text" },
    { key: "viewText", label: "Button for products with choices", kind: "text" },
    { key: "closeText", label: "Close link", kind: "text" },
    { key: "showPrices", label: "Show prices", kind: "toggle", defaultValue: true },
  ],
  StaffNotesTableSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "backgroundColor", label: "Background color", kind: "color" },
    { key: "showCategory", label: "Show category column", kind: "toggle", defaultValue: true },
    { key: "showFormat", label: "Show format column", kind: "toggle", defaultValue: true },
    { key: "colTitleLabel", label: "Title column label", kind: "text" },
    { key: "colCategoryLabel", label: "Category column label", kind: "text" },
    { key: "colFormatLabel", label: "Format column label", kind: "text" },
    { key: "colNoteLabel", label: "Note column label", kind: "text" },
    { key: "fallbackLimit", label: "Books shown when no notes are added", kind: "range", min: 1, max: 24, step: 1 },
  ],
  FeaturedCollectionSection: [
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "productCategory", label: "Shop category", kind: "category", empty: "Blank = every book" },
    { key: "productSort", label: "Order", kind: "select", options: BOOK_SORT_OPTIONS },
    { key: "productLimit", label: "How many books", kind: "range", min: 1, max: 12, step: 1 },
    { key: "columnsDesktop", label: "Columns · desktop", kind: "range", min: 2, max: 6, step: 1 },
    { key: "columnsMobile", label: "Columns · phone", kind: "range", min: 1, max: 3, step: 1 },
    { key: "showPrices", label: "Show prices", kind: "toggle", defaultValue: true },
    { key: "viewAllText", label: "“View all” link text (blank = no link)", kind: "text" },
    { key: "align", label: "Title alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  BookSpotlightSection: [
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "productSlug", label: "The book", kind: "book", empty: "Blank = the book on a book page, else the first book" },
    { key: "quote", label: "Line of praise (optional)", kind: "textarea", rows: 3 },
    { key: "quoteSource", label: "Who said it", kind: "text" },
    { key: "showDescription", label: "Show the book's description", kind: "toggle", defaultValue: true },
    { key: "showPrice", label: "Show the price", kind: "toggle", defaultValue: true },
    { key: "ctaText", label: "Button text", kind: "text" },
    { key: "imagePosition", label: "Cover position", kind: "select", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
    { key: "accentColor", label: "Accent colour", kind: "color" },
  ],
  PraiseQuotesSection: [
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "stacked", label: "One under another" }, { value: "grid", label: "Grid of cards" }, { value: "beside", label: "Large, with a few words and a link beside it" }] },
    { key: "note", label: "Words beside the quote (that layout only)", kind: "textarea", rows: 2 },
    { key: "linkText", label: "Link under those words", kind: "text" },
    { key: "linkUrl", label: "Where that link goes", kind: "link" },
    { key: "quoteSize", label: "Quote size", kind: "select", options: [{ value: "sm", label: "Small" }, { value: "md", label: "Medium" }, { value: "lg", label: "Large" }] },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "accentColor", label: "Quote mark colour", kind: "color" },
  ],
  TeamSection: [
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Words under the title", kind: "textarea", rows: 2 },
    { key: "columns", label: "People in a row", kind: "range", min: 2, max: 4 },
    { key: "showPhotos", label: "Show photos", kind: "toggle", defaultValue: true },
    { key: "photoShape", label: "Photo shape", kind: "select", options: [{ value: "tall", label: "Tall" }, { value: "round", label: "Round" }] },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  TableSection: [
    { key: "title", label: "Title", kind: "text" },
    { key: "columns", label: "Columns", kind: "range", min: 2, max: 6, step: 1 },
    ...["First", "Second", "Third", "Fourth", "Fifth", "Sixth"].map((name, i) => ({ key: `h${i + 1}`, label: `${name} heading`, kind: "text" as const })),
    { key: "look", label: "Look", kind: "select", options: [{ value: "lines", label: "Lines between rows" }, { value: "rows", label: "Every other row tinted" }, { value: "box", label: "A box around every cell" }] },
    { key: "layout", label: "Title", kind: "select", options: [{ value: "", label: "Above the table" }, { value: "beside", label: "Beside the table" }] },
    { key: "boldFirst", label: "First column in bold", kind: "toggle", defaultValue: true },
    { key: "note", label: "Note under the table", kind: "textarea", rows: 2 },
    { key: "align", label: "Title alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  StockistsSection: [
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "subtitle", label: "Words under the title", kind: "textarea", rows: 2 },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "grid", label: "Columns" }, { value: "list", label: "One under another" }] },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
  ],
  ImageCollageSection: [
    { key: "title", label: "Title (optional)", kind: "text" },
    { key: "layout", label: "Layout", kind: "select", options: [{ value: "mosaic", label: "Mosaic (one big, the rest small)" }, { value: "stagger", label: "Staggered row" }, { value: "strip", label: "Even strip" }, { value: "opening", label: "Opening: big centred headline over a row of photos" }, { value: "tiles", label: "Tiles: photos and colour tiles with big words" }, { value: "joined", label: "Joined: large photos that touch, a big word on each" }] },
    { key: "photoHeight", label: "Photo height on computers (joined, 760 until set)", kind: "range", min: 240, max: 1200, step: 20, suffix: "px" },
    { key: "photoHeightPhone", label: "Photo height on phones (joined, 520 until set)", kind: "range", min: 200, max: 900, step: 10, suffix: "px" },
    { key: "wordSize", label: "Size of the words on the photos (joined, 64 until set)", kind: "range", min: 16, max: 160, step: 2, suffix: "px" },
    { key: "wordsAt", label: "Where the words sit (joined)", kind: "select", options: [{ value: "", label: "Top of the photo" }, { value: "bottom", label: "Bottom of the photo" }, { value: "under", label: "Under the photo, at reading size" }] },
    { key: "photosLayout", label: "How the photos sit (joined)", kind: "select", options: [{ value: "", label: "Side by side" }, { value: "lead", label: "The first across the whole row, the next two under it" }] },
    { key: "photosInside", label: "Keep them inside the page's margins (joined)", kind: "toggle", defaultValue: false },
    { key: "pageTop", label: "This is the top of the page (tiles)", kind: "toggle", defaultValue: false },
    { key: "joinAbove", label: "Sit right under the section above (tiles)", kind: "toggle", defaultValue: false },
    { key: "eyebrow", label: "Small line above the headline (opening)", kind: "text" },
    { key: "body", label: "Words under the headline (opening)", kind: "textarea", rows: 2 },
    { key: "ctaText", label: "Button words (opening)", kind: "text" },
    { key: "ctaUrl", label: "Button link (opening)", kind: "link" },
    { key: "secondaryCtaText", label: "Second button words (opening)", kind: "text" },
    { key: "secondaryCtaUrl", label: "Second button link (opening)", kind: "link" },
    { key: "gap", label: "Space between pictures", kind: "range", min: 0, max: 48, step: 2, suffix: "px" },
    { key: "showCaptions", label: "Show captions", kind: "toggle", defaultValue: true },
  ],
  PromoStripSection: [
    { key: "text", label: "Text", kind: "text" },
    { key: "linkText", label: "Link text (optional)", kind: "text" },
    { key: "linkUrl", label: "Link", kind: "link" },
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "size", label: "Text size", kind: "select", options: [{ value: "xs", label: "Extra small" }, { value: "sm", label: "Small" }, { value: "md", label: "Medium" }] },
  ],
  NewsletterPopupSection: [
    { key: "imageUrl", label: "Picture (optional)", kind: "image" },
    { key: "imageAlt", label: "Picture description", kind: "text" },
    { key: "eyebrow", label: "Small label above the title", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "description", label: "Invitation text", kind: "textarea", rows: 3 },
    { key: "placeholder", label: "Email box hint", kind: "text" },
    { key: "buttonLabel", label: "Button text", kind: "text" },
    { key: "successMessage", label: "Message after signing up", kind: "text" },
    { key: "errorMessage", label: "Message when the email isn't valid", kind: "text" },
    { key: "smallPrint", label: "Small print (optional)", kind: "text" },
  ],
  StickyAddToBagSection: [
    { key: "ctaText", label: "Button text", kind: "text" },
    { key: "optionsText", label: "Button text when the shopper must choose an edition or option", kind: "text" },
    { key: "soldOutText", label: "Text when sold out", kind: "text" },
    { key: "addedText", label: "Message after adding (read aloud by screen readers)", kind: "text" },
    { key: "showPrice", label: "Show the price", kind: "toggle", defaultValue: true },
    { key: "showOnPhonesOnly", label: "Only on phones and tablets", kind: "toggle" },
  ],
  EphemeraRowSection: [
    { key: "align", label: "Alignment", kind: "select", options: ALIGN_OPTIONS },
    { key: "gap", label: "Object gap", kind: "range", min: 8, max: 80, step: 4, suffix: "px" },
    { key: "ephemeraInkColor", label: "Ink colour (barcodes, spine shading)", kind: "color" },
    { key: "ephemeraFilmColor", label: "Film negative base colour", kind: "color" },
    { key: "ephemeraPaperColor", label: "Ticket colour (when a block has none)", kind: "color" },
  ],
};

/** A field's numeric limits: its own min/max for number and range fields, else the fallback (0–240 px spacing). */
export function fieldBounds(field: SectionFieldSchema, fallback = { min: 0, max: 240 }): { min: number; max: number } {
  if (field.kind !== "number" && field.kind !== "range") return fallback;
  return { min: field.min ?? fallback.min, max: field.max ?? fallback.max };
}

export function getSectionFields(type: string): SectionFieldSchema[] {
  return SECTION_FIELDS[type] || [];
}

/** A photo's web address, only for a photo that lives somewhere else: closed until asked for. */
function PhotoAddress({ label, value, onChange }: { label: string; value: any; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="studio-link-button studio-photo-address" onClick={() => setOpen(true)}>Use a web address</button>;
  return <input type="url" autoCorrect="off" autoCapitalize="none" spellCheck={false} aria-label={label} value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder="https://…" autoFocus
    className={`${fieldInputClass} mb-1.5`} />;
}

/** A photo in a list of settings: the photo, its two ways to change it side by side, then how it sits. */
function PhotoField({ label, fieldKey, value, record, onChange, onPatch, uploadFile }: {
  label: string; fieldKey: string; value: any; record?: any; onChange: (v: any) => void;
  onPatch?: (patch: Record<string, any>) => void; uploadFile?: (file: File) => Promise<string>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const media = useMediaPicker();
  const pick = async (file?: File) => {
    if (!file || (!uploadFile && !media)) return;
    setUploading(true);
    setUploadError("");
    try { await uploadIntoField(media, file, { fieldKey, record, onPatch, onChange, uploadFile }); }
    catch (err) { setUploadError(uploadErrorMessage(err)); }
    finally { setUploading(false); }
  };
  const fileInputId = useId();
  return <div className="studio-row studio-photo-field">
    <FieldName label={label} fieldKey={fieldKey} htmlFor={fileInputId} />
    {value && <img className="studio-photo-field-now" src={value} alt="" />}
    <input id={fileInputId} aria-label={label} ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; void pick(file); }} />
    <div className="studio-photo-field-ways">
      <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}><ImageIcon size={14} aria-hidden /> {uploading ? "Uploading…" : "Upload image"}</button>
      <MediaLibraryButton fieldKey={fieldKey} label={label} record={record} onPatch={onPatch} onChange={onChange} />
    </div>
    {uploadError && <p role="alert" className="studio-upload-error">{uploadError}</p>}
    {onPatch && value && <ImageStyleControls fieldKey={fieldKey} record={record} onPatch={onPatch} imageUrl={value} />}
    <PhotoAddress label={label} value={value} onChange={onChange} />
  </div>;
}

export function SectionFieldEditor({
  field,
  value,
  onChange,
  uploadFile,
  settings,
  onPatch,
}: {
  field: SectionFieldSchema;
  value: any;
  onChange: (v: any) => void;
  uploadFile?: (file: File) => Promise<string>;
  // Full section settings + a sibling-key patcher, used only by `kind: "image"`
  // for the companion `${field.key}__suffix` image-style keys (focal point,
  // fit, filter, overlay, hover zoom). Optional — omitting them just hides
  // the "Image style" panel, the plain URL field still works.
  settings?: any;
  onPatch?: (patch: Record<string, any>) => void;
}) {
  const inputId = useId();
  const labelEl = (
    <FieldName label={field.label} fieldKey={field.key} htmlFor={["text", "textarea", "html", "number", "range", "date", "toggle"].includes(field.kind) ? inputId : undefined} />
  );

  if (isPickerKind(field.kind)) {
    const picker = field as PickerFieldSchema;
    return <PickerField kind={picker.kind} label={picker.label} value={value} onChange={onChange} emptyText={picker.empty} />;
  }

  switch (field.kind) {
    case "text":
      return (
        <div className="studio-row">
          {labelEl}
          <input id={inputId} aria-label={field.label} placeholder={(field as { placeholder?: string }).placeholder}
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className={fieldInputClass}
          />
        </div>
      );
    case "textarea":
    case "html":
      return (
        <div className="studio-row">
          {labelEl}
          <textarea id={inputId} aria-label={field.label}
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            rows={field.kind === "html" ? 6 : (field as any).rows || 3}
            className={`${fieldInputClass} resize-y ${
              field.kind === "html" ? "font-mono" : ""
            }`}
          />
        </div>
      );
    case "richtext":
      return (
        <div className="studio-row">
          {labelEl}
          <RichTextEditor
            value={value || ""}
            onChange={onChange}
            uploadFile={uploadFile}
            placeholder="Write content here..."
          />
        </div>
      );
    case "color":
      return (
        <div className="studio-row" data-beside>
          {labelEl}
          <ColorField label={field.label} value={value} onChange={onChange} tidy />
        </div>
      );
    case "number":
      return (
        <div className="studio-row" data-beside>
          {labelEl}
          <input id={inputId} aria-label={field.label}
            type="number"
            placeholder={UNSET_OPTION_LABEL}
            value={value ?? ""}
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
            className={fieldInputClass}
          />
        </div>
      );
    case "range": {
      // Unset = the theme/section default applies; show that instead of pretending it is the minimum.
      const unset = value === undefined || value === null || value === "";
      const current = unset ? field.min : value;
      return (
        <div className="studio-row" data-beside data-range data-unset={unset || undefined}>
          {labelEl}
          <span className="studio-row-value">{unset ? "Auto" : <>{current}{field.suffix || ""}</>}</span>
          <input id={inputId} aria-label={field.label}
            type="range"
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={current}
            onChange={(e) => onChange(Number(e.target.value))}
            className="studio-row-slider"
            style={{ "--at": `${((Number(current) - field.min) / ((field.max - field.min) || 1)) * 100}%` } as React.CSSProperties}
          />
        </div>
      );
    }
    case "select": return <div className="studio-row" data-beside={!CHOICE_ART[field.key] && choicesFit(field.options) || undefined}>{labelEl}<SelectInput field={field} value={value} onChange={onChange} /></div>;
    case "toggle": {
      const on = Boolean(value ?? (field as any).defaultValue);
      return (
        <div className="studio-row" data-beside data-switch>
          {labelEl}
          <button
            id={inputId}
            type="button"
            role="switch" aria-checked={on} aria-label={field.label}
            onClick={() => onChange(!on)}
            className="studio-toggle"
            data-on={on || undefined}
          >
            <span className="studio-toggle-thumb" />
          </button>
        </div>
      );
    }
    case "date":
      return (
        <div className="studio-row">
          {labelEl}
          <input id={inputId} aria-label={field.label}
            type="datetime-local"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className={fieldInputClass}
          />
        </div>
      );
    case "image": return <PhotoField label={field.label} fieldKey={field.key} value={value} record={settings} onChange={onChange} onPatch={onPatch} uploadFile={uploadFile} />;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Page Templates registry
// ─────────────────────────────────────────────────────────────────────────────

export type PreviewModeId =
  | "homepage"
  | "shop"
  | "product"
  | "collection"
  | "page"
  | "cart"
  | "wishlist"
  | "account"
  | "tracking"
  | "bookings"
  | "events"
  | "classes"
  | "support"
  | "membership"
  | "rentals"
  | "sets"
  | "journal";

export type PageTemplateMeta = {
  id: string;
  label: string;
  description: string;
  previewMode: PreviewModeId;
  /** Set on per-page templates ("page:<slug>") so the preview opens that page. */
  pageSlug?: string;
};

export const PAGE_TEMPLATES: PageTemplateMeta[] = [
  { id: "heroPage", label: "Home", description: "Sections shown on your website's home page.", previewMode: "homepage" },
  { id: "storefront", label: "Shop page", description: "Your products, with sections above and below them.", previewMode: "shop" },
  { id: "productPage", label: "Product", description: "Sections shown on individual product pages.", previewMode: "product" },
  { id: "collectionPage", label: "Category pages", description: "The shop page for one category at a time. It follows the shop page.", previewMode: "collection" },
  { id: "cartPage", label: "Checkout", description: "Where customers pay. The bag beside it follows its own settings.", previewMode: "cart" },
  { id: "page", label: "Custom Pages", description: "Default sections for editorial/custom pages.", previewMode: "page" },
  { id: "page404", label: "404", description: "Sections shown when a URL is not found.", previewMode: "homepage" },
  { id: "wishlistPage", label: "Wishlist", description: "Saved books and wishlist sections.", previewMode: "wishlist" },
  { id: "accountPage", label: "Customer account", description: "Sign-in, profile and order-history sections.", previewMode: "account" },
  { id: "trackingPage", label: "Order tracking", description: "Order lookup and tracking sections.", previewMode: "tracking" },
  { id: "bookingsPage", label: "Book a time", description: "The page where customers book a time with you.", previewMode: "bookings" },
  { id: "eventsPage", label: "Events", description: "The page where customers see your events and get tickets.", previewMode: "events" },
  { id: "classesPage", label: "Classes", description: "The page where customers see your timetable and sign up for a class.", previewMode: "classes" },
  { id: "supportPage", label: "Support", description: "The page where people give your shop a gift, and their thank-you.", previewMode: "support" },
  { id: "membershipPage", label: "Membership", description: "The page listing your membership plans, where people join.", previewMode: "membership" },
  { id: "rentalsPage", label: "Rentals", description: "The page where people rent your things by the hour or the day.", previewMode: "rentals" },
  { id: "setsPage", label: "Pick a set", description: "The shelf of an offer like Any three for $60.", previewMode: "sets" },
  { id: "journalPage", label: "Blog", description: "The page that lists your posts, and each post.", previewMode: "journal" },
];

/**
 * Static page templates plus one dynamic template per published custom page
 * ("page:<slug>"). A per-page template's sections are stored at
 * `design["page:<slug>"].sections`; the storefront (`PageView`) renders them
 * when present and falls back to the shared `design.page.sections` otherwise —
 * fully backward compatible.
 */
export function buildPageTemplates(pages: any[], options: { includeDrafts?: boolean } = {}): PageTemplateMeta[] {
  // Studio also lists unpublished pages, so their sections can be designed before they go live.
  const pageTemplates = (pages || [])
    .filter((p: any) => p?.slug && (p?.status === "published" || options.includeDrafts))
    .map((p: any) => ({
      id: `page:${p.slug}`,
      label: p.status === "published" ? p.title || p.slug : `${p.title || p.slug} (draft)`,
      description: `Sections for the "${p.title || p.slug}" page (overrides Custom Pages when set).`,
      previewMode: "page" as PreviewModeId,
      pageSlug: p.slug,
    }));
  return [...PAGE_TEMPLATES, ...pageTemplates];
}
