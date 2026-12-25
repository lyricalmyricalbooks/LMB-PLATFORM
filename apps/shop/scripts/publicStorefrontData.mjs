import { createHash } from 'node:crypto';
import { shopDocumentsBase } from './shopProfile.mjs';
import { createRequire } from 'node:module';
import { feedTimeZone, saleActive, preorderDate } from '../src/app/features/site/merchantFeed.mjs';

// The server's copy of src/shared/featureSwitches.ts.
const { featureOn, soldHere, withFeaturesOff } = createRequire(import.meta.url)('../functions/shared/featureSwitches.js');

export function decodeValue(value = {}) {
  if ('mapValue' in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, child]) => [key, decodeValue(child)]));
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decodeValue);
  if ('integerValue' in value) return Number(value.integerValue);
  return value.stringValue ?? value.doubleValue ?? value.booleanValue ?? value.timestampValue ?? null;
}
const decodeDocument = document => ({ ...decodeValue({ mapValue: { fields: document.fields } }), id: document.name.split('/').at(-1), _updateTime: document.updateTime });
async function publicRead(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Public data read failed: ${response.status}`);
  return response.json();
}
export async function readPublicStorefront() {
  // The shop's own folder (the shared system): shops/<shopId>/books, …/settings/website.
  const endpoint = `${await shopDocumentsBase()}/`;
  const [books, pages, settings, reviews] = await Promise.all([readPublishedBooks(endpoint), readPublishedPages(endpoint), publicRead(endpoint + 'settings/website').then(decodeDocument), readApprovedReviews(endpoint)]);
  // A feature the platform's control room has off is left out of the drawn pages, the site map and the feeds too.
  return { books: books.filter(book => soldHere(settings, book)), pages: featureOn(settings, 'blog') ? pages : pages.filter(page => page.kind !== 'post'), settings: withFeaturesOff(settings), reviews: featureOn(settings, 'reviews') ? reviews : [] };
}
// firestore.rules let the public read only books whose status is "published" (private fields live in books/{id}/private/admin),
// so an unfiltered listing is refused: ask for exactly those, a page of `size` at a time by document name.
export const publishedBooksQuery = (afterName = '', size = 300) => ({
  structuredQuery: {
    from: [{ collectionId: 'books' }],
    where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
    limit: size,
    ...(afterName ? { startAt: { values: [{ referenceValue: afterName }], before: false } } : {}),
  },
});
export async function readPublishedBooks(endpoint, fetchImpl = fetch, size = 300) {
  const books = [];
  let after = '';
  for (;;) {
    const response = await fetchImpl(endpoint.replace(/\/$/, '') + ':runQuery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(publishedBooksQuery(after, size)),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Public data read failed: ${response.status}`);
    const rows = await response.json();
    const documents = (Array.isArray(rows) ? rows : []).filter(row => row && row.document).map(row => row.document);
    books.push(...documents.map(decodeDocument));
    if (documents.length < size) return books;
    after = documents.at(-1).name;
  }
}
// firestore.rules let the public read only published pages, so an unfiltered listing of
// `pages` is refused: ask for exactly the published ones (a status == "published" query).
export const publishedPagesQuery = () => ({
  structuredQuery: {
    from: [{ collectionId: 'pages' }],
    where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
  },
});
export async function readPublishedPages(endpoint, fetchImpl = fetch) {
  const response = await fetchImpl(endpoint.replace(/\/$/, '') + ':runQuery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(publishedPagesQuery()),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Public data read failed: ${response.status}`);
  const rows = await response.json();
  return (Array.isArray(rows) ? rows : []).filter(row => row && row.document).map(row => decodeDocument(row.document));
}
/** The journal's published posts (Studio › Journal). [] when they can't be read: the rest of the shop is still drawn. */
export async function readPublishedPosts(endpoint, fetchImpl = fetch) {
  try {
    const query = publishedPagesQuery();
    query.structuredQuery.from = [{ collectionId: 'posts' }];
    const response = await fetchImpl(endpoint.replace(/\/$/, '') + ':runQuery', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query), signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Public data read failed: ${response.status}`);
    const rows = await response.json();
    return (Array.isArray(rows) ? rows : []).filter(row => row && row.document).map(row => decodeDocument(row.document));
  } catch (error) {
    console.warn(`::warning::The journal's posts couldn't be read, so they are left out this time: ${error?.message || error}`);
    return [];
  }
}
// Approved reviews are the only public ones (firestore.rules) and feed each book page's aggregateRating JSON-LD,
// so an approval must rebuild the snapshots even though no book, page or settings document changed.
export const approvedReviewsQuery = (afterName = '', size = 300) => ({
  structuredQuery: {
    from: [{ collectionId: 'reviews' }],
    where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'approved' } } },
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
    limit: size,
    ...(afterName ? { startAt: { values: [{ referenceValue: afterName }], before: false } } : {}),
  },
});
export async function readApprovedReviews(endpoint, fetchImpl = fetch, size = 300) {
  const reviews = [];
  let after = '';
  for (;;) {
    const response = await fetchImpl(endpoint.replace(/\/$/, '') + ':runQuery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(approvedReviewsQuery(after, size)),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Public data read failed: ${response.status}`);
    const rows = await response.json();
    const documents = (Array.isArray(rows) ? rows : []).filter(row => row && row.document).map(row => row.document);
    reviews.push(...documents.map(decodeDocument));
    if (documents.length < size) return reviews;
    after = documents.at(-1).name;
  }
}
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().filter(key => !['updatedAt', '_updateTime'].includes(key)).map(key => [key, stable(value[key])])) : value;
// Only the published design counts: scheduled designs and campaigns are published into `design` by the server
// scheduler (functions/themeSchedule.js, Studio 3.5). A leftover `scheduledPublish` field is ignored.
export function effectivePublishedSettings(settings, _now = new Date().toISOString()) {
  const { draftDesign, scheduledPublish, savedThemes, designPublishedAt, ...published } = settings;
  return published;
}
// A plain release date starts that day in Toronto (src/app/features/site/liveBook.ts releaseArrived).
export function releaseArrived(scheduleDate, nowISO = new Date().toISOString()) {
  if (!scheduleDate) return true;
  const value = String(scheduleDate);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: feedTimeZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nowISO));
    return value <= today;
  }
  const at = Date.parse(value);
  return Number.isFinite(at) ? at <= Date.parse(nowISO) : value <= nowISO;
}
// What the page shows on a given day that no document edit changes: a sale window opening or closing and a
// pre-order reaching its publication date (Toronto calendar days, the same rules as the checkout and the feed).
export function dateDrivenState(book, nowISO) {
  const now = new Date(nowISO);
  return { sale: saleActive(book, now), preorder: preorderDate(book, now) };
}
/** Today in the shop's time zone (Toronto, where schedules live) for an ISO instant, as YYYY-MM-DD. */
export const shopDay = (now = new Date().toISOString()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: feedTimeZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
/** A published page shoppers can read now: a blog post dated after today (src/app/features/site/blogPosts.ts
 *  postScheduled) waits for its day, so the site map, feed and drawings add it then (the fingerprint changes that day). */
export const pageLive = (page, now = new Date().toISOString()) => page?.status === 'published'
  && !(page.kind === 'post' && /^\d{4}-\d{2}-\d{2}$/.test(String(page.publishedOn || '')) && page.publishedOn > shopDay(now));

export function publishedFingerprint({ books, pages, settings, reviews = [] }, now = new Date().toISOString()) {
  const publishedSettings = effectivePublishedSettings(settings, now);
  const live = books.filter(book => (!book.status || book.status === 'published') && releaseArrived(book.scheduleDate, now));
  const liveIds = new Set(live.map(book => book.id));
  const ratings = reviews.filter(review => review.status === 'approved' && liveIds.has(review.bookId))
    .map(({ id, bookId, rating, title, body, authorName, createdAt }) => ({ id, bookId, rating, title, body, authorName, createdAt }))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const snapshot = { dated: Object.fromEntries(live.map(book => [book.id, dateDrivenState(book, now)])), reviews: ratings, books: [...live].sort((a, b) => a.id.localeCompare(b.id)), pages: pages.filter(page => pageLive(page, now)).sort((a, b) => a.id.localeCompare(b.id)), settings: publishedSettings };
  return createHash('sha256').update(JSON.stringify(stable(snapshot))).digest('hex');
}

/**
 * The country codes the shop's shipping zones name (firestore.rules let anyone read shipping-profiles, as checkout does).
 * [] when it can't be read: agent-commerce.json then says nothing about where the shop ships.
 */
export async function readShippingCountries(endpoint, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(endpoint.replace(/\/$/, '') + '/shipping-profiles?pageSize=100', { signal: AbortSignal.timeout(30000) });
    if (!response.ok) return [];
    const profiles = ((await response.json()).documents || []).map(decodeDocument);
    return profiles.flatMap(profile => (profile.zones || []).flatMap(zone => zone?.countries || []));
  } catch {
    return [];
  }
}
