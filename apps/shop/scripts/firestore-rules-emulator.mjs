// Behavioural check of firestore.rules against the real rules engine (Firestore emulator).
// CI runs it on every pull request (job firestore-rules in .github/workflows/ci.yml). It is not part of
// `pnpm test` (it needs Java and the emulator). Locally, from an empty folder outside the repo:
//   npm i @firebase/rules-unit-testing@6.0.0 firebase@13.4.0 firebase-tools@15.32.1 && cp <repo>/scripts/firestore-rules-emulator.mjs .
//   RULES_FILE=<repo>/firestore.rules npx firebase emulators:exec --only firestore --project demo-rules "node firestore-rules-emulator.mjs"
// It caught that an unrolled per-line order check exceeded the 1000-expression limit and
// refused every guest order, which the text checks in src/app/securityRules.test.ts can't see.
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, collection, collectionGroup, query, where, orderBy, documentId, writeBatch, increment, serverTimestamp, Timestamp } from "firebase/firestore";

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");
const rulesPath = process.env.RULES_FILE || new URL("../firestore.rules", import.meta.url);
const rules = readFileSync(rulesPath, "utf8");
const env = await initializeTestEnvironment({ projectId: "demo-rules", firestore: { rules, host, port: Number(port) } });
let failures = 0;
async function check(name, p) { try { await p; console.log("ok  ", name); } catch (e) { failures++; console.log("FAIL", name, e.message); } }

// The shared system (LMB-PLATFORM docs/shared-system.md): every shop is a folder, shops/<id>, in one database, and a
// sign-in belongs to one shop's sign-in list (its tenant). The checks below run in shop "s1"; the last block proves that
// nothing from shop "s2" (or a sign-in with no tenant) gets into it. Each shop's record names its tenant and owner.
const SHOP = "s1";
const TENANT = "tenant-s1";
const folder = (fs, shop = SHOP) => doc(fs, "shops", shop);
/** A signed-in person of `tenant`'s shop, reading and writing inside `shop`'s folder. */
function signedIn(uid, claims = {}, { tenant = TENANT, shop = SHOP } = {}) {
  const firebase = { sign_in_provider: "password", ...(claims.firebase || {}), ...(tenant ? { tenant } : {}) };
  return folder(env.authenticatedContext(uid, { ...claims, firebase }).firestore(), shop);
}
await env.withSecurityRulesDisabled(async ctx => {
  await setDoc(doc(ctx.firestore(), "shops/s1"), { tenant: TENANT, ownerEmail: "owner@example.com" });
  await setDoc(doc(ctx.firestore(), "shops/s2"), { tenant: "tenant-s2", ownerEmail: "owner2@example.com" });
});

await env.withSecurityRulesDisabled(async ctx => {
  const db = folder(ctx.firestore());
  await setDoc(doc(db, "pages/pub"), { status: "published", title: "About" });
  await setDoc(doc(db, "pages/draft"), { status: "draft", title: "Secret" });
  await setDoc(doc(db, "posts/pub"), { status: "published", title: "Launch Note", slug: "launch-note" });
  await setDoc(doc(db, "posts/draft"), { status: "draft", title: "Early Draft", slug: "early-draft" });
  await setDoc(doc(db, "pages/locked-page"), { status: "password", title: "Trade prices", body: "Secret list" });
  await setDoc(doc(db, "reviews/existing"), { status: "approved", createdAt: "x" });
  // Blog comments: one post open to comments, one closed, one plain page, and one comment already approved.
  await setDoc(doc(db, "pages/post-open"), { status: "published", kind: "post", commentsOn: true, title: "Open" });
  await setDoc(doc(db, "pages/post-closed"), { status: "published", kind: "post", title: "Closed" });
  await setDoc(doc(db, "comments/seen"), { pageId: "post-open", authorName: "A", body: "Hi", status: "approved", createdAt: "x" });
  await setDoc(doc(db, "comments/waiting"), { pageId: "post-open", authorName: "B", body: "Hi", status: "pending", createdAt: "x" });
  // Books: published ones are public; drafts, archived and records saved before statuses existed are not.
  await setDoc(doc(db, "books/pub"), { status: "published", title: "Public book", retailPrice: 20 });
  await setDoc(doc(db, "books/draft"), { status: "draft", title: "Unannounced" });
  await setDoc(doc(db, "books/old"), { title: "No status yet" });
  await setDoc(doc(db, "books/pub/private/admin"), { costPrice: 6.5, shelfLocation: "B2" });
  await setDoc(doc(db, "analytics/seeded"), { date: "seeded", visits: 5 });
  await setDoc(doc(db, "members/owner@example.com"), { role: "owner", addedBy: "setup" });
});
const anon = folder(env.unauthenticatedContext().firestore());
const today = new Date().toISOString().split("T")[0];

// pages
await check("anon reads published page", assertSucceeds(getDoc(doc(anon, "pages/pub"))));
await check("anon can't read draft page", assertFails(getDoc(doc(anon, "pages/draft"))));
await check("anon published query", assertSucceeds(getDocs(query(collection(anon, "pages"), where("status", "==", "published")))));
await check("anon unfiltered list refused", assertFails(getDocs(collection(anon, "pages"))));

// posts (journal)
await check("anon reads published post", assertSucceeds(getDoc(doc(anon, "posts/pub"))));
await check("anon can't read draft post", assertFails(getDoc(doc(anon, "posts/draft"))));
await check("anon published posts query", assertSucceeds(getDocs(query(collection(anon, "posts"), where("status", "==", "published")))));
await check("anon unfiltered posts list refused", assertFails(getDocs(collection(anon, "posts"))));
await check("anon can't write post", assertFails(setDoc(doc(anon, "posts/x"), { status: "published", title: "Hack", slug: "hack" })));

// analytics
await check("visit today", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, visits: increment(1) }, { merge: true })));
await check("funnel today (update)", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, funnel: { add_to_cart: increment(1) } }, { merge: true })));
await check("made-up day refused", assertFails(setDoc(doc(anon, "analytics", "1999-01-01"), { date: "1999-01-01", visits: increment(1) }, { merge: true })));
await check("bad id refused", assertFails(setDoc(doc(anon, "analytics", "spam-doc"), { date: "spam-doc" }, { merge: true })));
await check("mismatched date refused", assertFails(setDoc(doc(anon, "analytics", today), { date: "2020-01-01" }, { merge: true })));

// live visitors: one more on the server's current minute, nothing else
{
  const now = new Date();
  const liveDay = now.toISOString().slice(0, 10);
  const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
  const liveRef = doc(anon, "live", liveDay);
  await check("a shop tab adds one to this minute", assertSucceeds(setDoc(liveRef, { date: liveDay, m: { [String(minute)]: increment(1) } }, { merge: true })));
  await check("and again (another tab)", assertSucceeds(setDoc(liveRef, { date: liveDay, m: { [String(minute)]: increment(1) } }, { merge: true })));
  await check("a live count can't jump by more than one", assertFails(setDoc(liveRef, { date: liveDay, m: { [String(minute)]: 500 } }, { merge: true })));
  await check("a live count far from now refused", assertFails(setDoc(liveRef, { date: liveDay, m: { [String((minute + 300) % 1440)]: increment(1) } }, { merge: true })));
  await check("a live count can't be wiped", assertFails(setDoc(liveRef, { date: liveDay, m: {} })));
  await check("another day's live doc refused", assertFails(setDoc(doc(anon, "live", "2020-01-01"), { date: "2020-01-01", m: { [String(minute)]: increment(1) } }, { merge: true })));
  await check("extra fields on the live doc refused", assertFails(setDoc(liveRef, { date: liveDay, spam: "x" }, { merge: true })));
  await check("anon can't read the live count", assertFails(getDoc(liveRef)));
}

