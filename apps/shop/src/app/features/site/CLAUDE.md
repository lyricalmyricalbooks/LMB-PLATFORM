# Storefront (shop pages, checkout, SEO, photos)

Shopper-facing pages, checkout (`src/app/Checkout.tsx` too), SEO and prerendering, photos and the storefront bundle. Every storefront part must be editable in Studio: read `src/app/admin/studio/CLAUDE.md` before adding one.

## Standing rules

### Extras a Studio switch turns on
- A new line, button or box goes in its own folder, `features/site/extras/<name>/`: the component, its tests and a `feature.ts` with its Style controls, words and click-to-edit regions. The registry picks it up, so edit none of the big lists by hand.
- `feature.ts` holds data only (shopper code reads it). Folders apply in name order unless one is anchored after another (`orderFeatures` in `extras/featureKit.ts`); a missing anchor throws.
- Move an older extra into a folder when you next change it.

### Authority and checkout
- Every price, total, discount, tip, fee, deposit, pickup, ship-by and tax line in the browser is display only; the server prices and charges, and only the order record's `paid` confirms an order. Never add a second sign-up or payment path to a page that links to another (Classes links to Book a time).
- Checkout steps and landing outcomes are events in `features/site/checkoutFlow.ts`, never new `useState` flags. Step components (`Checkout*Step.tsx`, `CheckoutOrderSummary.tsx`) are display only; state, checks and payment calls stay in `Checkout.tsx` (`checkoutWiring.test.ts`).
- Add any new shopper-editable order field to `cardAttemptKey`; `createCheckoutSubmission().reset()` runs only from `onPageRestored`. A missing or wrong-mode publishable key blocks payment; never fall back to hosted Checkout.
- Server refusals map to Text & labels words by code, never raw. Optional server asks (pickup times, bookings, membership) fail open, so checkout never blocks on them; ask only when the feature is live.
- No third-party IP lookup in the browser. Client and server exchange-rate freshness windows and bounds stay equal.

### Shop profile and addresses
- `src/lib/shopProfile.ts` is the only door to the shop's Firebase web settings, functions region and bot-check key; `public/shop-profile.js` must equal `DEFAULT_SHOP_PROFILE` (tested), all or nothing. Never put plan, test mode, payment account or emails in the profile (server-only).
- Canonical, `og:url` and JSON-LD links are built on `shopOrigin()` (`lib/canonicalUrl.ts`), never `window.location.origin`. Keep the template name `Your Press` in `index.html` (`scripts/indexShell.test.ts`); the front door (`functions/frontDoor.js`) swaps in the shop's name.
- Build product links with `productHref(slug)` / `productSegment()` (`lib/productHref.ts`), never a hard-coded `/books/`; code reading an address back accepts both `books` and `products` (`productSlugOf`, `isProductPath`).
- Product slugs stay unique and catalog records are never rewritten to fix one.

### Bundle and data
- The shopper entry stays free of Auth, the full Firestore SDK and `admin/api.ts`: get Lite through `lib/lite.ts` (`await lite()`), never a static Firebase import (`lib/shopperBundle.test.ts`).
- Animate with `m.*` under `LazyMotion`, never `motion.*`; no CSS `transition-all`/`transform` on a motion-animated element. Every third-party tag (analytics, Clarity, ad pixels) loads through `lib/afterPageLoad.ts`.
- Ad pixels load only after `consentAllows("marketing")`, never in the Studio preview, share links, the owner's browser or for robots; purchase events only for paid orders, with amount, currency and order number only.
- The catalog file (`dist/storefront-data.json`) never carries a field the Firestore path lacks, and both share transforms. Catalog triggers never use `retry: true` (`functions/catalogVersion.test.js`).
- Preview and prerender never write, send or email; feature pages answer Studio's preview from their `*Preview.ts` samples. Clocks and countdowns start after mount.
- Members-only page words never go into the public snapshot or design; they come from the server for members.

### Feature pages (bookings, events, classes, support, membership, rentals)
- Each is its own Studio surface with token-only `*Style.ts`, pure `*Rules.ts`, `*Ask.ts` requests and regions per part; all words in Text & labels with French twins in `frenchCopy.ts`.
- Header/footer links follow the server-kept `settings/website.*Live` flags (`tellWebsite`), never an admin write. Buyer/manage views reached by `?id&key` are noindex. Extend `scripts/studio-e2e.mjs` and the Studio fixture's query flag for a new page.
- Only `/book` may be framed (`firebase.json` `frame-ancestors`, `hostingConfig.test.ts`); never frame it in Studio's preview.

### Photos and Storage
- Never render `photos[n].url` for a shopper: use `photoSrcSet`/`smallPhotoUrl`; new grids pass `gridPhotoSizes` with their real columns. Frame-filling `<img>`s spread `framingStyle` beside `<PhotoToneDefs>` (`photoFraming.test.ts`).
- Keep `storageImageSweep`'s ladder equal to `BOOK_PHOTO_WIDTHS`. Never upload to a path later overwritten. Book `<video>`s start muted with `controls`; samples use `preload="none"`.

### SEO and feeds
- Private pages (account, checkout, tracking, previews) are noindex and stay out of the sitemap and prerender. A failed catalog read is never `fresh`, so it never shows "not found" or noindex.
- Star ratings come from approved reviews only; never fabricate reviews or ratings. JSON-LD written in markup goes through `safeJson` (`r2Security.test.ts`).
- `merchantFeed.mjs` keeps its own kind list (checked against `productKind`) and creator names equal to `bookCreators`; the social CSV comes from the same `merchantFeedItems`. Hosting serves feeds and root `*.json` `no-cache`.
- Live money that changes on screen carries `translate="no"`; never a page-wide `notranslate`.

## Feature notes

Before changing a feature, read its notes. `grep -n '^## ' docs/agent-notes/site.md` lists the older ones (it is long: read only your section); the newer ones are one file each in `docs/agent-notes/site/`. A new note is a new file there.
