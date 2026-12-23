import { isVideoItem } from '../features/site/bookVideo';
import { preorderActive, releaseDateOf } from '../features/site/preorder';
import { comingSoonActive } from '../features/site/comingSoon';
import type { Book } from '../features/site/types';
import { formatKey } from '../features/site/CatalogControls';
import { descriptionPlainText } from '../features/site/descriptionLinks';
import { describedAlt } from '../features/site/photoAlt';
import { canonicalUrl } from './canonicalUrl';
import { homeCountryName } from '../../lib/shopProfile';
import { detailAttributes, googleCategory, gtinOf, shopOffset } from '../features/site/merchantFeed.mjs';
import { autoBookSeo, bookCreators, bookMetadata, fittingTitle, leadSentences, searchText, sentenceCount, snippet } from '../../shared/searchWords';
export { autoBookSeo, bookCreators, bookMetadata, fittingTitle, leadSentences, searchText, sentenceCount, snippet };
import { productFacts } from '../features/site/detailRows';
import { isBookKind, photoChoice, productKind, productOptions } from '../../shared/productOptions';
import { saleWindowOpen, variantSalePrice } from '../../shared/promotions';
import { quoteShipping, type ShippingItem } from '../../shared/shippingEngine';
import { findCountry } from '../../shared/shippingZones';
import { returnsPromise, type ReturnPostage } from '../../shared/returnRequests';

export { canonicalUrl };

export type CreatorLink = { name: string; url: string };

/** Books › edit › Search (SEO) › Artist links: the official website (or other profile) of each person credited.
 *  Only http(s) addresses with a name are kept, at most 10. */
export function creatorLinks(book: Partial<Book> & Record<string, any>): CreatorLink[] {
  const raw = Array.isArray(book?.creatorLinks) ? book.creatorLinks : [];
  const out: CreatorLink[] = [];
  for (const item of raw) {
    const name = searchText(item?.name);
    const href = typeof item?.url === 'string' ? item.url.trim() : '';
    if (!name || !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(href)) continue;
    try { out.push({ name, url: new URL(href).href }); } catch { /* not an address */ }
    if (out.length >= 10) break;
  }
  return out;
}

const sameName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0;

/** Schema.org people for a book: each credited creator, with their own website as `url`/`sameAs` so Google can
 *  tie the book to the person it already knows. Links naming nobody in the credit become contributors. */
export function creatorPeople(book: Partial<Book> & Record<string, any>) {
  const links = creatorLinks(book);
  const names = searchText(book.authorName) ? [searchText(book.authorName)] : bookCreators(book);
  const person = (name: string) => {
    const urls = [...new Set(links.filter(l => sameName(l.name, name)).map(l => l.url))];
    return { '@type': 'Person', name, ...(urls.length ? { url: urls[0], sameAs: urls } : {}) };
  };
  const others = [...new Set(links.filter(l => !names.some(n => sameName(n, l.name))).map(l => l.name))];
  return { authors: names.map(person), contributors: others.map(person) };
}

/** Does this text name the person, ignoring case and accents? */
export function namesCreator(text: string, name: string): boolean {
  const plain = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
  return !!name && plain(text).includes(plain(name));
}

/** The tab/search title a book gets when the owner wrote none: "Title by Author" while that stays short
 *  (`byline` is Text & labels › Site & sharing › Book page title with author), else just the title. */
export function defaultBookTitle(book: Partial<Book> & Record<string, any>, byline: (title: string, author: string) => string, max = 50): string {
  const title = searchText(book.title);
  const creators = bookCreators(book);
  if (!title || !creators.length) return title;
  const withAuthor = byline(title, creators.join(', ')).replace(/\s+/g, ' ').trim();
  return withAuthor && withAuthor.length <= max ? withAuthor : title;
}

/** Search and sharing fills itself in (sizes and colours plan step 12): after an edit to the name, description or
 *  author, the search title and summary follow it while each is blank or still what was written for the owner.
 *  A search title or summary the owner wrote themselves is never touched. */
const SEO_SOURCES = new Set(['title', 'description', 'authorName', 'subtitle', 'contributors', 'edition', 'format', 'pageCount', 'publisher']);
export function followAutoSeo<T extends Record<string, any>>(prev: T, next: T, field: string, siteName = ''): T {
  if (!SEO_SOURCES.has(field)) return next;
  const before = autoBookSeo(prev, siteName), after = autoBookSeo(next, siteName);
  const follows = (current: unknown, was: string) => !searchText(String(current ?? "")) || searchText(String(current ?? "")) === was;
  let out = next;
  if (after.metaTitle !== before.metaTitle && follows(prev.metaTitle, before.metaTitle)) out = { ...out, metaTitle: after.metaTitle };
  if (after.metaDescription !== before.metaDescription && follows(prev.metaDescription, before.metaDescription)) out = { ...out, metaDescription: after.metaDescription };
  return out;
}

/** A valid ISBN-13 (978/979, correct check digit) without hyphens, or ''. Never invented. */
export function isbn13(value: unknown): string {
  const digits = String(value ?? '').replace(/[\s-]/g, '');
  if (!/^97[89]\d{10}$/.test(digits)) return '';
  const sum = [...digits.slice(0, 12)].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(digits[12]) ? digits : '';
}

const BOOK_FORMATS: Record<string, string> = { paperback: 'Paperback', hardcover: 'Hardcover', ebook: 'EBook', audiobook: 'AudiobookFormat' };

/** The edition facts the catalog actually holds, as schema.org Book properties. */
function bookFacts(book: Book & Record<string, any>) {
  const format = BOOK_FORMATS[formatKey(book.format) || ''];
  const pages = Math.floor(Number(book.pageCount));
  const date = typeof book.publishDate === 'string' && /^\d{4}(-\d{2}(-\d{2})?)?/.test(book.publishDate) ? book.publishDate.match(/^\d{4}(-\d{2}(-\d{2})?)?/)![0] : '';
  const gtin = isbn13(book.isbn);
  return {
    ...(format ? { bookFormat: `https://schema.org/${format}` } : {}),
    ...(pages > 0 ? { numberOfPages: pages } : {}),
    ...(date ? { datePublished: date } : {}),
    ...(searchText(book.edition) ? { bookEdition: searchText(book.edition) } : {}),
    ...(gtin ? { gtin13: gtin } : {}),
  };
}