// newsletter: double opt-in means browsers can't add (or read) subscribers at all
await check("anon can't add a newsletter signup", assertFails(setDoc(doc(anon, "newsletter/stranger@example.com"), { email: "stranger@example.com", subscribedAt: "x", source: "website" })));
await check("anon can't pre-confirm a signup", assertFails(setDoc(doc(anon, "newsletter/stranger@example.com"), { email: "stranger@example.com", status: "confirmed", subscribedAt: "x" })));
await check("anon can't read the newsletter list", assertFails(getDoc(doc(anon, "newsletter/stranger@example.com"))));
// analytics counters can't be forged (#111)
const tomorrow = new Date(Date.now() + 864e5).toISOString().split("T")[0];
const yesterday = new Date(Date.now() - 864e5).toISOString().split("T")[0];
await check("a normal first visit on an earlier day creates its doc (control)", assertSucceeds(setDoc(doc(anon, "analytics", yesterday), { date: yesterday, visits: increment(1) }, { merge: true })));
await check("negative visits on create refused", assertFails(setDoc(doc(anon, "analytics", tomorrow), { date: tomorrow, visits: -1000000000 }, { merge: true })));
await check("a visit can't be more than one", assertFails(setDoc(doc(anon, "analytics", tomorrow), { date: tomorrow, visits: 50 }, { merge: true })));
await check("forged funnel value refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, funnel: { purchase: 999999 } }, { merge: true })));
await check("funnel key outside the known four refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, funnel: { made_up: increment(1) } }, { merge: true })));
await check("funnel purchase +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, funnel: { purchase: increment(1) } }, { merge: true })));
await check("funnel can't go back down", assertFails(setDoc(doc(anon, "analytics", today), { date: today, funnel: { add_to_cart: 0 } }, { merge: true })));
await check("device bucket +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, devices: { mobile: increment(1) } }, { merge: true })));
await check("unknown device bucket refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, devices: { toaster: increment(1) } }, { merge: true })));
await check("source +1 ok (one entry per write)", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, sources: { google: increment(1) } }, { merge: true })));
await check("two sources in one write refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, sources: { bing: increment(1), duckduckgo: increment(1) } }, { merge: true })));
await check("a write can't wipe the sources map", assertFails(setDoc(doc(anon, "analytics", today), { date: today, sources: { other: increment(1) } })));
// Overview analytics 3.0: per-book bag/wishlist adds, unbuyable views, checkout steps and page speed
await check("book added to bag +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, bookAdds: { book1: increment(1) } }, { merge: true })));
await check("wishlist add +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, wishlistAdds: { book1: increment(1) } }, { merge: true })));
await check("unbuyable view +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, unbuyableViews: { book1: increment(1) } }, { merge: true })));
await check("two books in one bag write refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, bookAdds: { a: increment(1), b: increment(1) } }, { merge: true })));
await check("checkout step +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, checkout: { pay: increment(1) } }, { merge: true })));
await check("unknown checkout step refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, checkout: { made_up: increment(1) } }, { merge: true })));
await check("forged checkout count refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, checkout: { declined: 5000 } }, { merge: true })));
await check("page speed +1 ok", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, vitals: { phone_ggg: increment(1) } }, { merge: true })));
// A busy day: every map on the doc at once. A merge write carries all of them, and must still fit the rules budget.
{
  const busy = today;
  const many = (prefix, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i}`, 3]));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(folder(ctx.firestore()), "analytics", busy), {
      date: busy, visits: 500, funnel: { view: 40, add_to_cart: 9, checkout_start: 5, purchase: 2 }, devices: { mobile: 9, tablet: 1, desktop: 4 },
      sources: many("s", 59), searches: many("q", 149), noResults: many("n", 149), bookViews: many("b", 299), categoryViews: many("c", 99),
      bookAdds: many("b", 299), wishlistAdds: many("b", 299), unbuyableViews: many("b", 299),
      checkout: { email: 5, address: 4, delivery: 4, pay: 3, fields: 1, declined: 1, failed: 1 }, vitals: many("phone_gg", 1),
    });
  });
  await check("busy day: a visit still counts", assertSucceeds(setDoc(doc(anon, "analytics", busy), { date: busy, visits: increment(1) }, { merge: true })));
  await check("busy day: a book view still counts", assertSucceeds(setDoc(doc(anon, "analytics", busy), { date: busy, bookViews: { b1: increment(1) } }, { merge: true })));
  await check("busy day: a funnel step still counts", assertSucceeds(setDoc(doc(anon, "analytics", busy), { date: busy, funnel: { view: increment(1) } }, { merge: true })));
  await check("busy day: a checkout step still counts", assertSucceeds(setDoc(doc(anon, "analytics", busy), { date: busy, checkout: { email: increment(1) } }, { merge: true })));
  await check("busy day: a page speed visit still counts", assertSucceeds(setDoc(doc(anon, "analytics", busy), { date: busy, vitals: { computer_ggg: increment(1) } }, { merge: true })));
  await check("busy day: a checkout step can't go down", assertFails(setDoc(doc(anon, "analytics", busy), { date: busy, checkout: { pay: -5 } }, { merge: true })));
  await check("busy day: a sources map can't be emptied", assertFails(setDoc(doc(anon, "analytics", busy), { date: busy, sources: {} })));
}
// Combined counter writes (lib/commerce.ts planCounterWrites): one write may carry the visit, several maps and several
// fixed keys, but still one entry per free-key map and +1 per fixed key.
await check("combined: visit + source + device in one write", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, visits: increment(1), sources: { google: increment(1) }, devices: { mobile: increment(1) } }, { merge: true })));
await check("combined: book page view, book, unbuyable and a category in one write", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, funnel: { view: increment(1) }, bookViews: { bk1: increment(1) }, unbuyableViews: { bk1: increment(1) }, categoryViews: { POETRY: increment(1) } }, { merge: true })));
await check("combined: two funnel steps and two checkout steps in one write", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, funnel: { view: increment(1), add_to_cart: increment(1) }, checkout: { email: increment(1), address: increment(1) } }, { merge: true })));
await check("combined: repeats of one search term added together", assertSucceeds(setDoc(doc(anon, "analytics", today), { date: today, searches: { poems: increment(2) } }, { merge: true })));
await check("combined: two categories in one write refused (planner splits them)", assertFails(setDoc(doc(anon, "analytics", today), { date: today, funnel: { view: increment(1) }, categoryViews: { A: increment(1), B: increment(1) } }, { merge: true })));
await check("combined: two visits in one write refused (planner splits them)", assertFails(setDoc(doc(anon, "analytics", today), { date: today, visits: increment(2), sources: { google: increment(1) } }, { merge: true })));
{
  // The heaviest writes the planner allows (rules cost 12, commerce.ts MAX_WRITE_RULE_COST) on a busy doc must pass.
  // One touching every map at once is refused by the engine (cost ~25), which is why the planner caps a write.
  const busy2 = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const many = (prefix, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i}`, 3]));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(folder(ctx.firestore()), "analytics", busy2), {
      date: busy2, visits: 500, funnel: { view: 40, add_to_cart: 9, checkout_start: 5, purchase: 2 }, devices: { mobile: 9, tablet: 1, desktop: 4 },
      sources: many("s", 50), searches: many("q", 140), noResults: many("n", 140), bookViews: many("b", 290), categoryViews: many("c", 90),
      bookAdds: many("b", 290), wishlistAdds: many("b", 290), unbuyableViews: many("b", 290),
      checkout: { email: 5, address: 4, delivery: 4, pay: 3, fields: 1, declined: 1, failed: 1 }, vitals: many("phone_gg", 1),
    });
  });
  const i = () => increment(1);
  await check("busy day: heaviest combined write (checkout + funnel + visit + one map) counts", assertSucceeds(setDoc(doc(anon, "analytics", busy2), {
    date: busy2, visits: i(), funnel: { view: i(), add_to_cart: i(), checkout_start: i(), purchase: i() },
    checkout: { email: i(), address: i(), delivery: i(), pay: i(), fields: i(), declined: i(), failed: i() }, sources: { new1: i() },
  }, { merge: true })));
  await check("busy day: heaviest combined write (checkout + devices + visit + two maps) counts", assertSucceeds(setDoc(doc(anon, "analytics", busy2), {
    date: busy2, visits: i(), devices: { mobile: i(), tablet: i(), desktop: i() },
    checkout: { email: i(), address: i(), delivery: i(), pay: i(), fields: i(), declined: i(), failed: i() }, searches: { newq: i() }, bookViews: { newb: i() },
  }, { merge: true })));
  await check("busy day: heaviest combined write (funnel + devices + five maps) counts", assertSucceeds(setDoc(doc(anon, "analytics", busy2), {
    date: busy2, visits: i(), funnel: { view: i(), add_to_cart: i(), checkout_start: i(), purchase: i() }, devices: { mobile: i(), tablet: i(), desktop: i() },
    sources: { new2: i() }, noResults: { newn: i() }, categoryViews: { newc: i() }, bookAdds: { newb: i() }, unbuyableViews: { newb: i() },
  }, { merge: true })));
  await check("busy day: heaviest combined write (nine free maps) counts", assertSucceeds(setDoc(doc(anon, "analytics", busy2), {
    date: busy2, visits: i(), sources: { new3: i() }, searches: { newq2: i() }, noResults: { newn2: i() }, bookViews: { newb2: i() }, categoryViews: { newc2: i() },
    bookAdds: { newb2: i() }, wishlistAdds: { newb2: i() }, unbuyableViews: { newb2: i() }, vitals: { phone_ggg: i() },
  }, { merge: true })));
}
await check("unknown analytics field refused", assertFails(setDoc(doc(anon, "analytics", today), { date: today, madeUp: { x: increment(1) } }, { merge: true })));

// reviews + contacts
{
  const createdAt = new Date().toISOString();
  const b = writeBatch(anon.firestore);
  b.set(doc(anon, "reviews/r1"), { bookId: "b", authorName: "A", rating: 5, title: "", body: "Nice", status: "pending", createdAt });
  b.set(doc(anon, "reviewContacts/r1"), { email: "a@b.co", createdAt });
  await check("review + contact batch", assertSucceeds(b.commit()));
}
await check("contact alone refused", assertFails(setDoc(doc(anon, "reviewContacts/r2"), { email: "a@b.co", createdAt: "x" })));
await check("contact on existing review refused", assertFails(setDoc(doc(anon, "reviewContacts/existing"), { email: "a@b.co", createdAt: "x" })));
{
  const createdAt = new Date().toISOString();
  const b = writeBatch(anon.firestore);
  b.set(doc(anon, "reviews/r3"), { bookId: "b", rating: 5, body: "Nice", status: "pending", createdAt });
  await check("review without email", assertSucceeds(b.commit()));
  // Photos only come through the server (functions/reviewPhotos.js).
  const r = { bookId: "b", rating: 5, body: "Nice", status: "pending", createdAt };
  await check("a visitor can't put a photo on a review", assertFails(setDoc(doc(anon, "reviews/r4"), { ...r, photos: [{ src: "https://x.example/a.jpg" }] })));
  await check("nor name waiting photos", assertFails(setDoc(doc(anon, "reviews/r5"), { ...r, heldPhotos: [{ path: "client-photos/x" }] })));
}

// blog comments
{
  const c = (over = {}) => ({ pageId: "post-open", authorName: "Reader", body: "Lovely post.", status: "pending", createdAt: new Date().toISOString(), ...over });
  await check("a reader comments on an open post", assertSucceeds(setDoc(doc(anon, "comments/c1"), c())));
  await check("a comment can't arrive approved", assertFails(setDoc(doc(anon, "comments/c2"), c({ status: "approved" }))));
  await check("no comments on a closed post", assertFails(setDoc(doc(anon, "comments/c3"), c({ pageId: "post-closed" }))));
  await check("no comments on a plain page", assertFails(setDoc(doc(anon, "comments/c4"), c({ pageId: "pub" }))));
  await check("no comments on a missing page", assertFails(setDoc(doc(anon, "comments/c5"), c({ pageId: "nope" }))));
  await check("a comment with an extra field refused", assertFails(setDoc(doc(anon, "comments/c6"), { ...c(), email: "a@b.co" })));
  await check("an empty comment refused", assertFails(setDoc(doc(anon, "comments/c7"), c({ body: "" }))));
  await check("a huge comment refused", assertFails(setDoc(doc(anon, "comments/c8"), c({ body: "x".repeat(2001) }))));
  await check("the public reads approved comments of a post", assertSucceeds(getDocs(query(collection(anon, "comments"), where("pageId", "==", "post-open"), where("status", "==", "approved")))));
  await check("the public can't read a waiting comment", assertFails(getDoc(doc(anon, "comments/waiting"))));
  await check("the public can't approve a comment", assertFails(updateDoc(doc(anon, "comments/waiting"), { status: "approved" })));
  const owner = signedIn("admin", { email: "owner@example.com", email_verified: true });
  await check("the owner approves a comment", assertSucceeds(updateDoc(doc(owner, "comments/waiting"), { status: "approved" })));
  await check("the owner deletes a comment", assertSucceeds(deleteDoc(doc(owner, "comments/c1"))));
  const otherOwner = signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  await check("this shop's owner can't read another shop's waiting comments", assertFails(getDocs(query(collection(otherOwner, "comments"), where("status", "==", "pending")))));
  await check("a comment can't land in another shop's post", assertFails(setDoc(doc(folder(env.unauthenticatedContext().firestore(), "s2"), "comments/x"), c())));
}

// customers
const user = signedIn("u1", { email: "reader@example.com", email_verified: true });
await check("own profile create", assertSucceeds(setDoc(doc(user, "customers/u1"), { uid: "u1", email: "reader@example.com", name: "Reader" })));
await check("own profile address update", assertSucceeds(setDoc(doc(user, "customers/u1"), { uid: "u1", email: "reader@example.com", name: "Reader", phone: "555", defaultAddress: { street: "1 Main", city: "Toronto", state: "ON", zip: "M1M1M1", country: "Canada" } })));
await check("other email refused", assertFails(setDoc(doc(user, "customers/u1"), { uid: "u1", email: "victim@example.com", name: "x" })));
await check("huge name refused", assertFails(setDoc(doc(user, "customers/u1"), { uid: "u1", email: "reader@example.com", name: "x".repeat(500) })));
await check("extra key refused", assertFails(setDoc(doc(user, "customers/u1"), { uid: "u1", email: "reader@example.com", name: "x", junk: "y" })));
const noEmail = signedIn("u2", {});
await check("no-email account with blank email", assertSucceeds(setDoc(doc(noEmail, "customers/u2"), { uid: "u2", email: "", name: "" })));
await check("no-email account naming an email refused", assertFails(setDoc(doc(noEmail, "customers/u2"), { uid: "u2", email: "victim@example.com", name: "" })));

// orders
const key = "a".repeat(64);
const order = (over = {}) => ({
  customer: { name: "Reader", email: "reader@example.com", phone: "", address: { street: "1 Main", unit: "", city: "Toronto", state: "ON", zip: "M1M", country: "Canada" }, billingAddress: { state: "", country: "Canada" } },
  customerId: null, referralSource: "direct", addressVerified: true, addressError: "",
  items: [{ id: "b1", variantId: null, variantName: null, title: "Book", price: 10, quantity: 2, photoUrl: "", stripePriceId: null, shippingProfileId: null }],
  subtotal: 20, discount: 0, shipping: 0, shippingMethod: null, tax: 0, total: 20, status: "pending_payment", paymentStatus: "unpaid",
  paymentMethod: "Stripe", paymentInstructions: "", testMode: false, appliedDiscount: null, metadata: { userAgent: "Mozilla/5.0", platform: "web" },
  trackingKey: key, createdAt: "now", updatedAt: "now", activity: [], ...over,
});
await check("normal guest order", assertSucceeds(setDoc(doc(anon, "orders/AB-1"), { ...order(), orderId: "AB-1" })));
// Everything checkout can send at once (a note, a discount, a gift card, a named address, the billing block): the
// heaviest guest order must stay under the rules engine's 1000-expression limit, or every such order is refused.
await check("fullest guest order ok", assertSucceeds(setDoc(doc(anon, "orders/AB-2"), { ...order({
  customer: { name: "Reader", email: "reader@example.com", phone: "555-0100", address: { name: "Sam Reader", street: "1 Main", unit: "2", city: "Toronto", state: "ON", zip: "M1M", country: "Canada" }, billingAddress: { state: "ON", country: "Canada" } },
  orderNote: "Please gift wrap", giftCards: ["ABCD-1234"], appliedDiscount: { code: "WELCOME10", type: "percentage", value: 10 }, tipMinor: 300, referralCode: "REF-ABC234",
}), orderId: "AB-2" })));
// a tip at checkout (Donations & tips): whole cents up to 1,000.00; priceOrder checks the rest
await check("order with a tip ok", assertSucceeds(setDoc(doc(anon, "orders/AB-24"), { ...order({ tipMinor: 500 }), orderId: "AB-24" })));
// Tell a friend (functions/tellFriend.js): a share code goes on the order; the list of codes is the server's alone.
await check("oversized share code refused", assertFails(setDoc(doc(anon, "orders/AB-28"), { ...order({ referralCode: "x".repeat(50) }), orderId: "AB-28" })));
await check("customer can't give themselves a referral reward", assertFails(setDoc(doc(anon, "orders/AB-29"), { ...order({ referralReward: { minor: 500 } }), orderId: "AB-29" })));
await check("share codes closed", assertFails(getDoc(doc(anon, "referralCodes/REF-ABC234"))));
await check("share codes can't be written", assertFails(setDoc(doc(user, "referralCodes/REF-ABC234"), { email: "reader@example.com" })));
// Bring people back (functions/bringBack.js): who had which email is the server's alone.
await check("saved lists closed", assertFails(getDoc(doc(user, "savedProducts/abc"))));
await check("saved lists can't be written", assertFails(setDoc(doc(user, "savedProducts/abc"), { email: "reader@example.com", items: ["b1"] })));
// What a customer keeps in their account (functions/customerAccount.js) goes through the server, even their own.
await check("account lists closed", assertFails(getDoc(doc(user, "customerLists/user"))));
await check("account lists can't be written", assertFails(setDoc(doc(user, "customerLists/user"), { saved: ["b1"] })));
await check("price drop sends closed", assertFails(getDoc(doc(user, "priceDrops/b1"))));
await check("bring back records closed", assertFails(getDoc(doc(user, "returnEmails/abc"))));
await check("bring back records can't be written", assertFails(setDoc(doc(user, "returnEmails/abc"), { email: "reader@example.com" })));
// Joining a launch's list: the sign-up may carry the random key that lets someone leave again, and nothing else new.
const listed = (more = {}) => ({ email: "reader@example.com", bookId: "b1", bookTitle: "Vase", variantId: "", variantName: "", status: "waiting", createdAt: "2026-12-24T00:00:00.000Z", ...more });
await check("joining a list ok", assertSucceeds(setDoc(doc(anon, "stockAlerts/reader@example.com__b1__"), listed({ leaveKey: "ab".repeat(16) }))));
await check("joining twice refused", assertFails(setDoc(doc(anon, "stockAlerts/reader@example.com__b1__"), listed({ leaveKey: "cd".repeat(16) }))));
await check("a made-up leave key refused", assertFails(setDoc(doc(anon, "stockAlerts/reader@example.com__b2__"), listed({ bookId: "b2", leaveKey: "short" }))));
await check("lists closed", assertFails(getDoc(doc(user, "stockAlerts/reader@example.com__b1__"))));
// Launches (functions/launches.js): who waited for what is the server's alone, the owner's browser included.
await check("launch records closed", assertFails(getDoc(doc(user, "launches/b1"))));
await check("launch records can't be written", assertFails(setDoc(doc(user, "launches/b1"), { launchedAt: "2026-12-24T00:00:00.000Z" })));
await check("launch lists closed", assertFails(getDoc(doc(user, "launchPeople/b1__abc"))));
await check("early access lists closed", assertFails(getDoc(doc(user, "launchGuests/b1__abc"))));
await check("early access lists can't be written", assertFails(setDoc(doc(anon, "launchGuests/b1__abc"), { email: "reader@example.com", bookId: "b1", round: "r" })));
await check("launch lists can't be written", assertFails(setDoc(doc(anon, "launchPeople/b1__abc"), { email: "reader@example.com", bookId: "b1" })));
// The welcome offer (functions/welcomeOfferJobs.js): who was sent a code is the server's alone.
await check("welcome codes closed", assertFails(getDoc(doc(user, "welcomeOffers/abc"))));
await check("welcome codes can't be written", assertFails(setDoc(doc(user, "welcomeOffers/abc"), { sentAt: "2026-12-24T00:00:00.000Z" })));
// Campaign links (Marketing › Campaign links): the owner's alone, in their own shop.
{
  const link = { name: "Winter market poster", place: "poster", opens: "home", path: "/", createdAt: "now", visits: 0, days: {} };
  const owner = signedIn("admin", { email: "owner@example.com", email_verified: true });
  const elsewhere = signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  await check("the owner makes a campaign link", assertSucceeds(setDoc(doc(owner, "campaignLinks/winter-market"), link)));
  await check("the owner reads their campaign links", assertSucceeds(getDocs(collection(owner, "campaignLinks"))));
  await check("a campaign link with a huge address refused", assertFails(setDoc(doc(owner, "campaignLinks/long"), { ...link, path: `/${"x".repeat(500)}` })));
  await check("a shopper can't read a campaign link", assertFails(getDoc(doc(anon, "campaignLinks/winter-market"))));
  await check("a customer can't change where a campaign link goes", assertFails(setDoc(doc(user, "campaignLinks/winter-market"), { ...link, path: "/page/x" })));
  await check("this shop's owner can't read another shop's campaign links", assertFails(getDocs(collection(elsewhere, "campaignLinks"))));
  await check("this shop's owner can't make a campaign link in another shop", assertFails(setDoc(doc(elsewhere, "campaignLinks/x"), link)));
  await check("the owner deletes a campaign link", assertSucceeds(deleteDoc(doc(owner, "campaignLinks/winter-market"))));
}
// What the link page did (functions/linkPageStats.js): counted and read by the server alone, in this shop and any other.
await check("link page counts can't be read by a shopper", assertFails(getDoc(doc(anon, "linkPageStats/2026-12-25"))));
await check("link page counts can't be written by a shopper", assertFails(setDoc(doc(anon, "linkPageStats/2026-12-25"), { visits: 9000 })));
await check("another shop's owner can't read the link page counts", assertFails(getDocs(collection(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "linkPageStats"))));
// Still on your mind? (functions/stillThinking.js): what a subscriber looked at is the server's alone.
await check("product looks closed", assertFails(getDoc(doc(user, "productLooks/abc"))));
await check("product looks can't be written", assertFails(setDoc(doc(user, "productLooks/abc"), { email: "reader@example.com", bookId: "b1" })));
await check("negative tip refused", assertFails(setDoc(doc(anon, "orders/AB-25"), { ...order({ tipMinor: -500 }), orderId: "AB-25" })));
await check("huge tip refused", assertFails(setDoc(doc(anon, "orders/AB-26"), { ...order({ tipMinor: 100001 }), orderId: "AB-26" })));
await check("fractional tip refused", assertFails(setDoc(doc(anon, "orders/AB-27"), { ...order({ tipMinor: 1.5 }), orderId: "AB-27" })));
await check("50 good lines ok", assertSucceeds(setDoc(doc(anon, "orders/AB-4"), { ...order({ items: Array.from({ length: 50 }, () => ({ id: "b", quantity: 99 })) }), orderId: "AB-4" })));
await check("bloated metadata refused", assertFails(setDoc(doc(anon, "orders/AB-5"), { ...order({ metadata: { userAgent: "x".repeat(5000), platform: "web" } }), orderId: "AB-5" })));
await check("bloated customer refused", assertFails(setDoc(doc(anon, "orders/AB-6"), { ...order({ customer: { name: "x".repeat(1000), email: "a@b.co" } }), orderId: "AB-6" })));

// guest orders: every field has a type and a size (#112)
await check("negative total refused", assertFails(setDoc(doc(anon, "orders/AB-10"), { ...order({ total: -5 }), orderId: "AB-10" })));
await check("huge total refused", assertFails(setDoc(doc(anon, "orders/AB-11"), { ...order({ total: 1e12 }), orderId: "AB-11" })));
await check("string total refused", assertFails(setDoc(doc(anon, "orders/AB-12"), { ...order({ total: "20" }), orderId: "AB-12" })));
await check("huge shippingMethod refused", assertFails(setDoc(doc(anon, "orders/AB-13"), { ...order({ shippingMethod: "x".repeat(5000) }), orderId: "AB-13" })));
await check("object shippingMethod refused", assertFails(setDoc(doc(anon, "orders/AB-14"), { ...order({ shippingMethod: { a: 1 } }), orderId: "AB-14" })));
await check("bloated appliedDiscount refused", assertFails(setDoc(doc(anon, "orders/AB-15"), { ...order({ appliedDiscount: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, i])) }), orderId: "AB-15" })));
await check("long activity list refused", assertFails(setDoc(doc(anon, "orders/AB-16"), { ...order({ activity: Array.from({ length: 20 }, () => ({ type: "event" })) }), orderId: "AB-16" })));
await check("extra customer key refused", assertFails(setDoc(doc(anon, "orders/AB-17"), { ...order({ customer: { ...order().customer, isAdmin: true } }), orderId: "AB-17" })));
await check("non-boolean testMode refused", assertFails(setDoc(doc(anon, "orders/AB-18"), { ...order({ testMode: "yes" }), orderId: "AB-18" })));
await check("free order (total 0) ok", assertSucceeds(setDoc(doc(anon, "orders/AB-19"), { ...order({ total: 0, subtotal: 0, paymentMethod: "Free" }), orderId: "AB-19" })));
// how the shopper found the shop (src/app/lib/visitSource.ts): one JSON string
const acq = JSON.stringify({ source: "instagram", medium: "social", campaign: "fall", term: "t", content: "c", referrer: "l.instagram.com", landingPage: "/books/x", clickId: "fbclid", firstSeenAt: "2026-10-18T00:00:00.000Z" });
await check("order with acquisition ok", assertSucceeds(setDoc(doc(anon, "orders/AB-20"), { ...order({ acquisition: acq }), orderId: "AB-20" })));
await check("long acquisition refused", assertFails(setDoc(doc(anon, "orders/AB-22"), { ...order({ acquisition: "x".repeat(2001) }), orderId: "AB-22" })));
await check("acquisition as a map refused", assertFails(setDoc(doc(anon, "orders/AB-23"), { ...order({ acquisition: { source: "x" } }), orderId: "AB-23" })));

