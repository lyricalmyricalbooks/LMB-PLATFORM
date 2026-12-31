# Package notes: overrides, major versions and what was removed

Moved from the shop's `CLAUDE.md` on 26 December 2026. The rules to follow stay there; this is the detail behind them.

- `overrides` in `pnpm-workspace.yaml` (and the same list in `package.json` for npm) pins `@grpc/grpc-js` ≥1.14.6 and `protobufjs` ≥7.6.5: every `firebase` release (to 13.1)
  still asks for `@grpc/grpc-js ~1.9`, which has a high advisory. Only Firestore's Node build loads it, never the browser.
  Keep the override until `@firebase/firestore` moves on. Functions run on firebase-admin 14, which has no
  `admin.firestore()` / `admin.auth()` namespace API: `functions/adminSdk.js` rebuilds that shape from the modular
  entry points (index.js, inventoryLinkStore.js and the restore/migration scripts get `admin` through it; the handler
  tests' fakes pass through unchanged). CI's "Cloud Functions load like the deploy" step requires `functions/index.js`
  on every PR, so a package update that breaks loading fails before merge instead of in Deploy Firebase.
- **Dependency majors (21 October 2026):** Vite 8 (Rolldown) names shared chunks after any module in them, so find a
  chunk by `moduleIds` (see `preloadShopChrome` in `vite.config.ts`), never by name. Storefront *and admin* animate with
  `m.*` from `motion/react` under App's `LazyMotion`: one `motion.*` anywhere puts motion's layout/drag engine into the
  shop's first load. TypeScript 7 is the native compiler with no JS API: scripts/tests that parse code import
  `@typescript/typescript6`. lucide-react 1
  has no brand icons (the social icons are simple-icons paths in `features/site/socialIconPaths.ts`). Vitest 5 benchmarks use the test context's
  `bench`. React 19's `renderToStaticMarkup` adds `<link rel="preload">` before images (tests that scan markup strip it).
- **Removed:** the unused shadcn/ui kit (`components/ui/`), its Radix packages and recharts went on 11 November 2026; MUI and Emotion in
  October 2026 (nothing imported them). The shop switches (plan 1.17: an old stockroom sign-in, old-address forwarding and the
  stockroom's Gmail and old-shop tools) were retired on 14 November 2026.