export type SeoReview = { authorName?: string; rating?: number; title?: string; body?: string; createdAt?: string };

const absolute = (value: string, base: string) => { try { return new URL(value, base).href; } catch { return ''; } };
/**
 * A photo, film or link address for structured data. Unlike a page's own address (canonicalUrl) it keeps what follows the
 * `?`: an uploaded photo doesn't open without it. A site-relative address is read against `base`; anything that isn't a
 * web address gives '', so a page never fails to draw over one bad photo.
 */
const webAddress = (value: string | undefined, base?: string) => {
  try { const url = new URL(String(value || '').trim(), base); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch { return ''; }
};

/** Star rating + a few review snippets, only from approved shopper reviews. Never invented. */
export function ratingData(reviews: SeoReview[] = [], summary?: { count: number; average: number } | null) {
  const rated = reviews.filter(r => Number(r.rating) >= 1 && Number(r.rating) <= 5);
  if (!rated.length) return {};
  // The star rating covers every approved review (Firestore's count/average), not just the page of snippets read here.
  const real = summary && summary.count >= rated.length && summary.average >= 1 && summary.average <= 5 ? summary : null;
  const average = real ? real.average : rated.reduce((sum, r) => sum + Number(r.rating), 0) / rated.length;
  const review = rated.filter(r => searchText(r.body) && searchText(r.authorName)).slice(0, 5).map(r => ({
    '@type': 'Review',
    author: { '@type': 'Person', name: searchText(r.authorName) },
    reviewRating: { '@type': 'Rating', ratingValue: Number(r.rating), bestRating: 5, worstRating: 1 },
    ...(searchText(r.title) ? { name: searchText(r.title) } : {}),
    reviewBody: searchText(r.body).slice(0, 1000),
    ...(r.createdAt && /^\d{4}-\d{2}-\d{2}/.test(r.createdAt) ? { datePublished: r.createdAt.slice(0, 10) } : {}),
  }));
  return {
    aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(average.toFixed(1)), reviewCount: real ? real.count : rated.length, bestRating: 5, worstRating: 1 },
    ...(review.length ? { review } : {}),
  };
}

/** Google shows these trails instead of the raw URL in results. */
export function breadcrumbData(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.filter(i => i.name && i.url).map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: canonicalUrl(item.url) })),
  };
}

/** A shop category as a list of the books in it. */
export function collectionStructuredData(options: { name: string; description?: string; url: string; books: { name: string; url: string; image?: string }[] }) {
  const url = canonicalUrl(options.url);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': url + '#collection',
    url,
    name: options.name,
    ...(options.description ? { description: searchText(options.description) } : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: Math.min(options.books.length, 30),
      itemListElement: options.books.slice(0, 30).map((book, index) => ({
        '@type': 'ListItem', position: index + 1, url: canonicalUrl(book.url), name: book.name,
        ...(book.image ? { image: absolute(book.image, url) } : {}),
      })),
    },
  };
}

/** The shop itself (brand panel) and the website, linked by @id. */
/** Text & labels › Site & sharing › What the shop publishes: a comma-separated list, trimmed and de-duplicated. */
export function seoTopicList(raw: unknown): string[] {
  const seen = new Set<string>();
  return String(raw ?? '').split(/[,\n]/).map(t => searchText(t)).filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, 20);
}

/** Text & labels › Site & sharing › Other places the shop is listed: one https link per line (or comma-separated). */
export function profileLinks(raw: unknown): string[] {
  return [...new Set(String(raw ?? '').split(/[\s,]+/).map(v => v.trim()).filter(v => /^https:\/\/[^/\s]+\.[^/\s]+/i.test(v)))].slice(0, 20);
}

const SHOP_SCHEMA_BY_SELLS: Record<string, string> = {
  books: 'BookStore',
  zines: 'BookStore',
  comics: 'BookStore',
  mix: 'BookStore',
  clothing: 'ClothingStore',
  shoes: 'ShoeStore',
  jewelry: 'JewelryStore',
  music: 'MusicStore',
  hair: 'HairSalon',
  wellness: 'HealthAndBeautyBusiness',
  fitness: 'ExerciseGym',
  lessons: 'LocalBusiness',
  studio: 'LocalBusiness',
  services: 'LocalBusiness',
  prints: 'Store',
  mixed: 'Store',
  other: 'Store',
};

/** Maps `settings.sells` to the most specific Schema.org LocalBusiness/Store subtype (defaults to BookStore). */
export function schemaTypeForShop(sells?: unknown): string {
  const key = String(sells ?? '').trim().toLowerCase();
  return SHOP_SCHEMA_BY_SELLS[key] || 'BookStore';
}