// books: shoppers see published books only, never the private fields (#18)
await check("anon reads a published book", assertSucceeds(getDoc(doc(anon, "books/pub"))));
await check("anon can't read a draft book", assertFails(getDoc(doc(anon, "books/draft"))));
await check("anon can't read a book with no status", assertFails(getDoc(doc(anon, "books/old"))));
await check("anon published list query", assertSucceeds(getDocs(query(collection(anon, "books"), where("status", "==", "published"), orderBy(documentId())))));
await check("anon unfiltered list refused", assertFails(getDocs(collection(anon, "books"))));
await check("anon can't read the private document", assertFails(getDoc(doc(anon, "books/pub/private/admin"))));
await check("anon can't list the private documents", assertFails(getDocs(collectionGroup(anon.firestore, "private"))));
await check("signed-in customer can't read the private document", assertFails(getDoc(doc(user, "books/pub/private/admin"))));
await check("anon can't write a book", assertFails(setDoc(doc(anon, "books/new"), { status: "published", title: "x" })));
await check("anon can't write the private document", assertFails(setDoc(doc(anon, "books/pub/private/admin"), { costPrice: 0 })));
{
  const admin = signedIn("admin", { email: "owner@example.com", email_verified: true });
  await check("admin reads a draft book", assertSucceeds(getDoc(doc(admin, "books/draft"))));
  await check("admin lists every book", assertSucceeds(getDocs(collection(admin, "books"))));
  await check("admin reads the private document", assertSucceeds(getDoc(doc(admin, "books/pub/private/admin"))));
  // The admin reads private documents one book at a time: a collection-group read would cross every shop's folder.
  await check("admin can't read every shop's private documents (collection group)", assertFails(getDocs(collectionGroup(admin.firestore, "private"))));
  await check("admin writes the private document", assertSucceeds(setDoc(doc(admin, "books/pub/private/admin"), { costPrice: 7 }, { merge: true })));
  // Overview sales notes (admin/overview/overviewNotesStore.ts): admin-only, same shape as the boards.
  await check("admin saves the Overview notes", assertSucceeds(setDoc(doc(admin, "adminPrefs/overviewNotes"), { data: "[]", updatedAt: Date.now() })));
  await check("admin reads the Overview notes", assertSucceeds(getDoc(doc(admin, "adminPrefs/overviewNotes"))));
  await check("Overview notes refuse extra keys", assertFails(setDoc(doc(admin, "adminPrefs/overviewNotes"), { data: "[]", updatedAt: Date.now(), extra: 1 })));
  await check("Overview notes refuse a huge payload", assertFails(setDoc(doc(admin, "adminPrefs/overviewNotes"), { data: "x".repeat(200001), updatedAt: Date.now() })));
  for (const id of ["reports", "dayNotes"]) {
    await check(`admin saves ${id}`, assertSucceeds(setDoc(doc(admin, `adminPrefs/${id}`), { data: "[]", updatedAt: Date.now() })));
    await check(`signed-in customer can't read ${id}`, assertFails(getDoc(doc(user, `adminPrefs/${id}`))));
    await check(`anon can't write ${id}`, assertFails(setDoc(doc(anon, `adminPrefs/${id}`), { data: "[]", updatedAt: 1 })));
  }
  await check("other admin prefs docs stay closed", assertFails(setDoc(doc(admin, "adminPrefs/somethingElse"), { data: "[]", updatedAt: Date.now() })));
  await check("signed-in customer can't read the Overview notes", assertFails(getDoc(doc(user, "adminPrefs/overviewNotes"))));
  await check("anon can't write the Overview notes", assertFails(setDoc(doc(anon, "adminPrefs/overviewNotes"), { data: "[]", updatedAt: 1 })));
  // The combined admin's tour, seen on any device (admin/guides/seen.ts): admin-only, same shape.
  await check("admin marks the tour seen", assertSucceeds(setDoc(doc(admin, "adminPrefs/combinedTour"), { data: "tour-2", updatedAt: Date.now() })));
  await check("signed-in customer can't read the tour mark", assertFails(getDoc(doc(user, "adminPrefs/combinedTour"))));
  await check("anon can't write the tour mark", assertFails(setDoc(doc(anon, "adminPrefs/combinedTour"), { data: "done", updatedAt: 1 })));
  // Stockroom › QR codes' own codes (admin/stockroom/qrCodesStore.ts): admin-only, same shape.
  await check("admin saves the QR codes", assertSucceeds(setDoc(doc(admin, "adminPrefs/qrCodes"), { data: "[]", updatedAt: Date.now() })));
  await check("signed-in customer can't read the QR codes", assertFails(getDoc(doc(user, "adminPrefs/qrCodes"))));
  await check("anon can't write the QR codes", assertFails(setDoc(doc(anon, "adminPrefs/qrCodes"), { data: "[]", updatedAt: 1 })));
  // Stockroom › Sheets' switch (admin/stockroom/sheetsStore.ts): admin-only, same shape.
  await check("admin saves the sheet switch", assertSucceeds(setDoc(doc(admin, "adminPrefs/sheets"), { data: "{\"copy\":false}", updatedAt: Date.now() })));
  await check("signed-in customer can't read the sheet switch", assertFails(getDoc(doc(user, "adminPrefs/sheets"))));
  await check("anon can't write the sheet switch", assertFails(setDoc(doc(anon, "adminPrefs/sheets"), { data: "{}", updatedAt: 1 })));
  // Licence keys (functions/licenceKeys.js): admin-only.
  await check("admin saves licence keys", assertSucceeds(setDoc(doc(admin, "licenceKeys/pub"), { available: ["AAAA-1"], givenCount: 0, updatedAt: "2026-11-13" })));
  await check("signed-in customer can't read licence keys", assertFails(getDoc(doc(user, "licenceKeys/pub"))));
  await check("anon can't read licence keys", assertFails(getDoc(doc(anon, "licenceKeys/pub"))));
  // Customers' saved groups (admin/customerGroupsStore.ts): admin-only, same shape.
  await check("admin saves the customer groups", assertSucceeds(setDoc(doc(admin, "adminPrefs/customerGroups"), { data: "[]", updatedAt: Date.now() })));
  await check("signed-in customer can't read the customer groups", assertFails(getDoc(doc(user, "adminPrefs/customerGroups"))));
  await check("anon can't write the customer groups", assertFails(setDoc(doc(anon, "adminPrefs/customerGroups"), { data: "[]", updatedAt: 1 })));
  // The replies kept for next time (admin/savedReplies.ts): admin-only, same shape.
  await check("admin saves the kept replies", assertSucceeds(setDoc(doc(admin, "adminPrefs/savedReplies"), { data: "[]", updatedAt: Date.now() })));
  await check("signed-in customer can't read the kept replies", assertFails(getDoc(doc(user, "adminPrefs/savedReplies"))));
  await check("anon can't write the kept replies", assertFails(setDoc(doc(anon, "adminPrefs/savedReplies"), { data: "[]", updatedAt: 1 })));
  // Alerts hidden for now (admin/alertHidesStore.ts): admin-only, same shape.
  await check("admin saves the hidden alerts", assertSucceeds(setDoc(doc(admin, "adminPrefs/alertHides"), { data: "{}", updatedAt: Date.now() })));
  await check("signed-in customer can't read the hidden alerts", assertFails(getDoc(doc(user, "adminPrefs/alertHides"))));
  await check("anon can't write the hidden alerts", assertFails(setDoc(doc(anon, "adminPrefs/alertHides"), { data: "{}", updatedAt: 1 })));
  await check("other adminPrefs documents stay closed", assertFails(setDoc(doc(admin, "adminPrefs/somethingElse"), { data: "x", updatedAt: 1 })));
  const unverified = signedIn("imposter", { email: "owner@example.com", email_verified: false });
  await check("unverified admin email can't read the private document", assertFails(getDoc(doc(unverified, "books/pub/private/admin"))));
}

// contactMessages unchanged
await check("server-only throttle closed", assertFails(getDoc(doc(anon, "contact-email-throttle/x"))));
await check("server-only sign-in codes closed", assertFails(getDoc(doc(anon, "sign-in-codes/x"))));
await check("server-only hold owners closed", assertFails(getDoc(doc(anon, "stock-hold-owners/x"))));

