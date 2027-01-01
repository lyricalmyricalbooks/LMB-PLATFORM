# CLAUDE.md: shop

The platform's shop: storefront and admin, one React app, for bookshops, general shops and services shops. It began as a copy of Julian's own shop and has changed freely since.

**The repo root `CLAUDE.md` comes first and wins.** It has the rules on shop folders, test projects, design, pull requests and the end of a reply. Run this folder's commands from here, with pnpm.

## When two things pull apart, protect the higher one

1. **Checkout and payments:** money is never wrong, charged twice, or marked paid when it isn't.
2. **Buying:** every added field, step or redirect is a risk to the sale.
3. **Catalog and SEO.**
4. **Accessibility and trust:** labels, keyboard and focus keep working; policies, tax, consent and privacy stay whole.
5. **Maintainability.**

## Where the rest lives

Each area's rules sit next to its code. Claude Code loads them when you work there; other tools must open them.

- **`functions/CLAUDE.md`**: Cloud Functions, payments, stock, email, security rules.
- **`src/app/admin/CLAUDE.md`**: the admin.
- **`src/app/admin/studio/CLAUDE.md`**: Studio, the only theme editor.
- **`src/app/features/site/CLAUDE.md`**: shop pages, checkout, SEO, photos, bundle.
- **`src/shared/CLAUDE.md`**: rules shared by the shop and the server, and the shop's own currency, country and clock.
- **`.github/CLAUDE.md`**: hosting settings; the workflows there never run.

How a feature works, and why, is in `docs/agent-notes/<area>/` (one dated file each) and the older `docs/agent-notes/*.md`. A new must-follow rule goes in the area's guide, a feature's detail in a new note, and nothing else here (`scripts/claudeGuides.test.ts` checks the size). `docs/agent-notes/checks.md` explains each check; `older-notes.md` is history to search, not to read.

Rules that reach across areas:
- Everything a shopper sees is editable in Studio, with its words in Text & labels and no hard-coded colours.
- After a Studio change, end the reply with a plain-English click path using the real on-screen labels.
- Rules, indexes and Functions go live before the pages that need them.

## Commands

```bash
pnpm install --frozen-lockfile   # never plain npm install: it leaves out the optional React 19 packages
(cd functions && npm ci)         # a separate package (Node 22); pnpm test runs its tests too
pnpm dev                         # localhost:5173; /studio-fixture.html is the real Studio on made-up data
pnpm test                        # vitest; one file: pnpm vitest run path/to/file.test.ts
pnpm run typecheck               # both baselines are empty: any new error fails
pnpm run lint
pnpm run build                   # also writes the sitemap and ready-made pages to dist/
pnpm run build:shared            # after changing src/shared/
pnpm run test:studio             # browser checks; also test:a11y, test:admin-phone, test:page-budget, test:speed,
                                 # test:starters, test:studio-controls, test:storefront (CHROMIUM_PATH reuses a browser)
```

## Never do these

- **Never read or write outside `shops/<shopId>/`.**
- **Only `stripeWebhook` (`functions/index.js`) marks a Stripe order paid,** takes stock, counts a discount or records revenue. Orders start `unpaid`. No browser code and no recovery job does it instead. PayPal, manual and free orders keep their own server paths.
- **Never charge a total the browser worked out.** The server prices every order.
- **Stock is held on the server before payment** and checked again when it settles. If the hold can't be made, the checkout stops. A payment already taken without stock is shown to the owner, never hidden.
- **Gift-card balances move only with a confirmed payment.** Never write `giftCards/*` from the browser.
- **The stockroom link is never a payment path.** It may set stock and dispatch an order whose label was bought there, nothing more. Only `functions/inventoryLinkStore.js` reaches the stockroom's data.
- **`settings/*` is public.** Keys live only in `adminSecrets/*` (`admin/privateKeys.ts` strips them from every settings save) and Functions secrets. Unpublished designs stay in `themes/workspace` and `savedThemes/*`; shoppers read `getPublicSettings()`.
- **When what is read or written changes shape, change `firestore.rules` and `firestore.indexes.json` with it.**
- **Never add a catch-all rewrite to `firebase.json`:** an unknown address stays a 404.

## Auth & admin access

- Sign-in is Google: the shop's owner (`SHOP_OWNER_EMAIL`, `functions/shopConfig.js`) or a Team role (`functions/roles.js`), checked by the Functions (a signed-in, verified address) and the rules. Never loosen it or add an address without being told to.
- The page never holds the owner's address: `refreshMyRole` tells it after sign-in (`src/app/lib/ownerDevice.ts`).
- The site address and functions region come from the shop's profile (`public/shop-profile.js`) on the pages and from the shop's record on the server. Never write a `cloudfunctions.net` or `web.app` address by hand (`functionLink` in `shopConfig.js`).

## Verification

- Before pushing: `pnpm test`, `pnpm run typecheck`, `pnpm run lint`, plus the browser check for what you changed (Studio: `test:studio`; an admin page: `test:admin-phone` and `test:page-budget`).
- Focus, rich text, pop-overs and drag need a real browser; a jsdom test proves nothing there.
- A new or changed Studio control needs its baseline file (`AUDIT_UPDATE=1 node scripts/studio-control-audit.mjs`).
- Accessibility and page baselines only go down: fix, never raise.
- `scripts/unusedFiles.test.ts` fails on a `src/` file nothing reaches: wire it in or delete it.

## Traps

- Links and assets use the router and `import.meta.env.BASE_URL`, never a fixed root path. Every address the shop is built for is in `ALLOWED_ORIGINS` (`functions/index.js`).
- Animate with `m.*` from `motion/react`, never `motion.*`: one use puts the whole engine in the shop's first load.
- React 19's `inert` takes a boolean: `inert={true}`.
- Vite 8 names shared chunks after any module in them: find a chunk by `moduleIds`. TypeScript 7 has no JS API: scripts import `@typescript/typescript6`.
- Keep the `overrides` for `@grpc/grpc-js` and `protobufjs` in both `pnpm-workspace.yaml` and `package.json` (security fixes). Functions get `admin` from `functions/adminSdk.js`, never straight from firebase-admin.
- `figma:asset/…` imports resolve to `src/assets/`. SEO tags come from `src/app/lib/seo.ts`.
- More package traps: `docs/agent-notes/site/2026-12-26-package-notes.md`.

## Release note

A pull request that changes something owners or shoppers get (not docs or tests alone) adds one new file, `src/app/admin/updates/YYYY-MM-DD-NN-<id>.ts` (`export default { … } satisfies AppUpdate`; `NN` = the next number that day; shortcuts use ids from `riso/nav.ts`). Plain words, honest about what was checked. Never edit another's note.