export function siteStructuredData(options: {
  name: string;
  url: string;
  description?: string;
  logo?: string;
  sameAs?: unknown[];
  topics?: string[];
  email?: string;
  area?: { city?: string; region?: string; country?: string };
  sells?: unknown;
  telephone?: string;
  priceRange?: string;
  geo?: { lat?: number; lng?: number };
  openingHours?: Array<{ days: string[]; opens: string; closes: string }>;
  services?: Array<{ name: string; price?: number; currency?: string }>;
  searchUrlTemplate?: string;
  returnPolicy?: ReturnType<typeof shopReturnPolicyData>;
}) {
  const url = canonicalUrl(options.url);
  const sameAs = [...new Set((options.sameAs || []).filter((v): v is string => typeof v === 'string' && /^https:\/\//i.test(v.trim())).map(v => v.trim()))];
  const logo = options.logo ? absolute(options.logo, url) : '';
  const email = searchText(options.email);
  const telephone = searchText(options.telephone);
  const priceRange = searchText(options.priceRange);
  // Town, province and country only: the shop's street address is not published to search engines.
  const area = { addressLocality: searchText(options.area?.city), addressRegion: searchText(options.area?.region), addressCountry: searchText(options.area?.country) };
  const hasArea = Object.values(area).some(Boolean);
  const lat = Number(options.geo?.lat);
  const lng = Number(options.geo?.lng);
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  const hours = (options.openingHours || [])
    .filter(h => h && Array.isArray(h.days) && h.days.length && h.opens && h.closes)
    .map(h => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.days, opens: h.opens, closes: h.closes }));
  const offerCatalog = options.services?.length
    ? {
        '@type': 'OfferCatalog',
        name: `${options.name} Services`,
        itemListElement: options.services.slice(0, 30).map(s => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: searchText(s.name) },
          ...(Number.isFinite(Number(s.price)) && Number(s.price) >= 0
            ? { price: Number(s.price).toFixed(2), priceCurrency: String(s.currency || 'CAD').toUpperCase() }
            : {}),
        })),
      }
    : null;
  const searchTarget = typeof options.searchUrlTemplate === 'string' && /^https?:\/\//i.test(options.searchUrlTemplate)
    ? options.searchUrlTemplate
    : '';
  return [
    {
      '@context': 'https://schema.org',
      '@type': schemaTypeForShop(options.sells),
      '@id': url + '#organization',
      name: options.name,
      url,
      ...(options.description ? { description: searchText(options.description) } : {}),
      ...(logo ? { logo, image: logo } : {}),
      ...(sameAs.length ? { sameAs } : {}),
      ...(options.topics?.length ? { knowsAbout: options.topics } : {}),
      ...(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? { email } : {}),
      ...(telephone ? { telephone } : {}),
      ...(priceRange ? { priceRange } : {}),
      ...(hasArea ? { address: { '@type': 'PostalAddress', ...Object.fromEntries(Object.entries(area).filter(([, v]) => v)) } } : {}),
      ...(hasGeo ? { geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng } } : {}),
      ...(hours.length ? { openingHoursSpecification: hours } : {}),
      ...(offerCatalog ? { hasOfferCatalog: offerCatalog } : {}),
      ...(options.returnPolicy ? { hasMerchantReturnPolicy: options.returnPolicy } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': url + '#website',
      name: options.name,
      url,
      publisher: { '@id': url + '#organization' },
      ...(searchTarget
        ? {
            potentialAction: {
              '@type': 'SearchAction',
              target: searchTarget,
              'query-input': 'required name=search_term_string',
            },
          }
        : {}),
    },
  ];
}

function creatorProps(book: Book & Record<string, any>) {
  const { authors, contributors } = creatorPeople(book);
  // A single legacy `authorName` stays one object, as before; the Author / contributors box gives a list.
  return {
    ...(authors.length ? { author: searchText(book.authorName) ? authors[0] : authors } : {}),
    ...(contributors.length ? { contributor: contributors } : {}),
  };
}

/** The shop as a schema.org reference: the same @id as the home page's BookStore, so Google joins book and shop. */
function shopRef(name: string, shopUrl?: string) {
  const url = shopUrl ? canonicalUrl(shopUrl) : '';
  return { '@type': 'Organization', ...(url ? { '@id': url + '#organization', url } : {}), name };
}

/** "Night Books", "night", "Night Books (Toronto)" all name the shop "Night Books"; a co-publisher does not. */
function namesShop(publisher: string, shop: string) {
  const key = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const p = key(publisher), s = key(shop);
  const core = s.replace(/\s(books|press|editions|publishing)$/, '');
  return !!p && !!core && (p === s || p === core || p.startsWith(s + ' ') || p.startsWith(core + ' '));
}

/** The shop's returns rule for Google, from what the owner promised (shared/returnRequests.ts returnsPromise): blank =
 *  left out, 0 = no returns, N = N days to send it back by mail, with who pays the postage when the owner said.
 *  Needs the shop's two-letter country. */
