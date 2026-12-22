# AGENTS.md — shop

Guide for the platform's shop: the storefront and the shop admin (`CLAUDE.md` only loads this file).

> [!NOTE]
> **This is the platform's copy of the shop** (`LMB-PLATFORM/apps/shop`), copied from the original press shop on 27 October
> 2026 and changed freely since. **The repo root `AGENTS.md` comes first and wins**: all shops share one Firebase project and
> each shop's data lives only under `shops/<shopId>/` (`docs/shared-system.md`); use test projects (`lmb-test-shop`) and
> placeholders, never a live project id, key or real email (`apps-isolation.test.js`). Pull requests, checks, merging and
> design rules are the root guide's. Run this folder's checks with pnpm from here.

## Priorities

When a change trades one of these against another, say so and protect the higher one:

1. **Checkout and payment integrity**: money is never wrong, double-charged, or marked paid when it isn't.
2. **Conversion and storefront UX**: treat every added field, step or redirect as a risk to the sale.
3. **Catalog and SEO quality.**
4. **Accessibility and trust**: policies, tax, consent and privacy stay intact; keep labels, keyboard use and focus working.
5. **Maintainability.**

## What this is

An e-commerce storefront + admin (one React single-page app) for any shop on the platform: bookshops, general shops and
services shops. Firebase (Firestore, Auth, Storage) and Cloud Functions handle payments, email and fulfilment.

## Tech stack

- **React 19 + TypeScript**, built with **Vite 8**.
- **React Router 8** (`react-router`) — client-side routing in `src/app/App.tsx`.
- **Tailwind CSS v4** (via `@tailwindcss/vite`) for styling. The admin's components are `src/app/admin/riso/components.tsx`;
  the unused shadcn/ui kit (`components/ui/`), its Radix packages and recharts were removed on 11 November 2026.