// admin-only customer notes and marketing opt-outs
await check("anon can't read customer notes", assertFails(getDoc(doc(anon, "customerNotes/x"))));
await check("anon can't write customer notes", assertFails(setDoc(doc(anon, "customerNotes/x"), { email: "a@b.co", note: "", tags: [], updatedAt: "now" })));
await check("anon can't read opt-outs", assertFails(getDoc(doc(anon, "marketing-optout/x"))));
{
  const admin = signedIn("admin", { email: "owner@example.com", email_verified: true });
  await check("admin writes a customer note", assertSucceeds(setDoc(doc(admin, "customerNotes/x"), { email: "a@b.co", note: "Likes poetry", tags: ["wholesale"], updatedAt: "now" })));
  await check("admin keeps a brought-over customer's name and place", assertSucceeds(setDoc(doc(admin, "customerNotes/z"), { email: "b@b.co", note: "Brought over from your old shop", tags: [], name: "Ben", place: "Toronto, ON", updatedAt: "now" })));
  await check("admin note name too long refused", assertFails(setDoc(doc(admin, "customerNotes/z2"), { email: "b@b.co", note: "", tags: [], name: "x".repeat(101), updatedAt: "now" })));
  await check("admin keeps a client's phone", assertSucceeds(setDoc(doc(admin, "customerNotes/p"), { email: "c@b.co", note: "", tags: [], phone: "416 555 0100", updatedAt: "now" })));
  await check("this shop's owner can't write a client's phone in another shop", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "customerNotes/p"), { email: "c@b.co", note: "", tags: [], phone: "416 555 0100", updatedAt: "now" })));
  await check("admin note phone too long refused", assertFails(setDoc(doc(admin, "customerNotes/p2"), { email: "c@b.co", note: "", tags: [], phone: "1".repeat(41), updatedAt: "now" })));
  await check("admin note extra key refused", assertFails(setDoc(doc(admin, "customerNotes/y"), { email: "a@b.co", note: "", tags: [], updatedAt: "now", junk: 1 })));
  // Visit notes and before/after photos (Services plan 2): the team's only, bounded shape.
  const visit = { client: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", email: "c@b.co", day: "2026-11-17", note: "6N + 20 vol", photos: [{ path: "client-photos/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/before-1-x.jpg", kind: "before" }], createdAt: "now", updatedAt: "now" };
  await check("admin keeps a visit note", assertSucceeds(setDoc(doc(admin, "clientVisits/v1"), visit)));
  await check("admin reads a visit note", assertSucceeds(getDoc(doc(admin, "clientVisits/v1"))));
  await check("anon can't read a visit note", assertFails(getDoc(doc(anon, "clientVisits/v1"))));
  await check("anon can't write a visit note", assertFails(setDoc(doc(anon, "clientVisits/v2"), visit)));
  await check("visit note with a bad client refused", assertFails(setDoc(doc(admin, "clientVisits/v3"), { ...visit, client: "x" })));
  await check("visit note too long refused", assertFails(setDoc(doc(admin, "clientVisits/v4"), { ...visit, note: "x".repeat(4001) })));
  await check("visit note with nine photos refused", assertFails(setDoc(doc(admin, "clientVisits/v5"), { ...visit, photos: Array(9).fill(visit.photos[0]) })));
  await check("visit note extra key refused", assertFails(setDoc(doc(admin, "clientVisits/v6"), { ...visit, junk: 1 })));
  await check("this shop's owner can't read a visit note in another shop", assertFails(getDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "clientVisits/v1"))));
  await check("this shop's owner can't write a visit note in another shop", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "clientVisits/v7"), visit)));
  // Files kept with one client (Bookings plan 4, 3.2): the team's only; only the name changes after adding.
  const kept = { client: visit.client, email: "c@b.co", name: "Signed waiver.pdf", path: `client-files/${visit.client}/file-1-x.pdf`, size: 2048, type: "application/pdf", addedAt: "now" };
  await check("admin keeps a client file", assertSucceeds(setDoc(doc(admin, "clientFiles/f1"), kept)));
  await check("admin renames a client file", assertSucceeds(setDoc(doc(admin, "clientFiles/f1"), { ...kept, name: "Waiver 2026.pdf" })));
  await check("a client file's path can't change", assertFails(setDoc(doc(admin, "clientFiles/f1"), { ...kept, path: `client-files/${visit.client}/other.pdf` })));
  await check("anon can't read a client file", assertFails(getDoc(doc(anon, "clientFiles/f1"))));
  await check("a client file outside its client's folder refused", assertFails(setDoc(doc(admin, "clientFiles/f2"), { ...kept, path: "client-files/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/file-1-x.pdf" })));
  await check("a client file over 20 MB refused", assertFails(setDoc(doc(admin, "clientFiles/f3"), { ...kept, size: 20971521 })));
  await check("a client file extra key refused", assertFails(setDoc(doc(admin, "clientFiles/f4"), { ...kept, junk: 1 })));
  await check("this shop's owner can't read a client file in another shop", assertFails(getDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "clientFiles/f1"))));
  await check("this shop's owner can't write a client file in another shop", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "clientFiles/f5"), kept)));
  await check("admin reads opt-outs", assertSucceeds(getDoc(doc(admin, "marketing-optout/x"))));
  await check("admin can't write opt-outs", assertFails(setDoc(doc(admin, "marketing-optout/x"), { at: "now" })));
  // Overview › Your first week (plan 3.3)
  await check("admin ticks a first-week step", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { sellingToday: "online", done: { look: "now" }, updatedAt: "now" })));
  await check("admin hides the first-week list", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { hiddenAt: "now" }, { merge: true })));
  await check("first-week extra key refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { junk: 1 }, { merge: true })));
  // Choose your look (plan 6.3) and the guide's progress for the trial emails (plan 6.10)
  await check("admin records Choose your look", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "press-zine", at: "now", skipped: false } }, { merge: true })));
  await check("admin saves the guide's progress", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { progress: { steps: ["logo", "look"], done: ["look"], at: "now" } }, { merge: true })));
  await check("welcome records the admin look", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "press-zine", at: "now", adminLook: "paper" } }, { merge: true })));
  await check("welcome with an unknown admin look refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "press-zine", at: "now", adminLook: "neon" } }, { merge: true })));
  await check("Get started's look step records the welcome (firstRun)", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "catalogue", at: "now", firstRun: true } }, { merge: true })));
  await check("welcome with a firstRun that isn't yes/no refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "catalogue", at: "now", firstRun: "yes" } }, { merge: true })));
  await check("Get started's website step records its colour version", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "slow-season", style: "slow-season-terracotta", at: "now", firstRun: true } }, { merge: true })));
  await check("welcome with a colour version that isn't words refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "slow-season", style: 5, at: "now" } }, { merge: true })));
  await check("welcome with a colour version over 80 characters refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "slow-season", style: "x".repeat(81), at: "now" } }, { merge: true })));
  await check("this shop's owner can't record a website for another shop", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "firstWeek/start"), { welcome: { theme: "slow-season", style: "slow-season-terracotta", at: "now" } }, { merge: true })));
  await check("welcome with an extra key refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { welcome: { theme: "x", at: "now", junk: 1 } }, { merge: true })));
  await check("admin changes what the shop sells", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { sells: "mixed" }, { merge: true })));
  await check("admin changes the kinds of things the shop sells", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { productGroups: ["home", "beauty"] }, { merge: true })));
  await check("admin saves which side the shop leads with", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { leadSide: "products" }, { merge: true })));
  await check("an unknown lead side refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { leadSide: "books" }, { merge: true })));
  await check("this shop's owner can't set another shop's lead side", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "firstWeek/start"), { leadSide: "services" }, { merge: true })));
  await check("admin saves its own words for Something else", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { otherSells: "Surfboards", otherService: "Dog grooming" }, { merge: true })));
  await check("Something else words over 80 characters refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { otherSells: "x".repeat(81) }, { merge: true })));
  await check("Something else words must be words", assertFails(setDoc(doc(admin, "firstWeek/start"), { otherService: 5 }, { merge: true })));
  await check("this shop's owner can't write another shop's own words", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "firstWeek/start"), { otherSells: "Surfboards" }, { merge: true })));
  const typeChange = { at: "2026-11-26T12:00:00.000Z", from: "products", to: "both", before: { sells: "clothing", sellsProducts: false, leadSide: "services" }, website: "follow" };
  await check("admin keeps a change of type for Switch back", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { typeChange }, { merge: true })));
  await check("a change of type remembers the Book a time page was open", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { typeChange: { ...typeChange, before: { ...typeChange.before, bookingPage: true } } }, { merge: true })));
  await check("admin marks a change of type undone", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { typeChange: { ...typeChange, undoneAt: "2026-11-27T12:00:00.000Z" } }, { merge: true })));
  await check("a change of type to an unknown type refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { typeChange: { ...typeChange, to: "bank" } }, { merge: true })));
  await check("a change of type with extra keys refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { typeChange: { ...typeChange, before: { ...typeChange.before, plan: "both" } } }, { merge: true })));
  await check("this shop's owner can't write another shop's change of type", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "firstWeek/start"), { typeChange }, { merge: true })));
  await check("kinds of things that aren't a list refused", assertFails(setDoc(doc(admin, "firstWeek/start"), { productGroups: "home" }, { merge: true })));
  await check("this shop's owner can't change another shop's kinds of things", assertFails(setDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "firstWeek/start"), { productGroups: ["pets"] }, { merge: true })));
  await check("a product shop can't switch to services before Bookings is on", assertFails(setDoc(doc(admin, "firstWeek/start"), { sells: "hair" }, { merge: true })));
  await check("what the shop sells must be a known answer", assertFails(setDoc(doc(admin, "firstWeek/start"), { sells: "weapons" }, { merge: true })));
  await check("admin switches a way to sell on", assertSucceeds(setDoc(doc(admin, "firstWeek/start"), { ways: { events: true, rentals: false } }, { merge: true })));
  await check("a way to sell must be one of the six", assertFails(setDoc(doc(admin, "firstWeek/start"), { ways: { lottery: true } }, { merge: true })));
  await check("a way to sell is on or off, nothing else", assertFails(setDoc(doc(admin, "firstWeek/start"), { ways: { events: "yes" } }, { merge: true })));
  await check("ways to sell must be a list of switches", assertFails(setDoc(doc(admin, "firstWeek/start"), { ways: "events" }, { merge: true })));
  await check("admin can't add to what sign-up asked for", assertFails(setDoc(doc(admin, "firstWeek/start"), { alsoSells: ["events"] }, { merge: true })));
  await check("admin can't change the sign-up answer", assertFails(setDoc(doc(admin, "firstWeek/start"), { sellingToday: "fairs" }, { merge: true })));
  await check("admin can't change the plan", assertFails(setDoc(doc(admin, "firstWeek/start"), { plan: "both" }, { merge: true })));
}
await check("anon can't read the first week", assertFails(getDoc(doc(anon, "firstWeek/start"))));
await check("anon can't write the first week", assertFails(setDoc(doc(anon, "firstWeek/start"), { hiddenAt: "now" })));

// Inventory app link: per-order records are server-only; the admin reads the link's status document.
{
  const admin = signedIn("admin", { email: "owner@example.com", email_verified: true });
  await check("anon can't read inventory pushes", assertFails(getDoc(doc(anon, "inventoryPushes/x"))));
  await check("admin can't read inventory pushes", assertFails(getDoc(doc(admin, "inventoryPushes/x"))));
  await check("admin can't write inventory pushes", assertFails(setDoc(doc(admin, "inventoryPushes/x"), { net: { a: 1 } })));
  await check("admin reads the link status", assertSucceeds(getDoc(doc(admin, "systemStatus/inventoryLink"))));
  await check("admin can't write the link status", assertFails(setDoc(doc(admin, "systemStatus/inventoryLink"), { links: {} })));
  await check("anon can't read the link status", assertFails(getDoc(doc(anon, "systemStatus/inventoryLink"))));
}

// contactMessages: one plain sender address only (never a list the auto-reply could be sent to)
{
  const message = email => ({ name: "Ada", email, phone: "", subject: "Hi", message: "Hello", page: "/", status: "new", createdAt: serverTimestamp() });
  await check("contact form accepts one address", assertSucceeds(setDoc(doc(anon, "contactMessages/ok"), message("ada@example.com"))));
  for (const [name, email] of [["comma list", "a@x.com,b@y.com"], ["semicolon list", "a@x.com;b@y.com"], ["space list", "a@x.com b@y.com"], ["angle brackets", "Ada <a@x.com>"]]) {
    await check(`contact form refuses a ${name}`, assertFails(setDoc(doc(anon, `contactMessages/bad-${name.replace(/\W/g, "")}`), message(email))));
  }
  // Forms built in Studio (plan phase 5): a form name and up to 30 answers, in this shop's folder only.
  const answers = n => Array.from({ length: n }, (_, i) => ({ label: `Question ${i + 1}`, value: "yes" }));
  await check("a form's answers are accepted", assertSucceeds(setDoc(doc(anon, "contactMessages/form-ok"), { ...message("ada@example.com"), form: "Workshop sign-up", answers: answers(3) })));
  await check("a form with more than 30 answers is refused", assertFails(setDoc(doc(anon, "contactMessages/form-many"), { ...message("ada@example.com"), form: "Workshop", answers: answers(31) })));
  await check("a form name over 80 characters is refused", assertFails(setDoc(doc(anon, "contactMessages/form-long"), { ...message("ada@example.com"), form: "x".repeat(81), answers: [] })));
  await check("answers that aren't a list are refused", assertFails(setDoc(doc(anon, "contactMessages/form-map"), { ...message("ada@example.com"), form: "Workshop", answers: { a: 1 } })));
  await check("this shop's owner can't read another shop's form answers", assertFails(getDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "contactMessages/form-ok"))));
}