export function returnPolicyData(days: number | string | null | undefined, countryCode: string | undefined, postage: ReturnPostage = '') {
  const text = String(days ?? '').trim();
  const country = String(countryCode ?? '').trim().toUpperCase();
  if (!text || !/^[A-Z]{2}$/.test(country) || !/^\d{1,3}$/.test(text)) return null;
  const n = Number(text);
  if (n > 365) return null;
  return n === 0
    ? { '@type': 'MerchantReturnPolicy', applicableCountry: country, returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' }
    : {
        '@type': 'MerchantReturnPolicy', applicableCountry: country, returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: n, returnMethod: 'https://schema.org/ReturnByMail',
        ...(postage ? { returnFees: `https://schema.org/${postage === 'shop' ? 'FreeReturn' : 'ReturnFeesCustomerResponsibility'}` } : {}),
      };
}

/** The whole shop's returns rule, on the home page and the Returns policy page: the rule above plus a link to the written
 *  policy, or the link alone when the owner wrote a policy and never set a number of days. Null when they said nothing. */
export function shopReturnPolicyData(policy: ReturnType<typeof returnPolicyData>, policyUrl?: string) {
  if (!policy && !policyUrl) return null;
  return { '@type': 'MerchantReturnPolicy', ...policy, ...(policyUrl ? { merchantReturnLink: policyUrl } : {}) };
}

/** shopReturnPolicyData from the public settings: the returns setting, the shop's country and the written policy. */
export function shopReturnsFrom(settings: any, siteBase: string) {
  const { days, postage } = returnsPromise(settings);
  const written = typeof settings?.policies?.returns === 'string' && settings.policies.returns.trim();
  const country = findCountry(settings?.location?.country || homeCountryName())?.code;
  return shopReturnPolicyData(returnPolicyData(days, country, postage), written ? new URL('page/policy-returns', siteBase).href : undefined);
}

/** The shop's name and address with only its returns rule, for the Returns policy page: the same @id as the home page. */
export function returnsPageData(options: { name: string; url: string; sells?: unknown; returnPolicy: NonNullable<ReturnType<typeof shopReturnPolicyData>> }) {
  const url = canonicalUrl(options.url);
  return { '@context': 'https://schema.org', '@type': schemaTypeForShop(options.sells), '@id': url + '#organization', name: options.name, url, hasMerchantReturnPolicy: options.returnPolicy };
}

/**
 * A sale on one offer: the price it is shown against, struck through as on the page, and the sale's last moment in the
 * shop's own time when the owner gave it an end date. Google stops showing the sale price then, even before it reads the
 * page again. Nothing for a product that isn't on a real sale.
 */
export function saleData(book: Record<string, any>, price: number, regular: number | undefined, currency: string, now: Date = new Date()) {
  if (!(Number(regular) > price) || !(price > 0)) return {};
  const end = book?.isOnSale && saleWindowOpen(book, now) ? String(book.saleEndsAt || '').slice(0, 10) : '';
  return {
    ...(/^\d{4}-\d{2}-\d{2}$/.test(end) ? { priceValidUntil: `${end}T23:59:59${shopOffset(end)}` } : {}),
    priceSpecification: { '@type': 'UnitPriceSpecification', priceType: 'https://schema.org/StrikethroughPrice', price: Number(regular).toFixed(2), priceCurrency: currency },
  };
}

const GOOGLE_CATEGORIES = 'https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt';

/** The product's category in Google's own list, the one its Google Shopping entry uses where the page can know it, and the
 *  shop's fuller name for its kind ("Apparel & Accessories > Clothing > ... > T-Shirts") as plain words. */
export function categoryData(book: Record<string, any>): { category?: any } {
  const google = googleCategory(book?.format, productKind(book), String(book?.googleCategory || ''));
  const kind = isBookKind(productKind(book)) ? '' : searchText(book?.standardKind?.path);
  const list = [...(google ? [{ '@type': 'CategoryCode', inCodeSet: GOOGLE_CATEGORIES, codeValue: google }] : []), ...(kind && kind !== google ? [kind] : [])];
  return list.length ? { category: list.length === 1 ? list[0] : list } : {};
}

/** "1–3", "2 business days", "1" → a day range, or null. */
function dayRange(text: unknown): { min: number; max: number } | null {
  const m = String(text ?? '').match(/^\s*(\d{1,2})\s*(?:[-–—]|to)?\s*(\d{1,2})?\s*(?:business\s+)?(?:days?)?\s*$/i);
  if (!m) return null;
  const min = Number(m[1]), max = Number(m[2] ?? m[1]);
  return max >= min ? { min, max } : null;
}

const dayValue = (r: { min: number; max: number }) => ({ '@type': 'QuantitativeValue', minValue: r.min, maxValue: r.max, unitCode: 'DAY' });

/** What one copy costs to ship within the shop's own country, for Google's product listings: the cheapest
 *  shipping option (not pickup) from Settings › Shipping. Its delivery estimate ("3–7", "3-7 business days",
 *  "5") becomes the transit time when it reads as days;
 *  `handlingDays` (Text & labels › Site & sharing) becomes the handling time. Null when there is no such option. */
export function shippingDetailsData(quote: { price: number; deliveryDays?: string; type?: string } | null | undefined, countryCode: string | undefined, currency = 'CAD', handlingDays?: string) {
  const country = String(countryCode ?? '').trim().toUpperCase();
  if (!quote || quote.type === 'pickup' || !/^[A-Z]{2}$/.test(country) || !Number.isFinite(Number(quote.price)) || Number(quote.price) < 0) return null;
  const transit = dayRange(quote.deliveryDays);
  const handling = dayRange(handlingDays);
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: Number(Number(quote.price).toFixed(2)), currency },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: country },
    ...(transit || handling ? { deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      ...(handling ? { handlingTime: dayValue(handling) } : {}),
      ...(transit ? { transitTime: dayValue(transit) } : {}),
    } } : {}),
  };
}

/** Countries most online shoppers search from, asked about after the shop's own. */
const SEARCH_COUNTRIES = ['US', 'CA', 'GB', 'AU', 'IE', 'FR', 'DE'];

/**
 * What one copy costs to ship, for Google: the shop's own country first, then the other big shopping countries its
 * shipping rules reach, each at the cheapest price checkout would show there. A country with live carrier prices is left
 * out (`liveCountries`), because the price there is only known at checkout.
 */
export function shippingDetailsList(item: ShippingItem, home: { country: string; state?: string; zip?: string }, profiles: any[], options: { currency?: string; handlingDays?: string; liveCountries?: unknown } = {}) {
  const homeCode = findCountry(home.country)?.code;
  const live = new Set((Array.isArray(options.liveCountries) ? options.liveCountries : []).map(c => String(c).toUpperCase()));
  return [...new Set([homeCode, ...SEARCH_COUNTRIES])].flatMap(code => {
    if (!code || live.has(code)) return [];
    const to = code === homeCode ? home : { country: findCountry(code)!.name };
    const details = shippingDetailsData(quoteShipping([item], to, profiles).find(q => q.type !== 'pickup'), code, options.currency, options.handlingDays);
    return details ? [details] : [];
  });
}

const shippingProp = (shipping: unknown) => (Array.isArray(shipping) ? (shipping.length ? { shippingDetails: shipping.length === 1 ? shipping[0] : shipping } : {}) : shipping ? { shippingDetails: shipping } : {});

/** A product's photos; left out when it has none (an empty list is an error to Google). */
function imageData(urls: unknown[], base: string): { image?: string[] } {
  const image = [...new Set(urls.map(url => (typeof url === 'string' && url.trim() ? absolute(url.trim(), base) : '')).filter(Boolean))];
  return image.length ? { image } : {};
}

/** The barcode on the box, when it is a real one: Google matches the product to the same one elsewhere. */
function gtinData(barcode: unknown): { gtin?: string } {
  const gtin = gtinOf(barcode);
  return gtin ? { gtin } : {};
}