- **motion** (Framer Motion successor) for animations (MUI/Emotion were removed in October 2026: nothing imported them).
- **Firebase 13** client SDK (`src/lib/firebaseApp.ts` app + App Check; `src/lib/firebase.ts` full Firestore + Auth;
  `src/lib/firestoreLite.ts` shopper Firestore Lite — see the site guide, project
  `lmb-test-shop`). The inventory app's project (`lmb-test-stockroom`) is reached only by
  Cloud Functions for the inventory app link (see `functions/CLAUDE.md`). The shop switches (plan 1.17: an old
  stockroom sign-in, old-address forwarding and the stockroom's Gmail and old-shop tools) were retired on 14 November 2026.
- **Stripe** (or Square) for checkout, **Shippo** for address verification / shipping labels, all wired through Cloud
  Functions. Shop emails go out from the functions (Resend or SMTP via nodemailer, loaded lazily in `functions/index.js`);
  the platform's own emails (sign-up, bills) use `services/email` at the repo root (the Google Workspace mailbox).
- **Vitest** for tests.

## Layout

```
src/
  main.tsx                  App entry
  app/
    App.tsx                 Routes + top-level providers (Theme, Currency, Cart)
    CartContext.tsx         Cart state
    CurrencyContext.tsx     Multi-currency state
    Checkout.tsx            Checkout flow (calls Stripe via Cloud Functions)
    admin/                  Admin dashboard (route /admin/*) — catalog, orders,
                            discounts, reviews moderation, pages, theme editor,
                            analytics, shop settings. `api.ts` = Firestore calls.
                            `Dashboard.tsx` = the admin shell, `riso/` = its shared
                            pieces and Colophon colours.
    components/             MainSite, CartDrawer, shared storefront components
    features/site/          Storefront pages: BookDetail, CollectionPage,
                            Wishlist, Account, OrderTracking, Search, Reviews,
                            plus constants.ts / storeCopy.ts / types.ts
    lib/                    seo, wishlist, recentlyViewed, functionsBase helpers
  lib/                      firebase.ts, shopProfile.ts
  styles/                   Tailwind/global CSS, fonts
functions/                  Firebase Cloud Functions (Node 22, separate package)
  index.js                  All functions (Stripe, webhook, emails, sweeps)
  shared/                   Generated copies of src/shared rules (shipping, discounts, categories, promotions, addresses, pickup, pre-orders)
scripts/                    generate-sitemap, check-readability, verify-admin
firestore.rules / .indexes  Firestore security rules + indexes
storage.rules               Storage security rules
firebase.json / .firebaserc Firebase deploy config (project lmb-test-shop)
```

### Routes (`src/app/App.tsx`)
`/` storefront · `/books/:slug` · `/collections/:slug` · `/wishlist` ·
`/account/*` · `/page/:slug` · `/admin/*` · `/checkout` · `/track`

Pages are lazy-loaded via `React.lazy` + `Suspense`.

### Firestore collections
`books`, `authors`, `orders`, `discounts`, `reviews`, `pages`, `newsletter`,
`analytics`, plus a settings doc and audit log. Always check `firestore.rules`
before changing read/write shapes — rules are enforced server-side.

## Where the rest lives

This file holds the shop-wide facts and rules. Each area keeps its own guide next to its code, and Claude Code loads it
when you work there. **Before changing an area, read its guide** (Grep across `**/CLAUDE.md` finds any topic).
Add a new must-follow rule to the guide of the area you changed and feature detail as a new file,
`docs/agent-notes/<area>/YYYY-MM-DD-<topic>.md` (area: `admin`, `studio`, `site`, `functions`), not here and not in the older
notes files listed below, which are only corrected (`scripts/claudeGuides.test.ts` keeps this file short and checks the list).

- **`functions/CLAUDE.md`**: Cloud Functions, payments, email and server rules. Standing rules here; older feature notes in `docs/agent-notes/functions.md`.
- **`src/app/admin/CLAUDE.md`**: Admin dashboard. Standing rules here; older feature notes in `docs/agent-notes/admin.md`.
- **`src/app/admin/studio/CLAUDE.md`**: Studio (the theme editor). Standing rules here; older feature notes in `docs/agent-notes/studio.md`.
- **`.github/CLAUDE.md`**: Deployment and CI workflows. Sections: Deployment.
- **`src/shared/CLAUDE.md`**: Rules shared by the shop and the server (one TypeScript source, a generated copy in `functions/shared/`).
- **`src/app/features/site/CLAUDE.md`**: Storefront (shop pages, checkout, SEO, photos). Standing rules here; older feature notes in `docs/agent-notes/site.md`.

- `docs/agent-notes/checks.md`: how each check works. `docs/agent-notes/older-notes.md`: history to search, not to read whole.

Cross-cutting rules that live in those guides and apply everywhere:
- Everything shopper-facing must be editable in Studio, with words in Text & labels and no hard-coded colours
  (`src/app/admin/studio/CLAUDE.md` › Theme editor; enforced by the designer coverage tests).
- After every theme-editor change, end the reply with a plain-English click path in the admin (same file).
- Deploy order: Firestore rules, indexes and Functions go live before the frontend that needs them (`.github/CLAUDE.md`).
- Payment, stock and webhook authority stay on the server (`functions/CLAUDE.md`).

## Commands

```bash
pnpm install --frozen-lockfile   # never plain npm install: it leaves out the optional React 19 packages
(cd functions && npm ci)         # Cloud Functions are a separate package; pnpm test runs their tests too
pnpm dev                         # Vite dev server (localhost:5173); /studio-fixture.html = the real Studio on made-up data
pnpm test                        # vitest run
pnpm run typecheck               # both ratchet baselines are empty: any new error fails
pnpm run lint
pnpm run build                   # vite build + sitemap + prerender -> dist/
pnpm run build:shared            # after changing src/shared: regenerates functions/shared
pnpm run test:studio             # browser checks; also test:a11y, test:admin-phone, test:page-budget, test:speed,
                                 # test:starters, test:studio-controls, test:storefront (CHROMIUM_PATH reuses a browser)
```

## Project guardrails (do not violate)

- **One folder per shop.** Never read or write outside `shops/<shopId>/`; every new rule gets a two-shop check (root `AGENTS.md`).
- **The Stripe webhook is the single source of truth for Stripe-paid orders.** Only
  `stripeWebhook` (in `functions/index.js`) marks a Stripe order paid, decrements
  stock, counts discount redemptions, and records revenue. Orders are created
  `unpaid`. Never mark a Stripe order paid, adjust its inventory, or count its discount from
  client code or another Stripe recovery path. Preserve existing PayPal, manual/offline and free-order contracts.
- **Tracked inventory reservations:** acquire expiring server-only holds transactionally before creating a payment and revalidate them at settlement; reservation-store failures fail closed. Release on payment/cancel and surface any already-captured payment that can no longer reserve stock for admin reconciliation.
- **The inventory app link is never a payment path.** It may set a linked edition's stock to the inventory app's count
  (`functions/inventoryLinkJobs.js`, per-book transactions that skip anything changed during the run) and dispatch an order
  whose label was bought in the inventory app (same checks as Orders › Dispatch). It never marks orders paid, refunds them or
  touches Stripe/PayPal. Only `functions/inventoryLinkStore.js` reaches the inventory app's project (`functions/CLAUDE.md`).
- **Gift-card balances move only with a confirmed payment.** `priceOrder` (functions/index.js) prices every
  checkout path; gift cards are held with stock (`reserveCheckout`) and debited only inside the paid transaction
  (`settleGiftCards`), credited back once by a full refund. Never write `giftCards/*` from the browser (`functions/CLAUDE.md`).
- **Never trust client-computed totals** for the authoritative charge. Prices,
  shipping, tax, and discounts that determine what a customer is charged must be
  computed/validated server-side via the Stripe session. The client may *display*
  totals but must not *decide* them.
- **Admin access** is Google sign-in as the shop's owner (`SHOP_OWNER_EMAIL`) or a Team role, checked by the Functions and the
  rules (see Auth & admin access). Never loosen or bypass it, or add an address, without an explicit instruction.
- **Respect Firestore security rules.** When you change the shape of any
  read/write, update `firestore.rules` and `firestore.indexes.json` to match —
  rules are enforced server-side and a mismatch breaks the app in production.
- **Unpublished design work stays private.** The Studio draft and My themes live in admin-only
  `themes/workspace` and `savedThemes/*` (`admin/themeStore.ts`); shoppers read `getPublicSettings()`.
- **Secrets stay out of client-readable data too.** `settings/*` is publicly readable; never add UI that stores API secrets there (see Security notes).
- **Secrets stay out of the repo.** `STRIPE_SECRET_KEY`,
  `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, and `SHIPPO_API_TOKEN` are Firebase
  Functions secrets. Never hardcode, log, or commit them.
- **Mind the base path.** The shop is served from the root of Firebase Hosting
  (`https://lmb-test-shop.web.app`), but builds can use a sub-path (`SITE_BASE`). Use router-relative
  navigation and `import.meta.env.BASE_URL` for asset/links — never hardcode absolute root paths. The old
  GitHub Pages address only forwards (`.github/CLAUDE.md`); never point `SITE_URL` back at it.
- **CORS:** every address the storefront is built for must be in `ALLOWED_ORIGINS` in
  `functions/index.js` (`scripts/siteAddress.test.ts` checks the defaults; at deploy time
  `scripts/siteAddressCheck.mjs` refuses a `SITE_URL` that isn't allowed there or isn't serving the shop yet).
  See `.github/CLAUDE.md`. Never add a catch-all rewrite to `firebase.json` (unknown URLs must stay 404s).
- **SEO:** use the helpers in `src/app/lib/seo.ts`, and refresh the sitemap with
  `pnpm run build:sitemap` (it also runs as part of `pnpm run build`) when routes
  or products change.

## Auth & admin access

- Admin login is **Google sign-in**: the owner's address (`SHOP_OWNER_EMAIL`, `functions/shopConfig.js`) or a Team
  role (`functions/roles.js`). There is no password-based admin anymore. The page never holds the owner's address:
  `refreshMyRole` tells it to the owner and staff after sign-in (`src/app/lib/ownerDevice.ts` `rememberShopOwner`;
  only the owner's own browser keeps it). The rules get it filled in at deploy (`scripts/deployConfig.mjs`).
- **Per shop (plan 1.15):** site address and functions region come from `public/shop-profile.js` (`siteUrl`,
  `functionsRegion`) for the pages and build scripts (`scripts/shopProfile.mjs`), and from `SITE_URL`/`SHOP_SITE_URL`
  and `SHOP_FUNCTIONS_REGION` for the Cloud Functions (the deploy writes them from the profile). Never write a
  `cloudfunctions.net` or `web.app` address by hand (`functionLink` in `shopConfig.js`).
- Cloud Functions verify the Firebase ID token and require a verified admin
  email for privileged endpoints.

## Verification

- Before pushing: `pnpm test`, `pnpm run typecheck` and `pnpm run lint`, plus the browser check for what you changed (Studio:
  `test:studio`; an admin page: `test:admin-phone` and `test:page-budget`). The root guide lists the CI jobs.
- Prove UI work with real screenshots at desktop and phone width; a jsdom test is not proof for focus, rich text, popovers or drag.
- `npm run demo` at the repo root runs this shop, the stockroom and the Functions on emulators.
- A new or changed Studio control needs its baseline file (`AUDIT_UPDATE=1 node scripts/studio-control-audit.mjs`).
- Accessibility and page baselines only go down: fix, never raise.
- `scripts/unusedFiles.test.ts` fails on a `src/` file nothing reaches: wire it in or delete it.
- How each check works, and its history: `docs/agent-notes/checks.md`.

## Security notes

- **Secret keys live only in admin-only `adminSecrets/*`** (`stripe`: `secretKey`/`testSecretKey`,
  `resend`: `apiKey`, `gmail`: `appPassword`). `admin/privateKeys.ts` strips them from every
  `settings/website` / `settings/notifications` write (`adminApi.updateSettings`, `saveNotificationSettings`);
  the UI only sees `*Stored` flags. Opening Settings moves any legacy public copy automatically.
  Functions read `adminSecrets` first (`withPrivateStripeKeys`, `readAdminSecret`), then legacy settings, then
  Functions secrets. Keys ever entered before this change were public — rotate them.

## Conventions & gotchas

- Path alias `@` → `src/` (see `vite.config.ts`).
- `package.json` `pnpm.overrides` pins `@grpc/grpc-js` ≥1.14.6 and `protobufjs` ≥7.6.5: every `firebase` release (to 13.1)
  still asks for `@grpc/grpc-js ~1.9`, which has a high advisory. Only Firestore's Node build loads it, never the browser.
  Keep the override until `@firebase/firestore` moves on. Functions run on firebase-admin 14, which has no
  `admin.firestore()` / `admin.auth()` namespace API: `functions/adminSdk.js` rebuilds that shape from the modular
  entry points (index.js, inventoryLinkStore.js and the restore/migration scripts get `admin` through it; the handler
  tests' fakes pass through unchanged). CI's "Cloud Functions load like the deploy" step requires `functions/index.js`
  on every PR, so a package update that breaks loading fails before merge instead of in Deploy Firebase.
- React is 19 (react-router 8 needs ≥19.2.7): `inert` takes a boolean (`inert={true}`; an empty string now means off — see `inertWhen` in `StudioEditor.tsx`).
- **Dependency majors (21 October 2026):** Vite 8 (Rolldown) names shared chunks after any module in them, so find a
  chunk by `moduleIds` (see `preloadShopChrome` in `vite.config.ts`), never by name. Storefront *and admin* animate with
  `m.*` from `motion/react` under App's `LazyMotion`: one `motion.*` anywhere puts motion's layout/drag engine into the
  shop's first load. TypeScript 7 is the native compiler with no JS API: scripts/tests that parse code import
  `@typescript/typescript6`. react-resizable-panels 4 reads bare-number sizes as pixels (use `"24%"`). lucide-react 1
  has no brand icons (the social icons are simple-icons paths in `features/site/socialIconPaths.ts`). Vitest 5 benchmarks use the test context's
  `bench`. React 19's `renderToStaticMarkup` adds `<link rel="preload">` before images (tests that scan markup strip it).
- `figma:asset/...` imports resolve to `src/assets/` via a custom Vite plugin.
- The site lives at the root of its Firebase Hosting address, but builds can still use a sub-path (`SITE_BASE`) — be
  careful with absolute paths/links; prefer router-relative navigation and `import.meta.env.BASE_URL`.
- Money/checkout logic is security-sensitive: never trust client-computed totals
  for the authoritative charge — the Stripe session/webhook path is the source
  of truth.
- Admin UI composes `admin/riso/components.tsx` (buttons, fields, Dialog, DataTable, states); don't add a second kit.
- Tests live next to source as `*.test.ts` (e.g. `features/site/*.test.ts`).

## After a change

- **Release note:** a PR that changes something owners or shoppers get (not docs or tests alone) adds one file, `src/app/admin/updates/YYYY-MM-DD-NN-<id>.ts`
  (`export default { … } satisfies AppUpdate`; `NN` = the next number that day; shortcuts use ids from `riso/nav.ts`). Never edit
  another PR's note. Plain words, honest about what was checked; it shows in the admin's What's new box.
- **Next moves:** end the reply with the list the root guide describes, written for the shop owner.