// Password pages (plan phase 5): the password sits apart in pagePasswords, the owner's only, in this shop's folder only.
{
  const admin = signedIn("admin", { email: "owner@example.com", email_verified: true });
  await check("the owner keeps a page's password", assertSucceeds(setDoc(doc(admin, "pagePasswords/p1"), { password: "letmein", updatedAt: "2026-12-02" })));
  await check("the owner reads a page's password", assertSucceeds(getDoc(doc(admin, "pagePasswords/p1"))));
  await check("a shopper can't read a page's password", assertFails(getDoc(doc(anon, "pagePasswords/p1"))));
  await check("a shopper can't set a page's password", assertFails(setDoc(doc(anon, "pagePasswords/p1"), { password: "mine" })));
  await check("a bookkeeper can't read a page's password", assertFails(getDoc(doc(signedIn("b1", { email: "books@press.test", email_verified: true, role: "bookkeeper" }), "pagePasswords/p1"))));
  await check("another shop's owner can't read this shop's page password", assertFails(getDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "pagePasswords/p1"))));
  await check("a password page itself stays hidden from shoppers", assertFails(getDoc(doc(anon, "pages/locked-page"))));
}

// clientErrors: written only by the Functions; shoppers can neither add nor read crash reports
await check("anon can't write a crash report", assertFails(setDoc(doc(anon, "clientErrors/x"), { message: "fake", count: 1 })));
await check("anon can't read crash reports", assertFails(getDoc(doc(anon, "clientErrors/x"))));

// marketplaces: what is listed on eBay and how far its sales were read; the server alone, not even the owner's browser
{
  const who = ["admin", { email: "owner@example.com", email_verified: true }];
  await check("anon can't read marketplaces", assertFails(getDoc(doc(anon, "marketplaces/ebay"))));
  await check("owner can't change marketplaces from a browser", assertFails(setDoc(doc(signedIn(...who), "marketplaces/ebay"), { since: "2026-12-24T00:00:00.000Z" })));
  await check("this shop's owner can't read another shop's marketplaces", assertFails(getDoc(doc(signedIn(...who, { shop: "s2" }), "marketplaces/ebay"))));
}

// Team roles (functions/roles.js): the owner address or a role on the pass opens the admin; only owners manage the Team
{
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const ownerRole = signedIn("o2", { email: "co@press.test", email_verified: true, role: "owner" });
  const staff = signedIn("s1", { email: "sam@press.test", email_verified: true, role: "staff" });
  const unverifiedStaff = signedIn("s2", { email: "kim@press.test", email_verified: false, role: "staff" });
  const stranger = signedIn("r1", { email: "reader@press.test", email_verified: true, role: "boss" });
  await check("staff reads a draft book", assertSucceeds(getDoc(doc(staff, "books/draft"))));
  await check("unverified staff can't", assertFails(getDoc(doc(unverifiedStaff, "books/draft"))));
  await check("unknown role can't", assertFails(getDoc(doc(stranger, "books/draft"))));
  await check("owner adds staff", assertSucceeds(setDoc(doc(owner, "members/sam@press.test"), { role: "staff", addedBy: "owner@example.com" })));
  await check("owner role adds staff", assertSucceeds(setDoc(doc(ownerRole, "members/lee@press.test"), { role: "staff" })));
  await check("owner reads the Team", assertSucceeds(getDocs(collection(owner, "members"))));
  await check("owner reads live visitors", assertSucceeds(getDoc(doc(owner, "live/" + new Date().toISOString().slice(0, 10)))));
  await check("staff can't read the Team", assertFails(getDocs(collection(staff, "members"))));
  await check("staff can't promote themselves", assertFails(setDoc(doc(staff, "members/sam@press.test"), { role: "owner" })));
  await check("Team role must be known", assertFails(setDoc(doc(owner, "members/x@press.test"), { role: "boss" })));
  await check("Team id is lower case", assertFails(setDoc(doc(owner, "members/X@press.test"), { role: "staff" })));
  await check("no Team entry for the owner address", assertFails(setDoc(doc(owner, "members/owner@example.com"), { role: "staff" })));
  await check("owner removes someone", assertSucceeds(deleteDoc(doc(owner, "members/lee@press.test"))));
  // Change role, name, Send invite again; sign-in times are the server's; the account holder's own entry stays.
  await check("owner changes a role", assertSucceeds(updateDoc(doc(owner, "members/sam@press.test"), { role: "bookkeeper", name: "Sam Lee" })));
  await check("a name is short text", assertFails(updateDoc(doc(owner, "members/sam@press.test"), { name: "x".repeat(81) })));
  await check("owner asks for the invite again", assertSucceeds(updateDoc(doc(owner, "members/sam@press.test"), { inviteRequestedAt: Timestamp.now() })));
  await check("owner can't fake a sign-in time", assertFails(updateDoc(doc(owner, "members/sam@press.test"), { lastSignInAt: Timestamp.now() })));
  await check("owner can't add with a sign-in time", assertFails(setDoc(doc(owner, "members/new2@press.test"), { role: "staff", joinedAt: Timestamp.now() })));
  await check("staff can't change a role", assertFails(updateDoc(doc(staff, "members/sam@press.test"), { role: "owner" })));
  await check("staff can't remove anyone", assertFails(deleteDoc(doc(staff, "members/sam@press.test"))));
  await check("the account holder's entry can't be removed", assertFails(deleteDoc(doc(ownerRole, "members/owner@example.com"))));
  await check("the account holder's entry can't be changed", assertFails(updateDoc(doc(ownerRole, "members/owner@example.com"), { role: "staff" })));
  // A fair helper may be added for today only; no other role may carry an end time, and it must be a time.
  await check("owner adds a helper for today", assertSucceeds(setDoc(doc(owner, "members/fay@press.test"), { role: "fairHelper", until: Timestamp.fromDate(new Date(Date.now() + 3600e3)) })));
  await check("only a helper has an end time", assertFails(setDoc(doc(owner, "members/sid@press.test"), { role: "staff", until: Timestamp.fromDate(new Date()) })));
  await check("an end time is a time", assertFails(setDoc(doc(owner, "members/fay@press.test"), { role: "fairHelper", until: "tonight" })));
  await check("staff can't write keys", assertFails(setDoc(doc(staff, "adminSecrets/stripe"), { secretKey: "x" })));
  await check("staff can't read keys", assertFails(getDoc(doc(staff, "adminSecrets/stripe"))));
  await check("staff reads webhook status", assertSucceeds(getDoc(doc(staff, "adminSecrets/stripeWebhookStatus"))));
  await check("owner writes keys", assertSucceeds(setDoc(doc(owner, "adminSecrets/stripe"), { secretKey: "x" })));
  // The author role is for the stockroom only: the owner may give it, but it opens nothing in the shop's admin.
  const author = signedIn("a1", { email: "ana@press.test", email_verified: true, role: "author" });
  await check("owner adds an author", assertSucceeds(setDoc(doc(owner, "members/ana@press.test"), { role: "author" })));
  await check("staff can't add an author", assertFails(setDoc(doc(staff, "members/new@press.test"), { role: "author" })));
  await check("author can't read a draft book", assertFails(getDoc(doc(author, "books/draft"))));
  await check("author can't write a book", assertFails(setDoc(doc(author, "books/pub"), { status: "published", title: "Changed" })));
  await check("author can't read private book fields", assertFails(getDoc(doc(author, "books/pub/private/admin"))));
  await check("author can't read the Team", assertFails(getDocs(collection(author, "members"))));
  await check("author can't promote themselves", assertFails(setDoc(doc(author, "members/ana@press.test"), { role: "owner" })));
  await check("author can't read webhook status", assertFails(getDoc(doc(author, "adminSecrets/stripeWebhookStatus"))));
  // The fair helper role (docs/combined-admin.md › Fair helpers plan) is for the stockroom's Fair till: the owner can
  // add one, and it opens nothing of the shop's.
  const helper = signedIn("h1", { email: "hal@press.test", email_verified: true, role: "fairHelper" });
  await check("owner adds a fair helper", assertSucceeds(setDoc(doc(owner, "members/hal@press.test"), { role: "fairHelper" })));
  await check("fair helper reads no order", assertFails(getDoc(doc(helper, "orders/o1"))));
  await check("fair helper reads no secret keys", assertFails(getDoc(doc(helper, "adminSecrets/stripe"))));
  await check("fair helper reads no customer list", assertFails(getDocs(collection(helper, "customers"))));
  await check("fair helper can't read the Team", assertFails(getDocs(collection(helper, "members"))));
  await check("fair helper can't promote themselves", assertFails(setDoc(doc(helper, "members/hal@press.test"), { role: "staff" })));
  // The bookkeeper role (plan 7.17): reads orders, gift cards and the daily figures; never books, customers, settings,
  // keys or the Team, and never writes anything.
  await env.withSecurityRulesDisabled(async ctx => {
    const db = folder(ctx.firestore());
    await setDoc(doc(db, "orders/BK-1"), { orderId: "BK-1", paymentStatus: "paid", total: 20, tax: 2, customer: { name: "Rae", email: "rae@press.test" }, createdAt: "2026-02-01" });
    await setDoc(doc(db, "giftCards/g1"), { last4: "AB12", balanceMinor: 2500 });
    await setDoc(doc(db, "customers/c1"), { email: "rae@press.test" });
    await setDoc(doc(db, "settings/website"), { storeName: "Press" });
  });
  const bookkeeper = signedIn("k1", { email: "kit@press.test", email_verified: true, role: "bookkeeper" });
  const unverifiedBookkeeper = signedIn("k2", { email: "kit@press.test", email_verified: false, role: "bookkeeper" });
  await check("owner adds a bookkeeper", assertSucceeds(setDoc(doc(owner, "members/kit@press.test"), { role: "bookkeeper" })));
  await check("bookkeeper reads an order", assertSucceeds(getDoc(doc(bookkeeper, "orders/BK-1"))));
  await check("bookkeeper lists orders", assertSucceeds(getDocs(query(collection(bookkeeper, "orders"), orderBy("createdAt", "desc")))));
  await check("bookkeeper reads a gift card balance", assertSucceeds(getDoc(doc(bookkeeper, "giftCards/g1"))));
  await check("bookkeeper reads the daily figures", assertSucceeds(getDoc(doc(bookkeeper, "analytics/seeded"))));
  await check("unverified bookkeeper reads no order", assertFails(getDoc(doc(unverifiedBookkeeper, "orders/BK-1"))));
  await check("bookkeeper reads no visit note", assertFails(getDoc(doc(bookkeeper, "clientVisits/v1"))));
  await check("bookkeeper can't change an order", assertFails(setDoc(doc(bookkeeper, "orders/BK-1"), { paymentStatus: "refunded" }, { merge: true })));
  await check("bookkeeper can't delete an order", assertFails(deleteDoc(doc(bookkeeper, "orders/BK-1"))));
  // Past orders brought over from the old shop (plan 23.7) are history only: the owner may delete one to undo an import.
  await env.withSecurityRulesDisabled((ctx) => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "orders/PAST-1"), { orderId: "PAST-1", source: "import", paymentStatus: "paid", paidAt: "2025-06-01T00:00:00Z", fulfillmentStatus: "delivered", total: 20 }),
    setDoc(doc(folder(ctx.firestore()), "orders/PAID-1"), { orderId: "PAID-1", paymentStatus: "paid", paidAt: "2025-06-01T00:00:00Z", total: 20 }),
  ]));
  await check("bookkeeper can't delete a brought-over order", assertFails(deleteDoc(doc(bookkeeper, "orders/PAST-1"))));
  await check("owner deletes a brought-over past order", assertSucceeds(deleteDoc(doc(owner, "orders/PAST-1"))));
  await check("owner still can't delete a paid order", assertFails(deleteDoc(doc(owner, "orders/PAID-1"))));
  await check("bookkeeper can't create an order as admin", assertFails(setDoc(doc(bookkeeper, "orders/BK-2"), { orderId: "BK-2", paymentStatus: "paid", total: 1 })));
  await check("bookkeeper reads no draft book", assertFails(getDoc(doc(bookkeeper, "books/draft"))));
  await check("bookkeeper writes no book", assertFails(setDoc(doc(bookkeeper, "books/pub"), { status: "published", title: "Changed" })));
  await check("bookkeeper reads no customer list", assertFails(getDocs(collection(bookkeeper, "customers"))));
  await check("bookkeeper reads no newsletter list", assertFails(getDocs(collection(bookkeeper, "newsletter"))));
  await check("bookkeeper can't change settings", assertFails(setDoc(doc(bookkeeper, "settings/website"), { storeName: "Mine" })));
  await check("bookkeeper reads no keys", assertFails(getDoc(doc(bookkeeper, "adminSecrets/stripe"))));
  await check("bookkeeper reads no Team", assertFails(getDocs(collection(bookkeeper, "members"))));
  await check("bookkeeper can't promote themselves", assertFails(setDoc(doc(bookkeeper, "members/kit@press.test"), { role: "owner" })));
  await check("bookkeeper writes no discount", assertFails(setDoc(doc(bookkeeper, "discounts/x"), { code: "FREE" })));
  await check("bookkeeper writes no audit log", assertFails(setDoc(doc(bookkeeper, "audit-log/x"), { action: "x" })));
  // Platform support ("act as this shop", functions/roles.js supportOf): staff access for an "edit" visit until its time,
  // custom sign-in only. A "view" visit (the default, plan 9.8) reads what staff read and changes nothing.
  const inTen = Math.floor(Date.now() / 1000) + 600;
  const support = signedIn("colophon-support", { firebase: { sign_in_provider: "custom" }, support: { by: "admin@platform.example", reason: "help", until: inTen, mode: "edit" } });
  const viewer = signedIn("colophon-viewer", { firebase: { sign_in_provider: "custom" }, support: { by: "admin@platform.example", reason: "look", until: inTen } });
  const lateSupport = signedIn("colophon-support", { firebase: { sign_in_provider: "custom" }, support: { by: "a", until: inTen - 1200 } });
  const fakeSupport = signedIn("g1", { email: "x@press.test", email_verified: true, firebase: { sign_in_provider: "google.com" }, support: { until: inTen } });
  // Which features the control room has off: the platform writes them, the owner's own saves carry them along unchanged.
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(folder(ctx.firestore()), "settings/website"), { storeName: "Press", featuresOff: ["reviews"], waysClosed: ["events"] }));
  await check("owner still saves their settings while a feature is off", assertSucceeds(setDoc(doc(owner, "settings/website"), { storeName: "Moth" }, { merge: true })));
  await check("owner can't switch a feature back on", assertFails(setDoc(doc(owner, "settings/website"), { featuresOff: [] }, { merge: true })));
  await check("owner can't open a closed way", assertFails(setDoc(doc(owner, "settings/website"), { waysClosed: [] }, { merge: true })));
  await check("owner can't drop the list by writing the settings whole", assertFails(setDoc(doc(owner, "settings/website"), { storeName: "Moth" })));
  await check("owner can't drop the list by deleting the settings", assertFails(deleteDoc(doc(owner, "settings/website"))));
  await check("support reads a draft book", assertSucceeds(getDoc(doc(support, "books/draft"))));
  await check("support can't read the Team", assertFails(getDocs(collection(support, "members"))));
  await check("support can't read keys", assertFails(getDoc(doc(support, "adminSecrets/stripe"))));
  await check("support after its time can't", assertFails(getDoc(doc(lateSupport, "books/draft"))));
  await check("a Google sign-in can't claim support", assertFails(getDoc(doc(fakeSupport, "books/draft"))));
  await check("a look-only support visit reads no visit note", assertFails(getDoc(doc(viewer, "clientVisits/v1"))));
  await check("an edit visit changes a book", assertSucceeds(setDoc(doc(support, "books/draft"), { status: "draft", title: "Unannounced" })));
  await check("a view visit reads a draft book", assertSucceeds(getDoc(doc(viewer, "books/draft"))));
  await check("a view visit reads the audit log", assertSucceeds(getDocs(collection(viewer, "audit-log"))));
  // The audit log is the shop's record of what was done, support visits included (the platform writes each "act as
  // this shop" there before the sign-in exists), so the admin only adds lines (admin/auditLog.ts): never changes or
  // removes one, the record of its own visit least of all.
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "audit-log/support-visit"), { type: "support", message: "Support visit: help", createdAt: "2026-11-04T08:00:00.000Z" }));
  const auditStaff = signedIn("s1", { email: "sam@press.test", email_verified: true, role: "staff" });
  const auditOwner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const line = { type: "settings", message: "Updated settings: storeName", createdAt: new Date().toISOString() };
  await check("staff adds an audit line", assertSucceeds(setDoc(doc(collection(auditStaff, "audit-log")), line)));
  await check("an edit visit adds an audit line", assertSucceeds(setDoc(doc(collection(support, "audit-log")), line)));
  await check("an edit visit can't delete the record of its visit", assertFails(deleteDoc(doc(support, "audit-log/support-visit"))));
  await check("an edit visit can't rewrite the record of its visit", assertFails(setDoc(doc(support, "audit-log/support-visit"), { ...line, message: "nothing" })));
  await check("staff can't delete an audit line", assertFails(deleteDoc(doc(auditStaff, "audit-log/support-visit"))));
  await check("owner can't rewrite an audit line", assertFails(setDoc(doc(auditOwner, "audit-log/support-visit"), { ...line, message: "nothing" })));
  await check("an audit line keeps its shape", assertFails(setDoc(doc(collection(auditStaff, "audit-log")), { ...line, by: "someone" })));
  await check("a view visit adds no audit line", assertFails(setDoc(doc(collection(viewer, "audit-log")), line)));
  // The change history (legal protection plan part 4) is the server's: the owner reads it, no browser writes or removes it.
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "change-history/c1"), { kind: "policy", key: "returns", before: "30 days.", after: "14 days.", at: "2026-12-08T10:00:00.000Z" }));
  await check("the owner reads the change history", assertSucceeds(getDoc(doc(auditOwner, "change-history/c1"))));
  await check("the owner can't rewrite the change history", assertFails(setDoc(doc(auditOwner, "change-history/c1"), { kind: "policy", key: "returns", before: "", after: "" })));
  await check("the owner can't delete the change history", assertFails(deleteDoc(doc(auditOwner, "change-history/c1"))));
  await check("the owner can't add to the change history", assertFails(setDoc(doc(collection(auditOwner, "change-history")), { kind: "price" })));
  await check("a shopper can't read the change history", assertFails(getDoc(doc(folder(env.unauthenticatedContext().firestore()), "change-history/c1"))));
  await check("this shop's owner can't read another shop's change history", assertFails(getDoc(doc(signedIn("admin", { email: "owner@example.com", email_verified: true }, { shop: "s2" }), "change-history/c1"))));
  await check("a view visit can't change a book", assertFails(setDoc(doc(viewer, "books/draft"), { status: "published" })));
  await check("a view visit can't change settings", assertFails(setDoc(doc(viewer, "settings/website"), { storeName: "Mine" })));
  await check("a view visit can't delete a page", assertFails(deleteDoc(doc(viewer, "pages/draft"))));
  await check("a view visit reads no Team", assertFails(getDocs(collection(viewer, "members"))));
  await check("a view visit reads no keys", assertFails(getDoc(doc(viewer, "adminSecrets/stripe"))));
  await check("author can't change settings", assertFails(setDoc(doc(author, "settings/website"), { x: 1 })));
  // The stockroom's file rules read settings/bookOwners to let an author in, so no browser may write it (not even the owner's).
  await check("owner can't write the author map", assertFails(setDoc(doc(owner, "settings/bookOwners"), { b1: "sam@press.test" })));
  // Connect Google's own record: the server reads Google's figures for that property, so the owner can't repoint it.
  await check("owner can't write what Connect Google set up", assertFails(setDoc(doc(owner, "adminSecrets/googleLink"), { propertyId: "123456789" })));
  await check("owner still writes the other private settings", assertSucceeds(setDoc(doc(owner, "adminSecrets/googleAnalytics"), { propertyId: "123456789" })));
  // URL redirects in numbered pages (plan 5.6): public to read like settings/redirects, written by the admin, pages 1–10.
  const redirectPage = { items: [{ from: "/old", to: "/books/b1" }], page: 1 };
  await check("owner writes redirect page 1", assertSucceeds(setDoc(doc(owner, "redirects/1"), redirectPage)));
  await check("staff writes redirect page 10", assertSucceeds(setDoc(doc(staff, "redirects/10"), redirectPage)));
  await check("owner clears a redirect page", assertSucceeds(deleteDoc(doc(owner, "redirects/10"))));
  await check("no redirect page 11", assertFails(setDoc(doc(owner, "redirects/11"), redirectPage)));
  await check("no made-up redirect page", assertFails(setDoc(doc(owner, "redirects/extra"), redirectPage)));
  await check("anon reads a redirect page", assertSucceeds(getDoc(doc(anon, "redirects/1"))));
  await check("anon lists the redirect pages", assertSucceeds(getDocs(collection(anon, "redirects"))));
  await check("anon reads the old redirects doc", assertSucceeds(getDoc(doc(anon, "settings/redirects"))));
  await check("anon can't write a redirect page", assertFails(setDoc(doc(anon, "redirects/1"), redirectPage)));
  await check("author can't write a redirect page", assertFails(setDoc(doc(author, "redirects/1"), redirectPage)));
  await check("bookkeeper can't write a redirect page", assertFails(setDoc(doc(bookkeeper, "redirects/1"), redirectPage)));
}