/** Which schema.org property an option fills (Google reads size, color, material and pattern); '' for any other. */
function variesByKey(name: string): 'size' | 'color' | 'material' | 'pattern' | '' {
  const key = String(name).trim().toLowerCase();
  if (/^(shoe\s*|ring\s*)?sizes?$/.test(key)) return 'size';
  if (/^colou?rs?$/.test(key)) return 'color';
  if (/^materials?$/.test(key)) return 'material';
  if (/^(patterns?|prints?)$/.test(key)) return 'pattern';
  return '';
}

/**
 * A product with sizes and colours (sizes and colours plan step 15): a ProductGroup with one Product per combination,
 * each with its own link (?variant=), price (its sale price while the sale is on), stock and photo (its own, else its
 * colour's, else the first). Combinations marked not made are left out; a sold-out one says OutOfStock.
 */
export function productGroupData(book: Book & Record<string, any>, options: { currency: string; url: string; reviews?: SeoReview[]; ratingSummary?: { count: number; average: number } | null; seller?: string; shopUrl?: string; returnPolicy?: ReturnType<typeof returnPolicyData>; shipping?: ReturnType<typeof shippingDetailsList> | ReturnType<typeof shippingDetailsData>; regularPrice?: number; convert?: (amount: number) => number }) {
  const convert = options.convert || ((n: number) => n);
  const soon = comingSoonActive(book);
  const preorder = preorderActive(book);
  const opts = productOptions(book);
  const photos: any[] = (book.photos || []).filter((p: any) => p?.url && !p.videoUrl);
  const abs = (url: string) => absolute(String(url || '').trim(), options.url);
  const shared = {
    itemCondition: 'https://schema.org/NewCondition',
    ...(options.seller ? { seller: shopRef(options.seller, options.shopUrl) } : {}),
    ...(options.returnPolicy ? { hasMerchantReturnPolicy: options.returnPolicy } : {}),
    ...shippingProp(options.shipping),
  };
  const groupId = String(book.sku || book.id || '').slice(0, 50);
  // What every version shares: said on the group, and material and colour again on each version Google lists by itself.
  const { material = '', color = '', ...facts } = factsData(book);
  const variesBy = [...new Set(opts.map(o => variesByKey(o.name)).filter(Boolean))].map(k => `https://schema.org/${k}`);
  const hasVariant = (book.variants || []).filter((v: any) => v && v.id && !v.notMade).flatMap((v: any) => {
    const regular = Number(v.price);
    if (!(regular > 0)) return [];
    const price = convert(variantSalePrice(book, v) ?? regular);
    const picks: Record<string, string> = v.options && typeof v.options === 'object' ? v.options : {};
    const picked = Object.values(picks).map(String);
    const photo = v.photoUrl || photos.find(p => picked.includes(photoChoice(p)))?.url || photos[0]?.url || '';
    const stock = Number(v.stockLevel ?? v.stock ?? 0);
    const tracked = book.trackInventory === true;
    const inStock = !soon && (!tracked || stock > 0 || book.allowBackorder === true);
    const backorder = inStock && tracked && stock <= 0;
    const attrs: Record<string, string> = {};
    for (const [name, value] of Object.entries(picks)) { const key = variesByKey(name); if (key && !attrs[key]) attrs[key] = searchText(String(value)); }
    const sep = options.url.includes('?') ? '&' : '?';
    return [{
      '@type': 'Product',
      name: `${searchText(book.title)} – ${searchText(String(v.name || picked.join(' / ')))}`,
      ...(v.sku ? { sku: String(v.sku) } : {}),
      ...gtinData(v.barcode),
      ...(photo && abs(photo) ? { image: abs(photo) } : {}),
      ...attrs,
      ...(material && !attrs.material ? { material } : {}),
      ...(color && !attrs.color ? { color } : {}),
      offers: {
        '@type': 'Offer', url: `${options.url}${sep}variant=${encodeURIComponent(v.id)}`, priceCurrency: options.currency, price: price.toFixed(2),
        availability: `https://schema.org/${preorder && inStock ? 'PreOrder' : !inStock ? 'OutOfStock' : backorder ? 'BackOrder' : 'InStock'}`,
        ...saleData(book, price, convert(regular), options.currency),
        ...shared,
      },
    }];
  });
  return {
    '@context': 'https://schema.org',
    '@type': 'ProductGroup',
    '@id': options.url + '#book',
    url: options.url,
    name: book.title,
    description: searchText(descriptionPlainText(book.description)),
    ...imageData(photos.map(p => p.url), options.url),
    ...(groupId ? { productGroupID: groupId } : {}),
    ...(variesBy.length ? { variesBy } : {}),
    ...facts,
    ...categoryData(book),
    ...(options.seller ? { brand: { '@type': 'Brand', name: options.seller } } : {}),
    hasVariant,
    ...ratingData(options.reviews, options.ratingSummary),
  };
}

/**
 * The facts on a product's Details rows (fabric, fit, neckline…) for Google and AI tools: the ones schema.org has a name for
 * under that name, every one as a named value. A row the owner hid, or reworded, is told the same way as the page shows it.
 */
export function factsData(book: Book & Record<string, any>) {
  const own = detailAttributes(book);
  const material = searchText(String(book.material || '')) || own.material;
  const rows = new Map<string, any>((Array.isArray(book.detailRows) ? book.detailRows : []).map((r: any) => [r?.key, r]));
  const facts = productFacts(book).filter((f) => rows.get(f.key)?.hidden !== true)
    .map((f) => ({ '@type': 'PropertyValue', name: searchText(rows.get(f.key)?.label) || f.name, value: searchText(rows.get(f.key)?.value) || f.value }));
  return {
    ...(material ? { material } : {}),
    ...(own.color ? { color: own.color } : {}),
    ...(own.pattern ? { pattern: own.pattern } : {}),
    ...(own.gender ? { audience: { '@type': 'PeopleAudience', suggestedGender: own.gender } } : {}),
    ...(facts.length ? { additionalProperty: facts } : {}),
  };
}

