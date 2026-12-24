// Google Merchant Center product feed (Google Shopping / free product listings).
// Pure ESM so the build (scripts/generate-sitemap.mjs → dist/google-merchant-feed.xml) and the
// admin's Books › Google Shopping feed panel use the same rules. Prices, sale windows, pre-orders
// and stock follow the server's checkout rules (functions/catalogPrice.js, shared/promotions.js,
// src/shared/preorder.ts) — merchantFeed.parity.test.ts keeps them identical, because Google refuses items
// whose feed price or availability differ from what the product page and checkout show.
import { resolveProductRoutes } from './productRouteData.mjs';
import { feedItemId } from '../../lib/feedItemId.mjs';

export const FEED_FILE = 'google-merchant-feed.xml';

// What a shop is called before its owner names it. src/shared/shopIdentity.ts DEFAULT_SHOP_NAME; this plain build
// script can't import TypeScript, so merchantFeed.test.ts checks the two agree.
export const UNNAMED_SHOP = 'Your Press';
const ownName = (value) => {
  const name = typeof value === 'string' ? value.trim() : '';
  return name && name !== UNNAMED_SHOP ? name : '';
};

/**
 * The press's name for the feed and llms.txt (plan 5.8), same order as the server's pressName: Text & labels ›
 * Site name in the published design, else Settings › General › Store name; the placeholder only for an unnamed shop.
 */
export function feedShopName(settings) {
  const design = settings?.design || {};
  return ownName(design.copy?.siteName) || ownName(design.siteName) || ownName(settings?.info?.name) || UNNAMED_SHOP;
}
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** The shop's own clock, from its profile (as src/shared/shopTimeZone.ts, which a plain script can't import). */
export function feedTimeZone() {
  const zone = (globalThis.window?.__SHOP_PROFILE__ ?? globalThis.__SHOP_PROFILE__)?.timeZone;
  try { if (typeof zone === 'string' && zone.includes('/')) { new Intl.DateTimeFormat('en-CA', { timeZone: zone }); return zone; } } catch { /* not a zone */ }
  return 'America/Toronto';
}

export const shopDate = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: feedTimeZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** "-04:00" / "-05:00": the shop's UTC offset on that calendar day. */
export function shopOffset(day) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: feedTimeZone(), timeZoneName: 'shortOffset' })
    .formatToParts(new Date(`${day}T12:00:00Z`)).find(part => part.type === 'timeZoneName')?.value || 'GMT';
  const m = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  return m ? `${m[1]}${m[2].padStart(2, '0')}:${m[3] || '00'}` : '+00:00';
}

/** Same rule as liveBook.ts / scripts/publicStorefrontData.mjs releaseArrived. */
export function releaseArrived(scheduleDate, now = new Date()) {
  if (!scheduleDate) return true;
  const value = String(scheduleDate);
  if (DATE_ONLY.test(value)) return value <= shopDate(now);
  const at = Date.parse(value);
  return Number.isFinite(at) ? at <= now.getTime() : value <= now.toISOString();
}

export const isLive = (book, now) => (!book.status || book.status === 'published') && releaseArrived(book.scheduleDate, now);

export function saleActive(book, now) {
  if (!book?.isOnSale || !(Number(book.salePrice) > 0)) return false;
  const today = shopDate(now);
  const start = String(book.saleStartsAt || '').slice(0, 10);
  const end = String(book.saleEndsAt || '').slice(0, 10);
  return !(DATE_ONLY.test(start) && start > today) && !(DATE_ONLY.test(end) && end < today);
}

/**
 * The regular price a sale is shown against: the lowest of the 30 days before the sale (displayPrice.ts wasPrice; the
 * two are kept equal by merchantFeed.test.ts). Google's listing must not show a bigger saving than the shop does.
 */