// The shop's plan on the platform (plan 6.6, 6.7): platform/plan is the shop's admins' to read, platform/status is
// public, and no browser writes either (the owner included). New orders on a paused plan are refused by the server
// (functions/planPause.test.js): the guest order rule is at the 1000-expression limit and doesn't read the status.
{
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const staff = signedIn("s1", { email: "sam@press.test", email_verified: true, role: "staff" });
  const bookkeeper = signedIn("k1", { email: "kit@press.test", email_verified: true, role: "bookkeeper" });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const setStatus = (access) => env.withSecurityRulesDisabled((ctx) => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "platform/status"), { access, updatedAt: "2027-01-01T00:00:00.000Z" }),
    setDoc(doc(folder(ctx.firestore()), "platform/plan"), { state: access === "open" ? "trial" : access, access, hasCard: false, link: "https://platform.example/account/billing?shop=x" }),
  ]));
  await setStatus("paused");
  await check("owner reads the plan", assertSucceeds(getDoc(doc(owner, "platform/plan"))));
  await check("staff reads the plan", assertSucceeds(getDoc(doc(staff, "platform/plan"))));
  await check("bookkeeper can't read the plan", assertFails(getDoc(doc(bookkeeper, "platform/plan"))));
  await check("a shopper can't read the plan", assertFails(getDoc(doc(reader, "platform/plan"))));
  await check("anon can't read the plan", assertFails(getDoc(doc(anon, "platform/plan"))));
  await check("anon reads the shop's status", assertSucceeds(getDoc(doc(anon, "platform/status"))));
  await check("owner can't write the plan", assertFails(setDoc(doc(owner, "platform/plan"), { state: "active", access: "open" })));
  await check("owner can't open the shop's status", assertFails(setDoc(doc(owner, "platform/status"), { access: "open" })));
  await check("owner can't delete the status", assertFails(deleteDoc(doc(owner, "platform/status"))));
  await check("staff can't write the plan", assertFails(setDoc(doc(staff, "platform/plan"), { state: "active" })));
  await check("anon can't write the status", assertFails(setDoc(doc(anon, "platform/status"), { access: "open" })));
  await check("no other platform document", assertFails(setDoc(doc(owner, "platform/other"), { x: 1 })));
  await setStatus("closed");
  await check("anon reads a closed shop's status", assertSucceeds(getDoc(doc(anon, "platform/status"))));
  await check("owner can't reopen a closed shop", assertFails(setDoc(doc(owner, "platform/status"), { access: "open" }, { merge: true })));
  await setStatus("open");
  await check("owner reads an open plan", assertSucceeds(getDoc(doc(owner, "platform/plan"))));
  // The control room's messages (code plan 19.14): the admins' to read, like the plan; nobody else reads or writes them.
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(folder(ctx.firestore()), "platform/messages"), { messages: [{ id: "m1", words: "Hello", level: "info", startsAt: "2026-11-01T00:00:00.000Z", endsAt: "2026-11-09T00:00:00.000Z" }] }));
  await check("owner reads the platform's messages", assertSucceeds(getDoc(doc(owner, "platform/messages"))));
  await check("staff reads the platform's messages", assertSucceeds(getDoc(doc(staff, "platform/messages"))));
  await check("a shopper can't read the platform's messages", assertFails(getDoc(doc(reader, "platform/messages"))));
  await check("anon can't read the platform's messages", assertFails(getDoc(doc(anon, "platform/messages"))));
  await check("owner can't write the platform's messages", assertFails(setDoc(doc(owner, "platform/messages"), { messages: [] })));
  await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(folder(ctx.firestore()), "platform/messages")));
  await env.withSecurityRulesDisabled((ctx) => Promise.all([deleteDoc(doc(folder(ctx.firestore()), "platform/status")), deleteDoc(doc(folder(ctx.firestore()), "platform/plan"))]));
  // Changes asked for by installed apps (functions/appRequests.js): admins read them in Settings › Apps; only the server writes.
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(folder(ctx.firestore()), "appRequests/r1"), { op: "order.dispatch", appName: "Parcel Pal", createdAt: "2026-11-04T15:00:00Z", status: "done" }));
  await check("owner reads app activity", assertSucceeds(getDocs(query(collection(owner, "appRequests"), orderBy("createdAt", "desc")))));
  await check("a shopper can't read app activity", assertFails(getDoc(doc(reader, "appRequests/r1"))));
  await check("anon can't read app activity", assertFails(getDoc(doc(anon, "appRequests/r1"))));
  await check("owner can't write an app request", assertFails(setDoc(doc(owner, "appRequests/r2"), { op: "order.dispatch" })));
  await check("owner can't answer an app request", assertFails(setDoc(doc(owner, "appRequests/r1"), { status: "refused" }, { merge: true })));
}

// Card pay links for stockroom invoices (functions/invoicePay.js): the team reads them, only Functions write.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "invoicePayLinks/aaaa"), { ref: "inv1", amountMinor: 5000, currency: "CAD", status: "open" }),
    setDoc(doc(ctx.firestore(), "shops/s2/invoicePayLinks/bbbb"), { ref: "inv2", amountMinor: 900, currency: "CAD", status: "open" }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  await check("owner reads an invoice pay link", assertSucceeds(getDoc(doc(owner, "invoicePayLinks/aaaa"))));
  await check("owner can't write an invoice pay link", assertFails(setDoc(doc(owner, "invoicePayLinks/aaaa"), { amountMinor: 1 }, { merge: true })));
  await check("a shopper can't read an invoice pay link", assertFails(getDoc(doc(reader, "invoicePayLinks/aaaa"))));
  await check("anon can't read an invoice pay link", assertFails(getDoc(doc(anon, "invoicePayLinks/aaaa"))));
  await check("owner can't read another shop's invoice pay link", assertFails(getDoc(doc(ownerS2, "invoicePayLinks/bbbb"))));
}