/**
 * Search data for a shirt, a ring, a print (plan 10.21): a plain Product, never a Book. A product with sizes or colours
 * gives an AggregateOffer: the price range, how many versions there are, and each version's own price and stock, so
 * Google can show "from $40" and an in-stock size. The page's own price (`options.price`) is used for a product
 * with no versions.
 */
function goodsStructuredData(book: Book & Record<string, any>, options: { currency: string; price: number; url: string; reviews?: SeoReview[]; ratingSummary?: { count: number; average: number } | null; seller?: string; shopUrl?: string; returnPolicy?: ReturnType<typeof returnPolicyData>; shipping?: ReturnType<typeof shippingDetailsList> | ReturnType<typeof shippingDetailsData>; regularPrice?: number; convert?: (amount: number) => number }) {
  if (productOptions(book).length && (book.variants || []).some((v: any) => v && v.id && !v.notMade && Number(v.price) > 0)) return productGroupData(book, options);
  const convert = options.convert || ((n: number) => n);
  const variants = (book.variants || []).filter((v: any) => v && v.id);
  const soon = comingSoonActive(book);
  const preorder = preorderActive(book);
  const release = preorder ? releaseDateOf(book) : '';
  const stockOf = (v: any) => Number(v?.stockLevel ?? v?.stock ?? 0);
  const state = (inStock: boolean, backorder: boolean) =>
    `https://schema.org/${preorder && inStock ? 'PreOrder' : soon ? 'OutOfStock' : backorder ? 'BackOrder' : inStock ? 'InStock' : 'OutOfStock'}`;
  const shared = {
    itemCondition: 'https://schema.org/NewCondition',
    ...(options.seller ? { seller: shopRef(options.seller, options.shopUrl) } : {}),
    ...(options.returnPolicy ? { hasMerchantReturnPolicy: options.returnPolicy } : {}),
    ...shippingProp(options.shipping),
  };
  const priced = variants.map((v: any) => ({ v, price: convert(variantSalePrice(book, v) ?? Number(v.price)) })).filter((x: { price: number }) => Number.isFinite(x.price) && x.price > 0);
  let offers: Record<string, any>;
  if (priced.length) {
    const prices = priced.map((x: { price: number }) => x.price);
    const anyStock = priced.some((x: { v: any }) => !soon && stockOf(x.v) > 0);
    const allBackorder = priced.every((x: { v: any }) => x.v.onBackorder);
    offers = {
      '@type': 'AggregateOffer', url: options.url, priceCurrency: options.currency,
      lowPrice: Math.min(...prices).toFixed(2), highPrice: Math.max(...prices).toFixed(2), offerCount: priced.length,
      availability: state(anyStock, allBackorder && !anyStock),
      ...(release ? { availabilityStarts: release } : {}),
      ...shared,
      offers: priced.map(({ v, price }: { v: any; price: number }) => ({
        '@type': 'Offer', url: options.url, priceCurrency: options.currency, price: price.toFixed(2),
        name: searchText(String(v.name || '')) || undefined, ...(v.sku ? { sku: String(v.sku) } : {}),
        availability: state(stockOf(v) > 0, !!v.onBackorder && stockOf(v) <= 0),
        ...saleData(book, price, convert(Number(v.price)), options.currency),
        ...shared,
      })),
    };
  } else {
    const available = !soon && (book.stockLevel === undefined || book.stockLevel === null ? true : Number(book.stockLevel) > 0);
    offers = {
      '@type': 'Offer', url: options.url, priceCurrency: options.currency, price: Number(options.price).toFixed(2),
      availability: state(available, !!book.onBackorder),
      ...(release ? { availabilityStarts: release } : {}),
      ...saleData(book, Number(options.price), options.regularPrice, options.currency),
      ...shared,
    };
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': options.url + '#book',
    url: options.url,
    name: book.title,
    description: searchText(descriptionPlainText(book.description)),
    ...imageData([...(book.photos || []).map((p: any) => p.url), book.seoImage], options.url),
    ...(book.sku ? { sku: book.sku } : {}),
    ...gtinData(book.barcode),
    ...factsData(book),
    ...categoryData(book),
    // Google's merchant listings ask for a brand: the shop's.
    ...(options.seller ? { brand: { '@type': 'Brand', name: options.seller } } : {}),
    offers,
    ...ratingData(options.reviews, options.ratingSummary),
  };
}

