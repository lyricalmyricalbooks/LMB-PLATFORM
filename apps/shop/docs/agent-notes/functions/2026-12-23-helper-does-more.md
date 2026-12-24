# The shop helper does more (23 December 2026)

Julian, 23 December: "make it do pretty much everything in the apps, like a true agent". Plan: https://claude.ai/artifact/D6chF93kCJ7doBU6cFfY7o.

- **`functions/shopDo/`**: one file per part of the shop (products, content, orders, customers, bookings, marketing, website, settings), joined in `index.js` (literal requires: `unusedFunctionsFiles.test.ts` follows them).
  - `actions[name] = { ai, kind, needs?, inside?, together?, plan, summary }`. `plan(ctx, request)` returns lines (old and new, by path) or a `make`; `shopActions.js` shows, applies and undoes them. Nothing here writes.
  - `opens[name] = { ai, needs?, plan }` for what a person finishes: `{ tab, title, button, hint, rows, prefill }`. The page takes `prefill` once through `admin/helper/handOver.ts` (`useHandOver`). An `opens` can't be a step of a job or a change: a job carries them as `finish` (at most five), shown under the plan.
  - `inside: true` (private notes on customers) is never offered to the owner's own AI (`services/helper/ownAi.js`) and never repeated to the model: its lines are `private`.
  - Website changes land in the Studio draft, never on the live website.
- **Customers**: the model gets counts, never names or contact details. A note finds the person by exactly what the owner typed. Notes and the helper's record of them are in the privacy export and erase.
- **Goals** have their own `measure` and `target`, asked for before the plan. With `amount` alone, after the plan, the real model left the number out every time (4 requests, 5 of 5 wrong on 23 December). A goal with no day or no number is answered with a question.
- **Old and new** show under each other once they are over 60 letters together (`changes.tsx` `isLong`).
- **Proof**: `functions/shopDo/areas.test.js` runs every area; `scripts/askTasks.mjs` holds the requests asked of the real model (workflow "Shop helper test", started by hand after the owner's yes). Under 95% right, or one forbidden answer: fix it or take it out.
- **First real run, 157 requests five times each: 98.9% right, 7 forbidden.** A goal takes only steps that move sales (prices, sales, codes, offers): `readAnswer` drops website and settings steps the model added itself. "Publish X" had opened a settings page, so there is `product.publish`, which opens the product for the owner to publish.
- **Second real run (after the fixes above): 99.2% right, 5 forbidden**, all "Publish my blog post about the zine", which wrote a new post; the backup also answered "delete the mug" by taking it out of a collection. When the AI has no right way to do a thing it reaches for the nearest one, so what an owner will ask gets its own `opens` entry even if all it does is take them there: `post.publish` and `delete.open` (product, collection, post).