export function wasPrice(book, now = new Date()) {
  const regular = Number(book?.retailPrice) || 0;
  if (!Array.isArray(book?.priceHistory)) return regular;
  const start = Date.parse(String(book?.saleStartsAt || '').slice(0, 10));
  const saleStart = Number.isFinite(start) && start < now.getTime() ? start : now.getTime();
  const earlier = book.priceHistory
    .filter(entry => typeof entry?.price === 'number' && entry.price > 0 && Date.parse(entry.until) >= saleStart - 30 * 86400000)
    .map(entry => entry.price);
  return Math.min(regular, ...earlier);
}

/** functions/catalogPrice.js catalogUnitPrice: NaN = not for sale. */
export function unitPrice(book, variant, now = new Date()) {
  if (variant) return variant.price === undefined || variant.price === null || variant.price === '' ? NaN : Number(variant.price);
  return saleActive(book, now) ? Number(book.salePrice) : Number(book?.retailPrice);
}

/** A combination's own sale price while the product's sale is on, below its price (shared/promotions variantSalePrice). */
export function variantSalePrice(book, variant, now = new Date()) {
  if (!book?.isOnSale || !variant) return null;
  const today = shopDate(now);
  const start = String(book.saleStartsAt || '').slice(0, 10);
  const end = String(book.saleEndsAt || '').slice(0, 10);
  if ((DATE_ONLY.test(start) && start > today) || (DATE_ONLY.test(end) && end < today)) return null;
  if (variant.salePrice === '' || variant.salePrice == null) return null;
  const sale = Number(variant.salePrice), own = Number(variant.price);
  return sale > 0 && Number.isFinite(own) && sale < own ? sale : null;
}

export function preorderDate(book, now = new Date()) {
  if (!book || book.preorder !== true) return null;
  const date = String(book.publishDate || '').slice(0, 10);
  if (!DATE_ONLY.test(date)) return '';
  return date > shopDate(now) ? date : null;
}

function bundleParts(book) {
  if (!Array.isArray(book?.bundleItems)) return [];
  return book.bundleItems.filter(p => p && typeof p.bookId === 'string' && p.bookId).slice(0, 20)
    .map(p => ({ id: p.bookId, variantId: typeof p.variantId === 'string' && p.variantId ? p.variantId : null, quantity: Math.max(1, Math.min(20, Math.floor(Number(p.quantity) || 1))) }));
}

/** Copies available to sell: Infinity when stock isn't tracked or backorders are allowed (shared promotions partStock). */
export function stockOf(book, variantId) {
  if (!book) return 0;
  if (book.trackInventory !== true || book.allowBackorder === true) return Infinity;
  if (variantId) {
    const v = (book.variants || []).find(x => x && x.id === variantId);
    if (v?.allowBackorder) return Infinity;
    return v ? Math.max(0, Number(v.stock ?? v.stockLevel) || 0) : 0;
  }
  return Math.max(0, Number(book.stockLevel) || 0);
}

/**
 * What the shelf file says about one edition ("In stock near you"): the copies really there, so only stock the shop
 * counts, never a pre-order, a box set or a digital item. '' leaves it out. Google calls one or two copies "limited".
 */
function shelfWord(book, variant, { pre, bundle, kind }) {
  const digital = kind === 'ebook' || [book, variant].some(x => x && (x.digital === true || x.isDigital === true || /digital|e-?book|epub|pdf|audiobook/i.test(String(x.format || ''))));
  if (book.trackInventory !== true || pre !== null || bundle || digital) return '';
  const copies = Number(variant ? (variant.stock ?? variant.stockLevel) : book.stockLevel) || 0;
  return copies <= 0 ? 'out_of_stock' : copies < 3 ? 'limited_availability' : 'in_stock';
}

export function bundleStock(book, getBook) {
  let sets = Infinity;
  for (const part of bundleParts(book)) sets = Math.min(sets, Math.floor(stockOf(getBook(part.id), part.variantId) / part.quantity));
  return sets;
}