export function bookStructuredData(book: Book & Record<string, any>, options: { currency: string; price: number; url: string; reviews?: SeoReview[]; ratingSummary?: { count: number; average: number } | null; seller?: string; shopUrl?: string; returnPolicy?: ReturnType<typeof returnPolicyData>; shipping?: ReturnType<typeof shippingDetailsList> | ReturnType<typeof shippingDetailsData>; regularPrice?: number; convert?: (amount: number) => number }) {
  if (!isBookKind(productKind(book))) return goodsStructuredData(book, options);
  const variants = book.variants || [];
  const backorder = book.onBackorder || (variants.length > 0 && variants.every((v: any) => v.onBackorder));
  // Coming soon (Books › Inventory): shown but not for sale yet, so it is honestly out of stock.
  const soon = comingSoonActive(book);
  const available = !soon && (variants.length ? variants.some(v => Number(v.stockLevel ?? v.stock ?? 0) > 0) : Number(book.stockLevel ?? 999) > 0);
  // Pre-order (Books › Inventory): PreOrder availability, starting on the release day when known.
  const preorder = available && preorderActive(book);
  const release = preorder ? releaseDateOf(book) : '';
  return {
    '@context': 'https://schema.org',
    '@type': ['Product', 'Book'],
    '@id': options.url + '#book',
    url: options.url,
    name: book.title,
    description: searchText(descriptionPlainText(book.description)),
    ...imageData([...(book.photos || []).map(p => p.url), book.seoImage], options.url),
    ...(book.isbn ? { isbn: String(book.isbn).trim() } : gtinData(book.barcode)),
    ...bookFacts(book),
    ...(book.sku ? { sku: book.sku } : {}),
    ...(book.language ? { inLanguage: book.language } : {}),
    ...creatorProps(book),
    ...categoryData(book),
    // Google's merchant listings ask for a brand: for a book that is its publisher, else the shop.
    ...(searchText(book.publisher) || options.seller ? { brand: { '@type': 'Brand', name: searchText(book.publisher) || options.seller } } : {}),
    ...(book.publisher ? { publisher: options.seller && namesShop(searchText(book.publisher), options.seller) ? shopRef(searchText(book.publisher), options.shopUrl) : { '@type': 'Organization', name: book.publisher } } : {}),
    offers: {
      '@type': 'Offer', url: options.url,
      priceCurrency: options.currency,
      price: Number(options.price).toFixed(2),
      availability: `https://schema.org/${preorder ? 'PreOrder' : soon ? 'OutOfStock' : backorder ? 'BackOrder' : available ? 'InStock' : 'OutOfStock'}`,
      ...(release ? { availabilityStarts: release } : {}),
      ...saleData(book, Number(options.price), options.regularPrice, options.currency),
      itemCondition: 'https://schema.org/NewCondition',
      ...(options.seller ? { seller: shopRef(options.seller, options.shopUrl) } : {}),
      ...(options.returnPolicy ? { hasMerchantReturnPolicy: options.returnPolicy } : {}),
      ...shippingProp(options.shipping),
    },
    ...ratingData(options.reviews, options.ratingSummary),
  };
}


/** Books › edit › Search and sharing › checks (sizes and colours plan step 12): plain checks for every kind of product;
 *  the artist, ISBN and edition checks only for books. Guidance, never a ranking score. */
export function seoChecks(book: Partial<Book>, listingTitle = bookMetadata(book).title) {
  const meta = bookMetadata(book);
  const kind = productKind(book);
  const isBook = isBookKind(kind);
  const thing = isBook ? 'book' : 'product';
  const plainDescription = searchText(descriptionPlainText(book.description));
  const photos = Array.isArray(book.photos) ? book.photos : [];
  return [
    { id: 'title', ok: listingTitle.length > 0 && listingTitle.length <= 60, label: 'Keep the search title clear and under about 60 characters, so Google shows all of it.' },
    { id: 'description', ok: meta.description.length >= 80 && meta.description.length <= 160, label: 'Keep the search summary between about 80 and 160 characters. Google may choose its own.' },
    { id: 'content', ok: sentenceCount(plainDescription) >= 2, label: isBook ? 'Add a description of at least two sentences: what the book is about, who made it and the edition.' : 'Add a description of at least two sentences.' },
    ...(isBook || kind === 'music' ? [] : [{ id: 'material', ok: !!factsData(book as any).material, label: 'Say what it\u2019s made of (under Material), so searches for the material find it.' }]),
    { id: 'cover', ok: !!photos[0]?.url, label: `Add a photo, so Google can show the ${thing} with a picture.` },
    { id: 'alt', ok: photos.length > 0 && photos.every(p => !!describedAlt(p.altText)), label: 'Describe the photos (a file name like "IMG_1234" doesn\u2019t count).' },
    ...(isBook ? creatorChecks(book, listingTitle, meta.description) : []),
    ...(kind === 'book' ? [{ id: 'isbn', ok: !!book.isbn?.trim(), label: 'Add the ISBN when this edition has one; never make one up.' }] : []),
    { id: 'published', ok: book.status === 'published', label: `Publish the ${thing}, so search engines can find its page.` },
  ];
}

/** Searches for an artist's name match pages that say it: the listing should name them, and their own website
 *  linked from the book (Artist links) tells Google which person is meant. Books with no named creator skip both. */
function creatorChecks(book: Partial<Book> & Record<string, any>, listingTitle: string, description: string) {
  const names = searchText(book.authorName) ? [searchText(book.authorName)] : bookCreators(book);
  if (!names.length) return [];
  return [
    { id: 'creator', ok: names.some(name => namesCreator(`${listingTitle} ${description}`, name)), label: `Name the artist (${names[0]}) in the search title or description, so searches for their name can find this book.` },
    { id: 'creatorLink', ok: creatorLinks(book).length > 0, label: 'Add the artist’s official website under Artist links, so Google can connect this book to them.' },
  ];
}

// ── Pillar 1: Rich Result Schemas (FAQ, Video, Event, Service, Blog, Taxonomy) ──────────

/** FAQPage JSON-LD for FAQ blocks & Product Q&As. Returns null when no answered items exist. */
export function faqPageData(items: Array<{ question: string; answer: string }>) {
  const mainEntity = (items || [])
    .map(item => ({ q: searchText(item?.question), a: searchText(item?.answer) }))
    .filter(item => item.q && item.a)
    .slice(0, 30)
    .map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    }));
  if (!mainEntity.length) return null;
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity };
}

/** VideoObject JSON-LD for product demos, trailers, or readings. */
export function videoObjectData(options: {
  name: string;
  description?: string;
  thumbnailUrl: string;
  contentUrl?: string;
  embedUrl?: string;
  uploadDate?: string;
  durationIso?: string;
}) {
  const name = searchText(options.name);
  const thumb = webAddress(options.thumbnailUrl);
  const content = webAddress(options.contentUrl);
  const embed = webAddress(options.embedUrl);
  if (!name || !thumb) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name,
    description: searchText(options.description) || name,
    thumbnailUrl: thumb,
    ...(content ? { contentUrl: content } : {}),
    ...(embed ? { embedUrl: embed } : {}),
    ...(options.uploadDate ? { uploadDate: options.uploadDate } : {}),
    ...(options.durationIso ? { duration: options.durationIso } : {}),
  };
}

/** Each video among a product's photos (features/site/bookVideo.ts), as Google asks for it: a still frame, the file, how
 *  long it runs and the day it went up. One saved before that day was kept takes the product's own first day. */
