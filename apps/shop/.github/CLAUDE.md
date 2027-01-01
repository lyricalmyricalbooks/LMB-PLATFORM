# This folder's workflows never run

Only the repo root's `.github/workflows/` run. These are kept because tests still read them (`scripts/hostingConfig.test.ts`, `deployConfig.test.ts`, `deployProject.test.ts`, `siteAddress.test.ts`): don't add to them, and don't look here for how a shop is released.

- **How a release goes out:** `docs/updating.md` and `services/release-runner/README.md` at the repo root.
- **Rules, indexes and Functions go live before the pages that need them,** and shops update at different times: a change works while some shops still run the version before.
- **Never deploy the rules straight from `firebase.json`.** `scripts/deployConfig.mjs` prepares them first.

## `firebase.json` hosting

- No catch-all rewrite: an unknown address is a real 404. A new top-level route in `App.tsx` goes in the rewrite regex (`scripts/hostingConfig.test.ts`).
- Header rules use `regex` sources, and one path never gets two values for a header.
- Only `/book` may be framed by other sites.
- A new published file that differs per shop goes in `PER_SHOP_FILES` (`scripts/deployConfig.mjs`) and `SITE_FILES` (`functions/frontDoor.js`).

Background on hosting, saved pages and the older workflows: `docs/agent-notes/site/2027-01-01-hosting-and-old-deploy-workflows.md`.