// Bookings (beta, functions/bookings.js): the team reads services, hours and bookings; only Functions write; nobody reads
// the per-day records; platform/features is admin-read and platform-written; another shop's bookings stay shut.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "bookings/b1"), { serviceName: "Studio visit", status: "confirmed", customer: { email: "reader@example.com" } }),
    setDoc(doc(folder(ctx.firestore()), "bookingServices/visit"), { name: "Studio visit", minutes: 30 }),
    setDoc(doc(folder(ctx.firestore()), "bookingSettings/main"), { live: true }),
    setDoc(doc(folder(ctx.firestore()), "bookingDays/2026-11-20"), { items: {} }),
    setDoc(doc(folder(ctx.firestore()), "platform/features"), { bookings: true }),
    setDoc(doc(ctx.firestore(), "shops/s2/bookings/b2"), { serviceName: "Their visit", status: "confirmed" }),
    setDoc(doc(ctx.firestore(), "shops/s2/bookingServices/visit2"), { name: "Their visit", minutes: 30 }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  await check("owner reads a booking", assertSucceeds(getDoc(doc(owner, "bookings/b1"))));
  await check("owner reads a booking service", assertSucceeds(getDoc(doc(owner, "bookingServices/visit"))));
  await check("owner reads the booking hours", assertSucceeds(getDoc(doc(owner, "bookingSettings/main"))));
  await check("owner can't write a booking", assertFails(setDoc(doc(owner, "bookings/b1"), { status: "cancelled" }, { merge: true })));
  await check("owner can't write a booking service", assertFails(setDoc(doc(owner, "bookingServices/visit"), { minutes: 5 }, { merge: true })));
  await check("owner can't read the booking days", assertFails(getDoc(doc(owner, "bookingDays/2026-11-20"))));
  await check("anon can't read a booking", assertFails(getDoc(doc(anon, "bookings/b1"))));
  await check("the customer can't read their booking directly", assertFails(getDoc(doc(reader, "bookings/b1"))));
  await check("anon can't write a booking", assertFails(setDoc(doc(anon, "bookings/b9"), { status: "confirmed" })));
  await check("anon can't write the booking days", assertFails(setDoc(doc(anon, "bookingDays/2026-11-21"), { items: {} })));
  await check("owner reads platform/features", assertSucceeds(getDoc(doc(owner, "platform/features"))));
  await check("anon can't read platform/features", assertFails(getDoc(doc(anon, "platform/features"))));
  await check("a customer can't read platform/features", assertFails(getDoc(doc(reader, "platform/features"))));
  await check("another shop's owner can't read this shop's platform/features", assertFails(getDoc(doc(ownerThereInS1, "platform/features"))));
  await check("owner can't turn bookings on", assertFails(setDoc(doc(owner, "platform/features"), { bookings: true })));
  await check("owner can't allow itself a way to sell", assertFails(setDoc(doc(owner, "platform/features"), { ways: { events: true } }, { merge: true })));
  // Settings › General › What you do: with Bookings on, a product shop may become a services shop and back.
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "firstWeek/start"), { sellingToday: "online", publishes: "books" }));
  await check("with Bookings on, a product shop switches to services", assertSucceeds(setDoc(doc(owner, "firstWeek/start"), { sells: "hair" }, { merge: true })));
  await check("and switches back to products", assertSucceeds(setDoc(doc(owner, "firstWeek/start"), { sells: "books" }, { merge: true })));
  await check("an owner switches a way to sell on in its own shop", assertSucceeds(setDoc(doc(owner, "firstWeek/start"), { ways: { events: true } }, { merge: true })));
  await check("another shop's owner can't switch a way to sell on in this shop", assertFails(setDoc(doc(ownerThereInS1, "firstWeek/start"), { ways: { events: true } }, { merge: true })));
  await check("a shop without Bookings stays shut, whatever another shop has", assertFails(setDoc(doc(ownerS2, "firstWeek/start"), { sells: "hair" }, { merge: true })));
  await check("owner can't read another shop's bookings", assertFails(getDoc(doc(ownerS2, "bookings/b2"))));
  await check("owner can't read another shop's booking services", assertFails(getDoc(doc(ownerS2, "bookingServices/visit2"))));
  await check("another shop's owner can't read this shop's bookings", assertFails(getDoc(doc(ownerThereInS1, "bookings/b1"))));
}

// Starter websites (control-room/starterSites.js): platform/starters is admin-read and platform-written, per shop.
{
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "platform/starters"), { order: ["aurel-editorial"], hidden: [], fresh: [], known: ["aurel-editorial"] }));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  await check("owner reads platform/starters", assertSucceeds(getDoc(doc(owner, "platform/starters"))));
  await check("anon can't read platform/starters", assertFails(getDoc(doc(anon, "platform/starters"))));
  await check("a customer can't read platform/starters", assertFails(getDoc(doc(reader, "platform/starters"))));
  await check("another shop's owner can't read this shop's platform/starters", assertFails(getDoc(doc(ownerThereInS1, "platform/starters"))));
  await check("owner can't change which starters show", assertFails(setDoc(doc(owner, "platform/starters"), { hidden: [] })));
}

// Product types that need a check (src/shared/typeApproval.ts): a wine stays a draft until platform/approvals says yes
// for wine in this shop; another shop's yes never counts here. The owner may ask (approvalRequests) but never answer.
{
  const ask = { typeId: "alcohol", typeName: "Wine, beer and spirits", note: "Licence 123", askedAt: "2026-11-18T12:00:00Z", state: "waiting" };
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), "shops/s2/platform/approvals"), { types: { alcohol: { state: "approved" } } }));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  await check("owner saves a wine as a draft", assertSucceeds(setDoc(doc(owner, "books/wine1"), { title: "Red", typeId: "alcohol", status: "draft" })));
  await check("owner can't publish a wine before it is checked", assertFails(setDoc(doc(owner, "books/wine1"), { title: "Red", typeId: "alcohol", status: "published" })));
  await check("another shop's yes doesn't count here", assertFails(setDoc(doc(owner, "books/wine2"), { title: "White", typeId: "alcohol", status: "published" })));
  await check("a type with no check publishes as before", assertSucceeds(setDoc(doc(owner, "books/tee1"), { title: "Tee", typeId: "tops", status: "published" })));
  await check("owner asks for a check", assertSucceeds(setDoc(doc(owner, "approvalRequests/alcohol"), ask)));
  await check("owner reads its ask", assertSucceeds(getDoc(doc(owner, "approvalRequests/alcohol"))));
  await check("owner can't answer its own ask", assertFails(setDoc(doc(owner, "approvalRequests/alcohol"), { ...ask, state: "approved" })));
  await check("owner can't ask for a type that needs no check", assertFails(setDoc(doc(owner, "approvalRequests/tops"), { ...ask, typeId: "tops" })));
  await check("owner can't approve itself", assertFails(setDoc(doc(owner, "platform/approvals"), { types: { alcohol: { state: "approved" } } })));
  await check("anon can't read the ask", assertFails(getDoc(doc(anon, "approvalRequests/alcohol"))));
  await check("another shop's owner can't read this shop's ask", assertFails(getDoc(doc(ownerThereInS1, "approvalRequests/alcohol"))));
  await check("another shop's owner can't ask in this shop", assertFails(setDoc(doc(ownerThereInS1, "approvalRequests/cbd"), { ...ask, typeId: "cbd" })));
  await check("owner reads its own answers", assertSucceeds(getDoc(doc(owner, "platform/approvals"))));
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "platform/approvals"), { types: { alcohol: { state: "approved" } } }));
  await check("once checked here, the wine goes on sale", assertSucceeds(setDoc(doc(owner, "books/wine1"), { title: "Red", typeId: "alcohol", status: "published" })));
  await check("a yes for wine doesn't cover CBD", assertFails(setDoc(doc(owner, "books/cbd1"), { title: "Oil", typeId: "cbd", status: "published" })));
}

// A product Colophon took down (platform/takenDown, src/shared/takenDown.ts) stays off sale until it is put back.
{
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "books/down1"), { title: "Knife", typeId: "tops", status: "archived" }),
    setDoc(doc(folder(ctx.firestore()), "books/live1"), { title: "Mug", typeId: "tops", status: "published" }),
  ]));
  await check("nothing was ever taken down: a product publishes", assertSucceeds(setDoc(doc(owner, "books/up1"), { title: "Up", typeId: "tops", status: "published" })));
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "platform/takenDown"), { items: { down1: { at: "2026-12-30T12:00:00Z", why: "It can't be sold here." } } }));
  await check("owner can still change a product that was taken down", assertSucceeds(setDoc(doc(owner, "books/down1"), { title: "Kitchen knife", typeId: "tops", status: "draft" })));
  await check("owner can't put it back on sale", assertFails(setDoc(doc(owner, "books/down1"), { title: "Kitchen knife", typeId: "tops", status: "published" })));
  await check("the shop's other products publish as before", assertSucceeds(setDoc(doc(owner, "books/up2"), { title: "Up", typeId: "tops", status: "published" })));
  await check("and save as before", assertSucceeds(setDoc(doc(owner, "books/live1"), { title: "Big mug", typeId: "tops", status: "published" })));
  await check("owner reads what was taken down and why", assertSucceeds(getDoc(doc(owner, "platform/takenDown"))));
  await check("owner can't take it off the list", assertFails(setDoc(doc(owner, "platform/takenDown"), { items: {} })));
  await check("shoppers can't read the list", assertFails(getDoc(doc(anon, "platform/takenDown"))));
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(folder(ctx.firestore()), "platform/takenDown"), { items: {} }));
  await check("once Colophon puts it back, it publishes", assertSucceeds(setDoc(doc(owner, "books/down1"), { title: "Kitchen knife", typeId: "tops", status: "published" })));
}

// Events and tickets (beta, functions/events.js): events, places and ticket orders are server-only. No browser reads or
// writes them, in its own shop or another: the admin and the website ask the server.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "events/e1"), { title: "Launch", status: "live" }),
    setDoc(doc(folder(ctx.firestore()), "eventPlaces/e1"), { sold: { g: 2 } }),
    setDoc(doc(folder(ctx.firestore()), "eventOrders/o1"), { eventId: "e1", status: "paid", customer: { email: "reader@example.com" }, ticketCodes: ["KRTW-2345"] }),
    setDoc(doc(ctx.firestore(), "shops/s2/events/e2"), { title: "Their launch", status: "live" }),
    setDoc(doc(ctx.firestore(), "shops/s2/eventOrders/o2"), { eventId: "e2", status: "paid" }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  for (const path of ["events/e1", "eventPlaces/e1", "eventOrders/o1"]) {
    await check(`owner can't read ${path} directly`, assertFails(getDoc(doc(owner, path))));
    await check(`owner can't write ${path}`, assertFails(setDoc(doc(owner, path), { status: "cancelled" }, { merge: true })));
    await check(`anon can't read ${path}`, assertFails(getDoc(doc(anon, path))));
    await check(`anon can't write ${path}`, assertFails(setDoc(doc(anon, path), { status: "paid" }, { merge: true })));
    await check(`another shop's owner can't read this shop's ${path}`, assertFails(getDoc(doc(ownerThereInS1, path))));
  }
  await check("the ticket holder can't read their ticket order directly", assertFails(getDoc(doc(reader, "eventOrders/o1"))));
  await check("anon can't make a ticket order", assertFails(setDoc(doc(anon, "eventOrders/o9"), { eventId: "e1", status: "paid" })));
  await check("owner can't read another shop's events", assertFails(getDoc(doc(ownerS2, "events/e2"))));
  await check("owner can't read another shop's ticket orders", assertFails(getDoc(doc(ownerS2, "eventOrders/o2"))));
}

// Donations & tips (beta, functions/giving.js): gifts, the owner's giving settings, blocked tries and the form key are
// server-only. No browser reads or writes them, in its own shop or another: the admin and the website ask the server.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "gifts/g1"), { status: "paid", amountMinor: 2500, customer: { email: "reader@example.com" } }),
    setDoc(doc(folder(ctx.firestore()), "givingSettings/main"), { amounts: [1000] }),
    setDoc(doc(folder(ctx.firestore()), "givingBlocked/2026-11-18"), { bot: 1, total: 1 }),
    setDoc(doc(folder(ctx.firestore()), "givingSecret/key"), { key: "k".repeat(64) }),
    setDoc(doc(folder(ctx.firestore()), "fundraisers/f1"), { status: "live", raisedMinor: 5000, goalMinor: 300000 }),
    setDoc(doc(ctx.firestore(), "shops/s2/gifts/g2"), { status: "paid", amountMinor: 1000 }),
    setDoc(doc(ctx.firestore(), "shops/s2/fundraisers/f2"), { status: "live", raisedMinor: 100 }),
    setDoc(doc(folder(ctx.firestore()), "fundraiserUpdates/u1"), { fundraiserId: "f1", status: "sent", subject: "News" }),
    setDoc(doc(folder(ctx.firestore()), "fundraiserUpdates/u1/sent/h1"), { at: "2026-11-18" }),
    setDoc(doc(ctx.firestore(), "shops/s2/fundraiserUpdates/u2"), { fundraiserId: "f2", status: "sent" }),
    setDoc(doc(folder(ctx.firestore()), "givingReceipts/2026"), { next: 4 }),
    setDoc(doc(folder(ctx.firestore()), "givingYearly/2026"), { status: "sent", sent: 3 }),
    setDoc(doc(folder(ctx.firestore()), "givingYearly/2026/sent/h1"), { at: "2027-01-02" }),
    setDoc(doc(ctx.firestore(), "shops/s2/givingReceipts/2026"), { next: 9 }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  for (const path of ["gifts/g1", "givingSettings/main", "givingBlocked/2026-11-18", "givingSecret/key", "fundraisers/f1", "fundraiserUpdates/u1", "fundraiserUpdates/u1/sent/h1", "givingReceipts/2026", "givingYearly/2026", "givingYearly/2026/sent/h1"]) {
    await check(`owner can't read ${path} directly`, assertFails(getDoc(doc(owner, path))));
    await check(`owner can't write ${path}`, assertFails(setDoc(doc(owner, path), { status: "refunded" }, { merge: true })));
    await check(`anon can't read ${path}`, assertFails(getDoc(doc(anon, path))));
    await check(`anon can't write ${path}`, assertFails(setDoc(doc(anon, path), { status: "paid" }, { merge: true })));
    await check(`another shop's owner can't read this shop's ${path}`, assertFails(getDoc(doc(ownerThereInS1, path))));
  }
  await check("the giver can't read their gift directly", assertFails(getDoc(doc(reader, "gifts/g1"))));
  await check("anon can't make a gift", assertFails(setDoc(doc(anon, "gifts/g9"), { status: "paid", amountMinor: 1 })));
  await check("owner can't read another shop's gifts", assertFails(getDoc(doc(ownerS2, "gifts/g2"))));
  await check("anon can't raise a fundraiser's total", assertFails(setDoc(doc(anon, "fundraisers/f1"), { raisedMinor: 300000 }, { merge: true })));
  await check("owner can't read another shop's fundraiser", assertFails(getDoc(doc(ownerS2, "fundraisers/f2"))));
  await check("owner can't read another shop's fundraiser update", assertFails(getDoc(doc(ownerS2, "fundraiserUpdates/u2"))));
  await check("anon can't queue a fundraiser update", assertFails(setDoc(doc(anon, "fundraiserUpdates/u9"), { status: "queued" })));
  await check("owner can't read another shop's receipt counter", assertFails(getDoc(doc(ownerS2, "givingReceipts/2026"))));
  await check("anon can't move a receipt counter back", assertFails(setDoc(doc(anon, "givingReceipts/2026"), { next: 1 })));
}