/** A valid ISBN-13 without hyphens (lib/bookSeo.ts isbn13), or ''. */
export function isbn13(value) {
  const d = String(value ?? '').replace(/[\s-]/g, '');
  if (!/^97[89]\d{10}$/.test(d)) return '';
  const sum = [...d.slice(0, 12)].reduce((t, c, i) => t + Number(c) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(d[12]) ? d : '';
}

export const plain = value => String(value ?? '')
  .replace(/<(br|\/p|\/div|\/li|\/h\d)\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

export const cut = (text, max) => (text.length <= max ? text : text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…');

const httpsUrl = (value, base) => {
  if (typeof value !== 'string' || !value.trim() || value.startsWith('data:')) return '';
  try { const url = new URL(value.trim(), base); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch { return ''; }
};

// Same rule as lib/bookSeo.ts bookCreators (merchantFeed.test.ts checks they agree): the people in the editor's
// "Author / contributors" box (else the legacy authorName); group credits like "Various artists" name nobody.
const GROUP_CREDIT = /^(various|vari[eo]?\b|aa\.?\s*vv\.?|autori vari|artisti vari|multiple|anthology)|\s[x×]\s/i;
export function creatorNames(book) {
  const credit = plain(book?.subtitle).replace(/\s+/g, ' ') || plain(book?.authorName).replace(/\s+/g, ' ');
  if (!credit || GROUP_CREDIT.test(credit)) return [];
  return [...new Set(credit.split(/\s*(?:,|;|&|\s\+\s|\sand\s)\s*/i).map(name => name.trim()).filter(name => name.length > 1))].slice(0, 10);
}

/** Shopping matches searches on the title, so a book's listing says who made it: "The Hound by Ian Willms". */
function titleWithCreators(title, names) {
  if (!names.length || title.toLowerCase().includes(names[0].toLowerCase())) return title;
  return `${title} by ${names.join(', ')}`;
}

// Products beyond books (plan 10.21): src/shared/productOptions.ts PRODUCT_KINDS and productKind. This plain build script
// can't import TypeScript, so merchantFeed.test.ts checks the two agree. A product with no kind is a printed book.
const KINDS = ['book', 'ebook', 'clothing', 'shoes', 'jewelry', 'art', 'music', 'other'];
export const kindOf = book => {
  const kind = typeof book?.kind === 'string' ? book.kind.trim().toLowerCase() : '';
  return KINDS.includes(kind) ? kind : 'book';
};
const isBook = kind => kind === 'book' || kind === 'ebook';

// The kind picks Google's category; "other" has none to guess, so the item goes without one.
const KIND_CATEGORY = {
  clothing: 'Apparel & Accessories > Clothing',
  shoes: 'Apparel & Accessories > Shoes',
  jewelry: 'Apparel & Accessories > Jewelry',
  art: 'Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork',
  music: 'Media > Music & Sound Recordings',
  other: '',
};

/** Size, colour and material from a variant's option picks ({ Size: "M" }), by the option's name. */
export function variantAttributes(variant) {
  const out = { size: '', color: '', material: '' };
  for (const [name, value] of Object.entries(variant?.options || {})) {
    const key = String(name).trim().toLowerCase();
    const text = plain(value);
    if (!text) continue;
    if (/^(shoe\s*|ring\s*)?sizes?$/.test(key)) out.size = out.size || text;
    else if (/^colou?rs?$/.test(key)) out.color = out.color || text;
    else if (/^materials?$/.test(key)) out.material = out.material || text;
  }
  return out;
}

const GENDERS = ['male', 'female', 'unisex'];
const AGE_GROUPS = ['newborn', 'infant', 'toddler', 'kids', 'adult'];
// Ready-made details (products round two, step 3): the product's saved `kindFacets` give Google its material, pattern,
// gender and age group when the owner set them. The value handles are Shopify's (target-gender, age-group).
const facetValues = (book, handle) => {
  const f = book?.kindFacets?.[handle];
  return Array.isArray(f?.values) ? f.values.filter(v => Array.isArray(v) && typeof v[1] === 'string' && v[1].trim()) : [];
};
const AGE_FROM_DETAIL = {
  newborn: 'newborn', preemie: 'newborn', babies: 'infant', toddlers: 'toddler', kids: 'kids', 'big-kid': 'kids',
  'little-kid': 'kids', 'small-child': 'kids', tweens: 'kids', youth: 'kids', junior: 'kids', 'grade-school': 'kids',
  preschool: 'kids', 'child-6-15-years': 'kids', adults: 'adult', teens: 'adult', 'young-adult': 'adult', senior: 'adult',
};
/** Colour, material, pattern, gender and age group from the product's details; '' where none is set. */
export function detailAttributes(book) {
  const labels = handle => facetValues(book, handle).map(v => v[1].trim());
  const gender = facetValues(book, 'target-gender').map(v => v[0]).find(v => ['female', 'male', 'unisex'].includes(v)) || '';
  const ageGroup = facetValues(book, 'age-group').map(v => AGE_FROM_DETAIL[v[0]]).find(Boolean) || '';
  return {
    color: cut(labels('color').slice(0, 3).join('/'), 100), material: cut([...labels('material'), ...labels('fabric')].slice(0, 3).join('/'), 200),
    pattern: cut(labels('pattern').join('/'), 100), gender, ageGroup,
  };
}

/** A product's size, colour, material, pattern, gender and age group: a combination's own picks first, then the
 *  product's own boxes, then its details. Clothing and shoes always carry a gender and an age group. */
function productAttributes(book, kind, variant) {
  const picks = variantAttributes(variant);
  const details = detailAttributes(book);
  const out = { ...picks, color: picks.color || details.color, material: picks.material || cut(plain(book.material), 200) || details.material, pattern: details.pattern };
  if (kind === 'clothing' || kind === 'shoes') return { ...out, ...apparelAudience(book) };
  return { ...out, ...(details.gender ? { gender: details.gender } : {}), ...(details.ageGroup ? { ageGroup: details.ageGroup } : {}) };
}

/** Google's category for a product kind, from public/product-kinds/google.json (`map` lists a kind only where it differs
 *  from its parent, so walk up). '' for no kind or Uncategorized. */
export function kindCategoryFrom(file) {
  const map = file && typeof file.map === 'object' ? file.map : {};
  return (id) => {
    for (let at = typeof id === 'string' ? id : ''; at; at = at.includes('-') ? at.slice(0, at.lastIndexOf('-')) : '') {
      if (map[at]) return map[at];
    }
    return '';
  };
}

/** Clothing and shoes need a gender and an age group once per product; unset means unisex adult. */
export function apparelAudience(book) {
  const gender = String(book?.googleGender || detailAttributes(book).gender || '').toLowerCase();
  const age = String(book?.googleAgeGroup || detailAttributes(book).ageGroup || '').toLowerCase();
  return { gender: GENDERS.includes(gender) ? gender : 'unisex', ageGroup: AGE_GROUPS.includes(age) ? age : 'adult' };
}

/** A valid GTIN (8, 12, 13 or 14 digits with a correct check digit) without spaces or hyphens, or ''. */
export function gtinOf(value) {
  const d = String(value ?? '').replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(d)) return '';
  const body = [...d.slice(0, -1)].reverse();
  const sum = body.reduce((t, c, i) => t + Number(c) * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(d.slice(-1)) ? d : '';
}

// A product with a type (product types plan, change 8) carries its own Google category, set when the type was picked.
// A product typed before that (a typeId and no googleCategory) gets its type's category from `typeCategory`, which the
// caller passes because this plain script can't import the TypeScript type list.
export function googleCategory(format, kind = 'book', own = '') {
  if (!isBook(kind)) return (typeof own === 'string' && own.trim()) || KIND_CATEGORY[kind] || '';
  const f = String(format || '').toLowerCase();
  if (/audio/.test(f)) return 'Media > Books > Audiobooks';
  if (/e-?book|epub|digital|pdf|kindle/.test(f)) return 'Media > Books > E-books';
  return 'Media > Books > Print Books';
}

const moneyIn = currency => n => `${n.toFixed(2)} ${currency === 'USD' ? 'USD' : 'CAD'}`;

/**
 * The feed's items, plus the published books left out and why (shown in the admin panel).
 * `books` = the whole catalog; only books shoppers can buy today are listed.
 */
export function merchantFeedItems(siteUrl, books, { shopName = UNNAMED_SHOP, now = new Date(), productBase = 'books', currency = 'CAD', typeCategory = () => '', kindCategory = () => '', aiWrote = () => false } = {}) {
  // Every price is in the shop's own currency (the profile's `currency`: CAD unless the shop sells in US dollars).
  const money = moneyIn(currency);
  const base = siteUrl.replace(/\/$/, '');
  const byId = new Map(books.map(b => [b.id, b]));
  const live = books.filter(b => isLive(b, now));
  const items = [];
  const skipped = [];
  for (const book of resolveProductRoutes(live)) {
    const title = String(book.title || '').trim() || 'Untitled';
    const kind = kindOf(book);
    // A book's subtitle line names its authors; for anything else it is just a subtitle.
    const creators = isBook(kind) ? creatorNames(book) : [];
    if (book.productType === 'giftCard' || book.isExample === true) continue; // examples are never sold
    if (book.seoNoindex === true) { skipped.push({ id: book.id, title, reason: 'Hidden from search engines (Search (SEO) › Hide from search)' }); continue; }
    const link = `${base}/${productBase}/${encodeURIComponent(book.slug)}`;
    const photos = [...new Set((Array.isArray(book.photos) ? book.photos : []).map(p => httpsUrl(p?.url, base + '/')).filter(Boolean))];
    if (!photos.length && book.photoUrl) { const u = httpsUrl(book.photoUrl, base + '/'); if (u) photos.push(u); }
    const description = cut(plain(book.metaDescription) || plain(book.description) || `${title}${book.subtitle ? (isBook(kind) ? ` by ${plain(book.subtitle)}` : ` – ${plain(book.subtitle)}`) : ''}`, 5000);
    // Google asks for words an AI wrote to be marked (src/shared/aiWords.ts, which the caller passes in).
    const aiDescription = aiWrote(book, plain(book.metaDescription) ? 'metaDescription' : 'description');
    const aiTitle = aiWrote(book, 'title');
    const pre = preorderDate(book, now);
    const bundle = bundleParts(book).length > 0;
    const common = {
      description, link, brand: plain(book.publisher) || shopName, condition: 'new',
      kind, googleCategory: googleCategory(book.format, kind, kindCategory(book.standardKind?.id) || book.googleCategory || (book.typeId ? typeCategory(book.typeId) : '')), productType: (book.categories || book.genres || [])[0] || '',
      bundle, creators, ...(aiTitle ? { aiTitle } : {}), ...(aiDescription ? { aiDescription } : {}),
    };
    // Combinations marked not made are never sent (sizes and colours plan step 15).
    const variants = Array.isArray(book.variants) ? book.variants.filter(v => v && v.id && v.notMade !== true) : [];
    const editions = variants.length ? variants : [null];
    const photoList = (Array.isArray(book.photos) ? book.photos : []).filter(p => p && p.url && !p.videoUrl);
    for (const variant of editions) {
      const listed = titleWithCreators(title, creators);
      const name = variant ? `${listed} – ${String(variant.name || '').trim() || 'Edition'}` : listed;
      const price = unitPrice(book, variant, now);
      // A combination's own photo, else its colour's (photos tied to a choice), else the first.
      const picked = variant && variant.options && typeof variant.options === 'object' ? Object.values(variant.options).map(String) : [];
      const choicePhoto = picked.length ? photoList.find(p => typeof p.choice === 'string' && picked.includes(p.choice)) : null;
      const image = (variant && httpsUrl(variant.photoUrl, base + '/')) || (choicePhoto && httpsUrl(choicePhoto.url, base + '/')) || photos[0] || '';
      if (!(price > 0)) { skipped.push({ id: book.id, title: name, reason: variant ? 'This edition has no price' : 'No price' }); continue; }
      if (!image) { skipped.push({ id: book.id, title: name, reason: 'No photo (Google requires one)' }); continue; }
      const stock = bundle ? bundleStock(book, id => byId.get(id)) : stockOf(book, variant?.id);
      const tracked = book.trackInventory === true;
      const availability = pre !== null ? 'preorder'
        : stock > 0 ? (tracked && book.allowBackorder === true && !(Number(variant ? (variant.stock ?? variant.stockLevel) : book.stockLevel) > 0) ? 'backorder' : 'in_stock')
        : 'out_of_stock';
      const was = variant ? price : wasPrice(book, now);
      const variantSale = variant ? variantSalePrice(book, variant, now) : null;
      const item = {
        ...common,
        id: feedItemId(book.id, variant?.id),
        groupId: variant ? feedItemId(book.id) : '',
        // Each combination opens on itself (BookDetail reads ?variant=).
        ...(variant ? { link: `${link}?variant=${encodeURIComponent(variant.id)}` } : {}),
        title: cut(name, 150),
        image,
        additionalImages: photos.filter(p => p !== image).slice(0, 10),
        price: money(!variant && saleActive(book, now) && was > price ? was : price),
        salePrice: '',
        saleDates: '',
        availability,
        shelf: shelfWord(book, variant, { pre, bundle, kind }),
        availabilityDate: pre ? `${pre}T00:00${shopOffset(pre)}` : '',
        gtin: isBook(kind) ? isbn13(variant?.isbn) || isbn13(book.isbn)
          : gtinOf(variant?.barcode) || gtinOf(variant?.isbn) || gtinOf(book.barcode) || gtinOf(book.isbn),
        ...(isBook(kind) ? {} : productAttributes(book, kind, variant)),
      };
      if (variantSale !== null) item.salePrice = money(variantSale);
      if ((variantSale !== null) || (!variant && saleActive(book, now) && was > price)) {
        if (!variant) item.salePrice = money(price);
        const start = String(book.saleStartsAt || '').slice(0, 10);
        const end = String(book.saleEndsAt || '').slice(0, 10);
        if (DATE_ONLY.test(end)) {
          const from = DATE_ONLY.test(start) ? start : shopDate(now);
          item.saleDates = `${from}T00:00${shopOffset(from)}/${end}T23:59${shopOffset(end)}`;
        }
      }
      items.push(item);
    }
  }
  return { items, skipped };
}

// XML 1.0 forbids most control characters; a stray one in a description would break the whole feed.
const xml = value => String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
  .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export function productHighlightsFor(item) {
  const out = [];
  if (Array.isArray(item?.highlights)) {
    for (const h of item.highlights) {
      const clean = String(h || '').trim().slice(0, 150);
      if (clean) out.push(clean);
    }
  }
  if (item?.format) out.push(`Format: ${String(item.format).trim()}`);
  if (item?.material) out.push(`Material: ${String(item.material).trim()}`);
  return [...new Set(out)].slice(0, 6);
}

export function merchantFeedXml(siteUrl, items, { shopName = UNNAMED_SHOP } = {}) {
  const tag = (name, value) => (value === '' || value === undefined || value === null ? '' : `\n      <${name}>${xml(value)}</${name}>`);
  // Google reads the plain one when both are there, so AI words go only in the structured one.
  const words = (name, value, ai) => (ai && value
    ? `\n      <g:structured_${name}><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>${xml(value)}</g:content></g:structured_${name}>`
    : tag(name, value));
  const body = items.map(item => '    <item>'
    + tag('g:id', item.id) + tag('g:item_group_id', item.groupId) + words('title', item.title, item.aiTitle) + words('description', item.description, item.aiDescription)
    + tag('link', item.link) + tag('g:image_link', item.image) + item.additionalImages.map(u => tag('g:additional_image_link', u)).join('')
    + (typeof item.videoLink === 'string' && /^https:\/\//i.test(item.videoLink) ? tag('g:video_link', item.videoLink) : '')
    + tag('g:availability', item.availability) + tag('g:availability_date', item.availabilityDate)
    + tag('g:price', item.price) + tag('g:sale_price', item.salePrice) + tag('g:sale_price_effective_date', item.saleDates)
    + tag('g:brand', item.brand) + (item.gtin ? tag('g:gtin', item.gtin) : tag('g:identifier_exists', 'no'))
    + tag('g:condition', item.condition) + tag('g:google_product_category', item.googleCategory) + tag('g:product_type', item.productType)
    + tag('g:size', item.size) + tag('g:color', item.color) + tag('g:material', item.material) + tag('g:pattern', item.pattern)
    + tag('g:gender', item.gender) + tag('g:age_group', item.ageGroup)
    + (item.bundle ? tag('g:is_bundle', 'yes') : '')
    + productHighlightsFor(item).map(h => tag('g:product_highlight', h)).join('')
    + (item.creators || []).map(person => `\n      <g:product_detail><g:section_name>Book</g:section_name><g:attribute_name>Author</g:attribute_name><g:attribute_value>${xml(person)}</g:attribute_value></g:product_detail>`).join('')
    + '\n    </item>').join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>${xml(shopName)}</title>\n    <link>${xml(siteUrl.replace(/\/$/, '') + '/')}</link>\n    <description>${xml(`${shopName} ${items.length && items.every(i => i.kind && !isBook(i.kind)) ? 'products' : 'books'}`)}</description>\n${body}${body ? '\n' : ''}  </channel>\n</rss>\n`;
}

// ── In stock near you (improvements plan, item 25) ─────────────────────────────────────────────────────────────────
// Google reads this second file each day to show people nearby what is on the shop's shelf. It names the same items as the
// Google file and the shop's code on its Google Maps listing; prices come from the Google file. No copy counts.
export const SHELF_FILE = 'google-local-inventory.xml';
const SHOP_CODE = /^[A-Za-z0-9_-]{1,64}$/;

/** Settings › Google › In stock near you (`settings/website.shelf`), cleaned. On only with a usable shop code. */
export function shelfSettings(saved) {
  const code = typeof saved?.code === 'string' && SHOP_CODE.test(saved.code.trim()) ? saved.code.trim() : '';
  return { on: saved?.on === true && !!code, code, codeDone: saved?.codeDone === true && !!code, locationId: typeof saved?.locationId === 'string' ? saved.locationId : '' };
}

/** The items the shelf file names: those the shop counts. */
export const shelfItems = items => items.filter(item => item.shelf);

/** The shelf file, or '' while the owner has it off. */
export function shelfFeedXml(siteUrl, items, saved, { shopName = UNNAMED_SHOP } = {}) {
  const { on, code } = shelfSettings(saved);
  if (!on) return '';
  const body = shelfItems(items).map(item => `    <item>\n      <g:store_code>${xml(code)}</g:store_code>\n      <g:id>${xml(item.id)}</g:id>\n      <g:availability>${item.shelf}</g:availability>\n    </item>\n`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>${xml(shopName)}</title>\n    <link>${xml(siteUrl.replace(/\/$/, '') + '/')}</link>\n${body}  </channel>\n</rss>\n`;
}

// ── Instagram, Facebook and Pinterest (code plan 24.7) ──────────────────────────────────────────────────────────────
// Meta's Commerce Manager (one catalog for Facebook and Instagram shopping) and Pinterest's catalogs both read a CSV data
// feed with Google's column names. It is built from the same items as the Google file, so price, sale and stock agree
// everywhere. Their availability words have spaces, and neither has "backorder": an item that can be ordered now and
// ships later is "preorder" on both.
export const SOCIAL_FEED_FILE = 'social-product-feed.csv';

const SOCIAL_AVAILABILITY = { in_stock: 'in stock', out_of_stock: 'out of stock', preorder: 'preorder', backorder: 'preorder' };
const SOCIAL_COLUMNS = [
  ['id', i => i.id], ['item_group_id', i => i.groupId], ['title', i => i.title], ['description', i => i.description],
  ['availability', i => SOCIAL_AVAILABILITY[i.availability] || 'out of stock'], ['condition', i => i.condition],
  ['price', i => i.price], ['sale_price', i => i.salePrice], ['sale_price_effective_date', i => i.saleDates],
  ['link', i => i.link], ['image_link', i => i.image], ['additional_image_link', i => (i.additionalImages || []).join(',')],
  ['brand', i => i.brand], ['gtin', i => i.gtin], ['google_product_category', i => i.googleCategory], ['product_type', i => i.productType],
  ['size', i => i.size], ['color', i => i.color], ['material', i => i.material], ['pattern', i => i.pattern], ['gender', i => i.gender], ['age_group', i => i.ageGroup],
];

// One line per item: line breaks become spaces, control characters go, and a field with a comma or quote is quoted.
const csvField = value => {
  const text = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return /[",]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The CSV file Meta Commerce Manager and Pinterest fetch, from merchantFeedItems' items. */
export function socialFeedCsv(items) {
  const header = SOCIAL_COLUMNS.map(([name]) => name).join(',');
  const rows = items.map(item => SOCIAL_COLUMNS.map(([, read]) => csvField(read(item))).join(','));
  return [header, ...rows].join('\n') + '\n';
}

// ── The product list other places read (ads and channels plan, 24 December 2026) ────────────────────────────────────
// Reddit, Microsoft and most other places take Google's file, but only with JPG or PNG photos, and the shop keeps its
// photos as WebP. So this file, and the CSV above, name each photo's JPG twin: /product-photo/<shop>/<file>.jpg, made
// from the shop's own copy when a place asks for it (functions/productPhoto.js). Google takes WebP and keeps the real one.
export const PRODUCT_LIST_FILE = 'product-list.xml';
/** The smallest copy that is still large everywhere (Google asks for 500, and recommends 1500). */
const LIST_PHOTO_WIDTH = 1500;
const OWN_WEBP = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[^/]+\/o\/shops%2F([a-z0-9-]+)%2Fproducts%2F([A-Za-z0-9._-]+)\.webp(?:\?|$)/i;

/** A photo's address as every place can read it. A photo that isn't one of the shop's own WebP copies stays as it is. */
export function listPhoto(siteUrl, url, copies = []) {
  const large = [...copies].filter(c => c && c.url && Number(c.w) >= LIST_PHOTO_WIDTH).sort((a, b) => a.w - b.w)[0];
  const m = OWN_WEBP.exec(large?.url || '') || OWN_WEBP.exec(url || '');
  return m ? `${siteUrl.replace(/\/$/, '')}/product-photo/${m[1]}/${m[2]}.jpg` : url;
}

/** merchantFeedItems' items with photos every place accepts. `books` carries each photo's copies. */
export function listItems(siteUrl, items, books) {
  const copies = new Map(books.flatMap(b => (Array.isArray(b.photos) ? b.photos : [])).filter(p => p?.url && Array.isArray(p.srcset)).map(p => [p.url, p.srcset]));
  const photo = url => (url ? listPhoto(siteUrl, url, copies.get(url)) : url);
  return items.map(item => ({ ...item, image: photo(item.image), additionalImages: (item.additionalImages || []).map(photo) }));
}

/** The product list link's file: Google's shape, with plain titles (only Google knows its mark for AI-written words). */
export const productListXml = (siteUrl, items, options) =>
  merchantFeedXml(siteUrl, items.map(item => ({ ...item, aiTitle: false, aiDescription: false })), options);
