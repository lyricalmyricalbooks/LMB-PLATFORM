export type BookPhoto = {
  url: string;
  altText?: string;
};

export type Variant = {
  id: string;
  name: string;
  price: number;
  stock: number;
  stockLevel?: number;
  photoUrl?: string;
  sku?: string;
  weight?: string;
  /** The variant's picks for a product with options (plan 10.2), e.g. { Size: "M", Colour: "Black" }. */
  options?: Record<string, string>;
};

export type Book = {
  /** Products round two, step 13: when a Coming soon product goes on sale by itself (ISO time; src/shared/launchDay.ts). */
  launchAt?: string;
  metaTitle?: string;
  metaDescription?: string;
  /** Marks of the words an AI wrote (src/shared/aiWords.ts), so Google's listing can say so. */
  aiWords?: Record<string, string>;
  seoImage?: string;
  seoNoindex?: boolean;
  /** Books › edit › Search (SEO) › Artist links: each credited person's official website. */
  creatorLinks?: { name: string; url: string }[];
  /** Books › edit › Details › Artist bio: shown in the book page's Artist bio tab. */
  artistBio?: string;
  /** What the product is (plan 10.3, src/shared/productOptions.ts): none = a printed book. */
  kind?: string;
  /** Options such as Size and Colour (plan 10.2); each variant carries its picks. */
  options?: { name: string; values: string[] }[];
  /** Products that aren't books: material, care and a size guide (text and/or a picture) for the Size guide tab. */
  material?: string;
  care?: string;
  sizeChart?: string;
  sizeChartPhoto?: string;
  /** Google Shopping, clothing and shoes only (plan 10.21): who the product is for and its age group. Blank = unisex adult. */
  googleGender?: "male" | "female" | "unisex";
  googleAgeGroup?: "newborn" | "infant" | "toddler" | "kids" | "adult";
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  isbn?: string;
  sku?: string;
  retailPrice: number;
  costPrice?: number;
  stockLevel: number;
  format?: string;
  dimensions?: string;
  weight?: string;
  language?: string;
  status?: string;
  isFeatured?: boolean;
  /** Older records stored the flag as `featured`; still read as a fallback. */
  featured?: boolean;
  scheduleDate?: string;
  categories?: string[];
  photos?: BookPhoto[];
  stripePriceId?: string;
  slug?: string;
  isOnSale?: boolean;
  salePrice?: number;
  variants?: Variant[];
  shippingProfileId?: string;
  authorId?: string;
  relatedBookIds?: string[];
  edition?: string;
  pageCount?: number;
  publisher?: string;
  publishDate?: string;
  /** Answers to the shop's custom book fields (Books › Book fields), keyed by field key. */
  custom?: Record<string, string>;
};

export type { LocalFulfillmentAddress, PickupLocation, DeliveryZone, LocalFulfillmentConfig } from "../../../shared/localFulfillment";
import type { LocalFulfillmentConfig } from "../../../shared/localFulfillment";

export type SiteSettings = {
  localFulfillment?: LocalFulfillmentConfig;
  /** The owner's collections (Products › Collections, products round two step 9); read through shopCollections(). */
  collections?: unknown;
  /** Products › Filters: the owner's names, order, switches and colour groups (catalogFilters.ts `shopFilterSettings`). */
  shopFilters?: unknown;
  /** Settings › Shipping › Returns (shared/returnRequests): off unless the press turns it on. */
  /** Countries where checkout shows live carrier prices (functions/liveRateHint.js); search engines get no price there. */
  liveRateCountries?: string[];
  returns?: { enabled: boolean; windowDays: number; postage?: "" | "shopper" | "shop" };
  announcements?: Array<{ message: string }>;
  maintenance?: { enabled: boolean; message: string };
  /** Most copies one shopper can have set aside at checkout (functions/stockHolds.js). */
  stockHolds?: { perBook: number; units: number; orders: number };
  domain?: { subdomain: string; custom: string };
  info?: { name: string; description: string; website: string; email?: string };
  inventory?: { tracking: boolean; overselling: boolean };
  checkout?: { requirePhone: boolean };
  assets?: { profileUrl: string; faviconUrl: string };
  location?: { street: string; city: string; state: string; zip: string; country: string };
  localization?: { timezone: string; currency: string };
  aiShield?: { blockTraining: boolean; blockShopping: boolean };
  policies?: { shipping: string; returns: string; privacy: string; terms: string; legal: string };
  communications?: {
    orderReceipts: boolean;
    shippingStatus: boolean;
    abandonedCart: boolean;
    receiptMessage: string;
    newOrderNotifications: boolean;
  };
  payments?: {
    shippo?: {
      apiToken?: string;
    };
    stripe: {
      connected: boolean;
      email: string;
      publicKey?: string;
      applePay: boolean;
      googlePay: boolean;
      afterpay: boolean;
      affirm: boolean;
      klarna: boolean;
      subscriptions: boolean;
    };
    paypal: {
      connected: boolean;
      email: string;
      clientId?: string;
      venmo: boolean;
      buyNowPayLater: boolean;
    };
  };
  taxes?: {
    rates: Array<{ country: string; rate: string | number }>;
  };
    design?: {
      primaryColor?: string;
      font?: string;
      logoUrl?: string;
      logoText?: string;
      logoColor?: string;
      logoTint?: boolean;
      logoHeight?: number;
      logoPosition?: "left" | "center" | "right";
      faviconUrl?: string;
      categories?: string[];
      headerLinks?: {
        showEnterArchive?: boolean;
        showBag?: boolean;
        showSys?: boolean;
      };
      storefront?: any;
      hero?: any;
      [key: string]: any;
    };
    draftDesign?: any;
  };

export type Page = {
  id: string;
  title: string;
  slug: string;
  body: string;
  /** "members": published for signed-in members only (Memberships beta); "password": for people with the page's
   *  password (plan phase 5). No rule lets a shopper read either. */
  status: "published" | "draft" | "members" | "password";
  /** A password page's password, as the admin reads it from admin-only pagePasswords/{id}; never saved on the page. */
  password?: string;
  showInNav: boolean;
  /** Linked from the footer only (Studio › Pages › Where the link shows › Footer only); ignored when showInNav is on. */
  showInFooter?: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  // SEO fields
  seoTitle?: string;
  metaDescription?: string;
  /** Sharing image (social cards, search); blank = the page's first picture, else the site's share image. */
  seoImage?: string;
  /** A starter's own sample words (plan "Starters on par", step 2): Studio says so until the owner saves the page. */
  sample?: boolean;
  /** "post": a blog post (Studio › Pages › New post). Listed newest first by Blog posts sections and on pages that list
   *  posts; never in the menus by default. Missing = an ordinary page. */
  kind?: "page" | "post";
  /** A post's date, YYYY-MM-DD (blank = the day it was created). */
  publishedOn?: string;
  /** A post's short summary on its card (blank = its opening words). */
  excerpt?: string;
  /** A post's cover photo, on its card and above its words (blank = its first picture). */
  coverImage?: string;
  /** A post's author line ("By …"); blank = none. */
  author?: string;
  /** A post's tags, shown on it and used to filter the blog page (?tag=). */
  tags?: string[];
  /** This page lists every published post under its words (the blog page; the Journal starter turns it on). */
  listsPosts?: boolean;
  /** A post readers may comment on (firestore.rules commentablePost); comments wait for the owner. */
  commentsOn?: boolean;
};