// Memberships (beta, functions/memberships.js): plans and memberships are server-only. The owner's Members page and the
// member's account tab ask the server; no browser reads or writes them, in its own shop or another.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "membershipPlans/p1"), { name: "Friends", interval: "month", priceMinor: 1500 }),
    setDoc(doc(folder(ctx.firestore()), "memberships/m1"), { state: "active", customer: { email: "reader@example.com", uid: "u1" }, planId: "p1" }),
    setDoc(doc(ctx.firestore(), "shops/s2/membershipPlans/p2"), { name: "Patrons", interval: "year", priceMinor: 9000 }),
    setDoc(doc(ctx.firestore(), "shops/s2/memberships/m2"), { state: "active", customer: { email: "reader@example.com", uid: "u1" } }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  for (const path of ["membershipPlans/p1", "memberships/m1"]) {
    await check(`owner can't read ${path} directly`, assertFails(getDoc(doc(owner, path))));
    await check(`owner can't write ${path}`, assertFails(setDoc(doc(owner, path), { state: "ended" }, { merge: true })));
    await check(`anon can't read ${path}`, assertFails(getDoc(doc(anon, path))));
    await check(`anon can't write ${path}`, assertFails(setDoc(doc(anon, path), { state: "active" }, { merge: true })));
    await check(`another shop's owner can't read this shop's ${path}`, assertFails(getDoc(doc(ownerThereInS1, path))));
  }
  await check("the member can't read their membership directly", assertFails(getDoc(doc(reader, "memberships/m1"))));
  await check("the member can't make themselves a member", assertFails(setDoc(doc(reader, "memberships/m9"), { state: "active", customer: { email: "reader@example.com" } })));
  await check("owner can't read another shop's plans", assertFails(getDoc(doc(ownerS2, "membershipPlans/p2"))));
  await check("owner can't read another shop's members", assertFails(getDoc(doc(ownerS2, "memberships/m2"))));
}

// Repeat deliveries (functions/repeatOrders.js): they hold a saved card, so they are server-only for everyone.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "repeats/r1"), { state: "active", customer: { email: "reader@example.com" }, card: { paymentMethod: "pm_1" } }),
    setDoc(doc(ctx.firestore(), "shops/s2/repeats/r2"), { state: "active", customer: { email: "reader@example.com" } }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  for (const [who, db] of [["owner", owner], ["the shopper", reader], ["anon", anon], ["another shop's owner", ownerThereInS1]]) {
    await check(`${who} can't read a repeat delivery directly`, assertFails(getDoc(doc(db, "repeats/r1"))));
    await check(`${who} can't change a repeat delivery directly`, assertFails(setDoc(doc(db, "repeats/r1"), { state: "ended" }, { merge: true })));
  }
  await check("owner can't read another shop's repeat deliveries", assertFails(getDoc(doc(ownerS2, "repeats/r2"))));
}

// Trade accounts (functions/tradeDesk.js): what a shop's stockists pay is private to its owner; a stockist hears its own
// prices from the server, never from here.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "tradeRules/main"), { percentOff: 40 }),
    setDoc(doc(folder(ctx.firestore()), "stockists/reader@example.com"), { name: "Harbour Goods", status: "asked" }),
    setDoc(doc(ctx.firestore(), "shops/s2/tradeRules/main"), { percentOff: 30 }),
    setDoc(doc(ctx.firestore(), "shops/s2/stockists/reader@example.com"), { name: "Harbour Goods", status: "approved" }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  for (const path of ["tradeRules/main", "stockists/reader@example.com"]) {
    await check(`owner can read ${path}`, assertSucceeds(getDoc(doc(owner, path))));
    await check(`owner can change ${path}`, assertSucceeds(setDoc(doc(owner, path), { note: "x" }, { merge: true })));
    for (const [who, db] of [["the stockist", reader], ["anon", anon], ["another shop's owner", ownerThereInS1]]) {
      await check(`${who} can't read ${path}`, assertFails(getDoc(doc(db, path))));
      await check(`${who} can't change ${path}`, assertFails(setDoc(doc(db, path), { status: "approved" }, { merge: true })));
    }
    await check(`owner can't read another shop's ${path}`, assertFails(getDoc(doc(ownerS2, path))));
  }
}

// The owner's rules (functions/ruleDesk.js): theirs alone, and how often each ran is only ever counted by the server.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(folder(ctx.firestore()), "ruleBook/main"), { big: { on: true } }),
    setDoc(doc(folder(ctx.firestore()), "ruleBook/runs"), { month: "2027-01", counts: { big: 2 } }),
    setDoc(doc(ctx.firestore(), "shops/s2/ruleBook/main"), { big: { on: true } }),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const reader = signedIn("u1", { email: "reader@example.com", email_verified: true });
  const ownerS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  await check("owner can read their rules", assertSucceeds(getDoc(doc(owner, "ruleBook/main"))));
  await check("owner can change their rules", assertSucceeds(setDoc(doc(owner, "ruleBook/main"), { big: { on: false } }, { merge: true })));
  await check("owner can read how often rules ran", assertSucceeds(getDoc(doc(owner, "ruleBook/runs"))));
  await check("owner can't change how often rules ran", assertFails(setDoc(doc(owner, "ruleBook/runs"), { counts: { big: 9 } })));
  for (const [who, db] of [["a customer", reader], ["anon", anon]]) {
    await check(`${who} can't read the rules`, assertFails(getDoc(doc(db, "ruleBook/main"))));
    await check(`${who} can't change the rules`, assertFails(setDoc(doc(db, "ruleBook/main"), { big: { on: true } })));
  }
  await check("owner can't read another shop's rules", assertFails(getDoc(doc(ownerS2, "ruleBook/main"))));
  await check("owner can't change another shop's rules", assertFails(setDoc(doc(ownerS2, "ruleBook/main"), { big: { on: false } })));
}

// "Try it first" (features/site/tryout.ts): a shopper adds one to one seen count of a running test, and nothing else.
{
  const test = { name: "New look", status: "running", startedAt: "2026-12-24T12:00:00.000Z", seenA: 0, seenB: 0, boughtA: 0, boughtB: 0 };
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(ctx.firestore(), "shops/s1/designTests/running1"), test),
    setDoc(doc(ctx.firestore(), "shops/s1/designTests/ended001"), { ...test, status: "done" }),
    setDoc(doc(ctx.firestore(), "shops/s2/designTests/theirs01"), test),
  ]));
  const owner = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const ownerInS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ref = (who, id = "running1") => doc(who, "designTests", id);
  await check("a shopper is counted for one half", assertSucceeds(updateDoc(ref(anon), { seenA: increment(1) })));
  await check("and for the other", assertSucceeds(updateDoc(ref(anon), { seenB: increment(1) })));
  await check("not by two at once", assertFails(updateDoc(ref(anon), { seenA: increment(2) })));
  await check("not for both halves at once", assertFails(updateDoc(ref(anon), { seenA: increment(1), seenB: increment(1) })));
  await check("a count can't go down", assertFails(updateDoc(ref(anon), { seenA: increment(-1) })));
  await check("a shopper can't say who bought", assertFails(updateDoc(ref(anon), { boughtB: increment(1) })));
  await check("a shopper can't rename or end a test", assertFails(updateDoc(ref(anon), { status: "done" })));
  await check("an ended test counts nobody", assertFails(updateDoc(ref(anon, "ended001"), { seenA: increment(1) })));
  await check("a shopper can't start a test", assertFails(setDoc(ref(anon, "made-up1"), test)));
  await check("a shopper can't read the counts", assertFails(getDoc(ref(anon))));
  await check("owner starts, reads and ends a test", assertSucceeds(setDoc(ref(owner, "mine0001"), test).then(() => getDoc(ref(owner, "mine0001"))).then(() => updateDoc(ref(owner, "mine0001"), { status: "done" }))));
  await check("owner can't read another shop's test", assertFails(getDoc(ref(ownerInS2, "theirs01"))));
  await check("owner can't change another shop's test", assertFails(updateDoc(ref(ownerInS2, "theirs01"), { boughtA: 9 })));
}

// Walls between shops (docs/shared-system.md). Shop s2 has its own records; nobody from s1's sign-in list may touch
// them, and nobody from s2's (or from no list at all) may touch s1's, whatever role or address the pass carries.
{
  await env.withSecurityRulesDisabled(ctx => Promise.all([
    setDoc(doc(ctx.firestore(), "shops/s2/books/draft2"), { status: "draft", title: "Their unannounced book" }),
    setDoc(doc(ctx.firestore(), "shops/s2/orders/o2"), { orderId: "o2", paymentStatus: "paid", customer: { email: "reader@example.com" }, total: 9 }),
    setDoc(doc(ctx.firestore(), "shops/s1/orders/o1"), { orderId: "o1", paymentStatus: "paid", customer: { email: "reader@example.com" }, total: 5 }),
  ]));
  const ownerHere = signedIn("o1", { email: "owner@example.com", email_verified: true });
  const ownerThere = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2", shop: "s2" });
  // The same people, pointed at the other shop's folder.
  const ownerHereInS2 = signedIn("o1", { email: "owner@example.com", email_verified: true }, { shop: "s2" });
  const ownerThereInS1 = signedIn("o9", { email: "owner2@example.com", email_verified: true }, { tenant: "tenant-s2" });
  const staffThereInS1 = signedIn("s9", { email: "sam@press.test", email_verified: true, role: "staff" }, { tenant: "tenant-s2" });
  const ownerRoleThereInS1 = signedIn("s8", { email: "x@press.test", email_verified: true, role: "owner" }, { tenant: "tenant-s2" });
  const noTenantOwner = signedIn("o7", { email: "owner@example.com", email_verified: true }, { tenant: "" });
  const customerThere = signedIn("u9", { email: "reader@example.com", email_verified: true }, { tenant: "tenant-s2" });
  const supportThere = signedIn("colophon-support", { firebase: { sign_in_provider: "custom" }, support: { by: "a", until: Math.floor(Date.now() / 1000) + 600, mode: "edit" } }, { tenant: "tenant-s2" });

  await check("owner reads their own shop's orders (control)", assertSucceeds(getDoc(doc(ownerHere, "orders/o1"))));
  await check("owner of the other shop reads their own orders (control)", assertSucceeds(getDoc(doc(ownerThere, "orders/o2"))));
  await check("owner can't read another shop's order", assertFails(getDoc(doc(ownerHereInS2, "orders/o2"))));
  await check("owner can't read another shop's draft book", assertFails(getDoc(doc(ownerHereInS2, "books/draft2"))));
  await check("owner can't write another shop's author map", assertFails(setDoc(doc(ownerHereInS2, "settings/bookOwners"), { b1: "sam@press.test" })));
  await check("owner can't write another shop's Connect Google record", assertFails(setDoc(doc(ownerHereInS2, "adminSecrets/googleLink"), { propertyId: "123456789" })));
  await check("owner can't write another shop's settings", assertFails(setDoc(doc(ownerHereInS2, "settings/website"), { info: { name: "Mine now" } })));
  await check("owner can't change another shop's features", assertFails(setDoc(doc(ownerHereInS2, "settings/website"), { featuresOff: ["reviews"] }, { merge: true })));
  await check("owner can't write another shop's QR codes", assertFails(setDoc(doc(ownerHereInS2, "adminPrefs/qrCodes"), { data: "[]", updatedAt: Date.now() })));
  await check("owner can't read another shop's licence keys", assertFails(getDoc(doc(ownerHereInS2, "licenceKeys/pub"))));
  await check("owner can't write another shop's licence keys", assertFails(setDoc(doc(ownerHereInS2, "licenceKeys/pub"), { available: ["X"], givenCount: 0, updatedAt: "2026-11-13" })));
  await check("owner can't write another shop's hidden alerts", assertFails(setDoc(doc(ownerHereInS2, "adminPrefs/alertHides"), { data: "{}", updatedAt: Date.now() })));
  for (const id of ["reports", "dayNotes"]) await check(`owner can't write another shop's ${id}`, assertFails(setDoc(doc(ownerHereInS2, `adminPrefs/${id}`), { data: "[]", updatedAt: Date.now() })));
  await check("owner can't write another shop's customer groups", assertFails(setDoc(doc(ownerHereInS2, "adminPrefs/customerGroups"), { data: "[]", updatedAt: Date.now() })));
  await check("owner can't write another shop's kept replies", assertFails(setDoc(doc(ownerHereInS2, "adminPrefs/savedReplies"), { data: "[]", updatedAt: Date.now() })));
  await check("owner can't write another shop's sheet switch", assertFails(setDoc(doc(ownerHereInS2, "adminPrefs/sheets"), { data: "{}", updatedAt: Date.now() })));
  await check("owner can't read another shop's live visitors", assertFails(getDoc(doc(ownerHereInS2, "live/" + new Date().toISOString().slice(0, 10)))));
  await check("owner can't list another shop's orders", assertFails(getDocs(collection(ownerHereInS2, "orders"))));
  await check("the other shop's owner can't read this shop's orders", assertFails(getDoc(doc(ownerThereInS1, "orders/o1"))));
  await check("the other shop's staff can't write this shop's books", assertFails(setDoc(doc(staffThereInS1, "books/new"), { status: "draft", title: "x" })));
  await check("an owner role from another shop opens nothing here", assertFails(getDoc(doc(ownerRoleThereInS1, "members/sam@press.test"))));
  await check("the owner's own address from no shop's sign-in list opens nothing", assertFails(getDoc(doc(noTenantOwner, "orders/o1"))));
  await check("a customer of another shop can't read this shop's orders by email", assertFails(getDocs(query(collection(customerThere.firestore, "shops/s1/orders"), where("customer.email", "==", "reader@example.com")))));
  await check("a support visit to another shop opens nothing here", assertFails(getDoc(doc(supportThere, "orders/o1"))));
  await check("nobody reads a shop's record", assertFails(getDoc(doc(ownerHere.firestore, "shops/s1"))));
  await check("nobody writes a shop's record", assertFails(setDoc(doc(ownerHere.firestore, "shops/s1"), { tenant: "tenant-s2" })));
  await check("nothing outside the shop folders", assertFails(setDoc(doc(ownerHere.firestore, "books/root"), { status: "published", title: "x" })));
  await check("anon still reads another shop's published book only", assertFails(getDoc(doc(anon.firestore, "shops/s2/books/draft2"))));
}

await env.cleanup();
console.log(failures ? `${failures} FAILED` : "ALL OK");
process.exit(failures ? 1 : 0);
