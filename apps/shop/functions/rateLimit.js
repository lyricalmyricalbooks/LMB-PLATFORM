// Fixed-window rate limits for the public endpoints (order lookup, discount
// codes, checkout). Counters live in the server-only `rate-limits` collection;
// firestore.rules deny every browser read/write there.
const crypto = require("crypto");

// Google's front end (Cloud Functions v2 / Cloud Run) APPENDS the address it saw to
// X-Forwarded-For, so anything to the left of it was typed by the client and can be
// rotated to dodge the limits. Walk from the right and skip Google load-balancer and
// private addresses: the first remaining entry is the real connecting client.
const PROXY_PREFIXES = ["35.191.", "130.211.0.", "130.211.1.", "130.211.2.", "130.211.3.", "10.", "192.168.", "169.254.", "127.", "::1", "fc", "fd"];
const isProxyAddress = ip => PROXY_PREFIXES.some(p => ip.toLowerCase().startsWith(p)) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
function clientIpOf(req) {
  const hops = String(req?.headers?.["x-forwarded-for"] || "").split(",").map(s => s.trim()).filter(Boolean);
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!isProxyAddress(hops[i])) return hops[i];
  }
  return hops[0] || req?.ip || req?.socket?.remoteAddress || "unknown";
}

// The visitor's country as the hosting platform saw it (App Engine / Google front end sets and overwrites
// X-AppEngine-Country; a client cannot choose it). Empty when the platform gave none: the "location
// mismatch" signal then stays off rather than guessing from a third-party lookup of the shopper's address.
function serverGeoCountry(req) {
  const raw = String(req?.headers?.["x-appengine-country"] || "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(raw) && raw !== "ZZ" ? raw : "";
}

// The key a connection is limited by. An IPv4 address is its own key. An IPv6 customer owns a whole
// /64 (2^64 addresses), so every address in the same /64 shares one key; otherwise a script could
// take a fresh "connection" for each request and never meet a per-connection cap.
function ipKey(ip) {
  const raw = String(ip || "").trim().toLowerCase().split("%")[0];
  if (!raw.includes(":")) return raw;
  const mapped = /^(?:::ffff:|0:0:0:0:0:ffff:)(\d+\.\d+\.\d+\.\d+)$/.exec(raw);
  if (mapped) return mapped[1];
  const halves = raw.split("::");
  if (halves.length > 2) return raw;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const groups = halves.length === 2 ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  if (groups.length !== 8 || !groups.every(g => /^[0-9a-f]{1,4}$/.test(g))) return raw;
  return `${groups.slice(0, 4).map(g => g.padStart(4, "0")).join(":")}::/64`;
}

// Pure: given the saved counter, decide whether this hit is allowed and what to store.
function nextWindow(saved, nowMs, { max, windowMs }) {
  const start = Number(saved?.windowStart) || 0;
  if (!start || nowMs - start >= windowMs) {
    return { allowed: true, record: { windowStart: nowMs, count: 1 } };
  }
  const count = (Number(saved?.count) || 0) + 1;
  return { allowed: count <= max, record: { windowStart: start, count } };
}

// Fast per-instance sliding-window burst guard to absorb DDoS spikes without Firestore contention.
// Scoped per `db` instance via WeakMap so test harnesses with separate in-memory DBs stay isolated.
const LOCAL_MAX_KEYS = 10_000;
const burstMaps = new WeakMap();
const fallbackBurstMap = new Map();

function burstMapFor(db) {
  if (!db || typeof db !== "object") return fallbackBurstMap;
  let map = burstMaps.get(db);
  if (!map) {
    map = new Map();
    burstMaps.set(db, map);
  }
  return map;
}

function checkLocalBurst(db, id, nowMs, { max, windowMs }) {
  const localBurstMap = burstMapFor(db);
  if (localBurstMap.size >= LOCAL_MAX_KEYS) localBurstMap.clear();
  const prev = localBurstMap.get(id);
  if (!prev || nowMs - prev.windowStart >= windowMs) {
    localBurstMap.set(id, { windowStart: nowMs, count: 1 });
    return true;
  }
  prev.count += 1;
  return prev.count <= max;
}

function isContentionError(err) {
  return err?.code === 10
    || err?.code === "aborted"
    || err?.code === "ABORTED"
    || /ABORTED|contended/i.test(String(err?.message || ""));
}

// Returns true when allowed. Absorbs single-instance floods locally and falls back to local
// burst state on Firestore contention so a flood cannot bypass limits via transaction aborts.
// `key` limits something other than the connection (a signed-in account's uid).
async function hitLimit(db, bucket, req, opts, { key = "" } = {}) {
  const id = `${bucket}_${crypto.createHash("sha256").update(key || ipKey(clientIpOf(req))).digest("hex").slice(0, 32)}`;
  const nowMs = Date.now();
  const localAllowed = checkLocalBurst(db, id, nowMs, opts);
  if (!localAllowed) return false;
  const ref = db.collection("rate-limits").doc(id);
  try {
    return await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const { allowed, record } = nextWindow(snap.exists ? snap.data() : null, nowMs, opts);
      tx.set(ref, { ...record, bucket, expiresAt: new Date(record.windowStart + opts.windowMs * 2) });
      return allowed;
    });
  } catch (err) {
    console.warn(`Rate limit check failed (${bucket}):`, err.message);
    if (isContentionError(err)) return localAllowed;
    return true;
  }
}

