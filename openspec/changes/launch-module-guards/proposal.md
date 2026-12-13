# Phase 30 · Prevent disconnected modules

## Why

Tests can pass on helpers no deployed entry point reaches. Keep the known exceptions visible while integrations ship separately.

## Change

Extend the published-site inventory to include platform tooling and follow literal CommonJS references. Check the platform and shop server graphs independently. A reviewed exception that disappears or gains a caller must leave its list.

## Acceptance and release

Run `node --test unused-modules.test.js site/launchInventory.test.js` at the root and `pnpm exec vitest run scripts/unusedFunctionsFiles.test.ts` under apps/shop. In a disposable checkout add a JS module with only a test beside it in setup or functions. The correct guard must report its path. Remove the probe and repeat.

Merge through CI. This changes developer tooling only. No data edits or shop promotion are required. Revert the change if a build layout breaks static discovery.