export function bookVideoData(book: Partial<Book> & Record<string, any>, shown: boolean, description?: string) {
  if (!shown) return [];
  return (Array.isArray(book.photos) ? book.photos : []).filter(isVideoItem).flatMap((video: any) => {
    const seconds = Math.round(Number(video.videoDuration) || 0);
    const day = [video.videoAddedAt, book.createdAt, book.updatedAt].map(v => String(v || '')).find(v => Number.isFinite(Date.parse(v)));
    const data = videoObjectData({ name: String(book.title || ''), description, thumbnailUrl: video.url, contentUrl: video.videoUrl, uploadDate: day, durationIso: seconds > 0 ? `PT${seconds}S` : undefined });
    return data && day ? [data] : [];
  });
}

/** Event JSON-LD for book launches, readings, workshops, and classes. */
export function eventStructuredData(options: {
  name: string;
  description?: string;
  startDate: string;
  endDate?: string;
  url: string;
  image?: string;
  locationName?: string;
  locationAddress?: string;
  onlineUrl?: string;
  price?: number;
  currency?: string;
  availability?: 'InStock' | 'SoldOut';
  cancelled?: boolean;
  organizerName?: string;
  organizerUrl?: string;
}) {
  const url = canonicalUrl(options.url);
  const image = webAddress(options.image, url);
  const isOnline = Boolean(options.onlineUrl);
  const location = isOnline
    ? { '@type': 'VirtualLocation', url: webAddress(options.onlineUrl, url) || url }
    : {
        '@type': 'Place',
        name: searchText(options.locationName) || searchText(options.organizerName) || 'Shop Venue',
        ...(options.locationAddress ? { address: searchText(options.locationAddress) } : {}),
      };
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: searchText(options.name),
    ...(options.description ? { description: searchText(options.description) } : {}),
    startDate: options.startDate,
    ...(options.endDate ? { endDate: options.endDate } : {}),
    eventAttendanceMode: isOnline
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: `https://schema.org/${options.cancelled ? 'EventCancelled' : 'EventScheduled'}`,
    location,
    url,
    ...(image ? { image } : {}),
    ...(options.organizerName ? { organizer: shopRef(options.organizerName, options.organizerUrl) } : {}),
    ...(Number.isFinite(Number(options.price)) && Number(options.price) >= 0
      ? {
          offers: {
            '@type': 'Offer',
            url,
            price: Number(options.price).toFixed(2),
            priceCurrency: String(options.currency || 'CAD').toUpperCase(),
            availability: `https://schema.org/${options.availability === 'SoldOut' ? 'SoldOut' : 'InStock'}`,
          },
        }
      : {}),
  };
}

/** Service JSON-LD for bookings, studio sessions, and appointments. */
export function serviceStructuredData(options: {
  name: string;
  description?: string;
  url: string;
  providerName: string;
  providerUrl?: string;
  areaServed?: string;
  price?: number;
  currency?: string;
}) {
  const url = canonicalUrl(options.url);
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: searchText(options.name),
    ...(options.description ? { description: searchText(options.description) } : {}),
    url,
    provider: shopRef(options.providerName, options.providerUrl),
    ...(options.areaServed ? { areaServed: searchText(options.areaServed) } : {}),
    ...(Number.isFinite(Number(options.price)) && Number(options.price) >= 0
      ? {
          offers: {
            '@type': 'Offer',
            price: Number(options.price).toFixed(2),
            priceCurrency: String(options.currency || 'CAD').toUpperCase(),
          },
        }
      : {}),
  };
}

/** BlogPosting JSON-LD for Journal posts & press dispatches. */
export function blogPostingData(options: {
  headline: string;
  description?: string;
  url: string;
  image?: string;
  authorName?: string;
  publisherName: string;
  publisherUrl?: string;
  datePublished: string;
  dateModified?: string;
  wordCount?: number;
  language?: string;
}) {
  const url = canonicalUrl(options.url);
  const image = webAddress(options.image, url);
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: searchText(options.headline),
    ...(options.description ? { description: searchText(options.description) } : {}),
    ...(image ? { image } : {}),
    ...(options.authorName ? { author: { '@type': 'Person', name: searchText(options.authorName) } } : {}),
    publisher: shopRef(options.publisherName, options.publisherUrl),
    datePublished: options.datePublished,
    dateModified: options.dateModified || options.datePublished,
    ...(Number.isFinite(Number(options.wordCount)) && Number(options.wordCount) > 0
      ? { wordCount: Math.floor(Number(options.wordCount)) }
      : {}),
    ...(options.language ? { inLanguage: options.language } : {}),
  };
}

/** Maps book kind & shop vertical to official Google Product Taxonomy categories. */
export function googleProductCategoryFor(book: Partial<Book> & Record<string, any>, sells?: unknown): string {
  const explicitKind = String((book as any)?.kind ?? (book as any)?.productType ?? '').trim().toLowerCase();
  const kind = explicitKind || productKind(book);
  if (kind === 'music') return 'Media > Music & Sound Recordings';
  if (kind === 'prints') return 'Arts & Entertainment > Hobbies & Creative Arts > Artwork';
  if (kind === 'clothing') return 'Apparel & Accessories > Clothing';
  if (kind === 'shoes') return 'Apparel & Accessories > Shoes';
  if (kind === 'jewelry') return 'Apparel & Accessories > Jewelry';
  const shopType = String(sells || '').toLowerCase();
  if (!explicitKind) {
    if (shopType === 'clothing') return 'Apparel & Accessories > Clothing';
    if (shopType === 'shoes') return 'Apparel & Accessories > Shoes';
    if (shopType === 'jewelry') return 'Apparel & Accessories > Jewelry';
    if (shopType === 'music') return 'Media > Music & Sound Recordings';
    if (shopType === 'prints') return 'Arts & Entertainment > Hobbies & Creative Arts > Artwork';
  }
  if (isBookKind(productKind(book))) return 'Media > Books';
  return 'Media > Books';
}