const LIMITS = {
  track: { max: 60, windowMs: 10 * 60 * 1000 },
  // Payment status polls (each may read Stripe): the tracking and thank-you pages re-check every few seconds.
  status: { max: 120, windowMs: 10 * 60 * 1000 },
  discount: { max: 30, windowMs: 10 * 60 * 1000 },
  autoDiscount: { max: 120, windowMs: 10 * 60 * 1000 },
  // Checkout's full US tax rate (functions/usLocalRates.js): asked again as the shopper types the address.
  localTax: { max: 120, windowMs: 10 * 60 * 1000 },
  checkout: { max: 30, windowMs: 10 * 60 * 1000 },
  // Endpoints that cost money per call (Shippo rates / address checks, PayPal API).
  shippo: { max: 60, windowMs: 10 * 60 * 1000 },
  paypal: { max: 20, windowMs: 10 * 60 * 1000 },
  // Checkout address finder (Google Places, billed per lookup): per connection, and for the whole shop per day.
  address: { max: 120, windowMs: 10 * 60 * 1000 },
  // 300 a day (~9,000 a month) stays inside Google's 10,000 free requests per month.
  addressShopDay: { max: 300, windowMs: 24 * 60 * 60 * 1000 },
  // Admin AI writing assistant: room for Describe with AI on a few books' photos in a row (admin only; Google's
  // and OpenRouter's own limits still apply, and a used-up Google key hands over to OpenRouter).
  aiWrite: { max: 120, windowMs: 10 * 60 * 1000 },
  // Shopper-side crash reports (functions/clientErrors.js): enough for a page that fails a few times in a row.
  clientError: { max: 20, windowMs: 10 * 60 * 1000 },
  // Reviews with photos (reviewPhotos.js): each one stores files.
  reviewPhotos: { max: 6, windowMs: 60 * 60 * 1000 },
  // Bookings (beta): the Book a time page reads times as the customer pages through days, then books.
  booking: { max: 120, windowMs: 10 * 60 * 1000 },
  // Product pages telling the server what a subscriber looked at (stillThinking.js).
  look: { max: 120, windowMs: 10 * 60 * 1000 },
  // A page opened from a newsletter's link (newsletterResults.js).
  newsletterClick: { max: 60, windowMs: 10 * 60 * 1000 },
  // Events and tickets (events.js): the shop's events page, starting an order and the buyer's own page.
  event: { max: 120, windowMs: 10 * 60 * 1000 },
  // The link page (linkPageStats.js): one visit and a few taps each; a whole café can share one connection.
  linkPage: { max: 240, windowMs: 10 * 60 * 1000 },
  // Donations & tips (giving.js): the Support page and the giver's own page. Opening card pages has its own tighter limits there.
  // Rentals (rentals.js): the Rentals page picks times, so it asks often.
  rental: { max: 150, windowMs: 10 * 60 * 1000 },
  giving: { max: 60, windowMs: 10 * 60 * 1000 },
  // Memberships (memberships.js): the Membership page and the account tab. Opening card pages has its own limit there.
  membership: { max: 60, windowMs: 10 * 60 * 1000 },
  // Admin Overview reads of Google Analytics (each is 3 Data API calls; GA4 allows thousands a day).
  ga4: { max: 60, windowMs: 10 * 60 * 1000 },
  // Books › Import reading an old shop's address (functions/oldShopRead.js): each read can fetch up to 20 pages.
  // One whole move of a big shop asks about 20 times (10 parts of products, then its details, pages and posts).
  oldShop: { max: 40, windowMs: 10 * 60 * 1000 },
  // A fair helper's card payments by QR (functions/fairHelperPay.js): each sale makes one checkout and asks a few
  // dozen times whether it's paid, so a busy afternoon fits easily.
  fairHelperPay: { max: 400, windowMs: 10 * 60 * 1000 },
  // Receipts emailed from the Fair till (functions/tillReceipt.js): a busy table, never a mailing list.
  tillReceipt: { max: 60, windowMs: 10 * 60 * 1000 },
  // Two-step backup codes (functions/twoStepBackup.js): a few typing mistakes, never a guessing run.
  twoStepBackup: { max: 10, windowMs: 10 * 60 * 1000 },
  // A signed-in shopper's own data copy (privacyRequests.js), per account: each copy runs several lookups.
  myDataExport: { max: 5, windowMs: 60 * 60 * 1000 },
};

module.exports = { clientIpOf, ipKey, serverGeoCountry, nextWindow, hitLimit, LIMITS };
