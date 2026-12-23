# Change the website by chatting (23 December 2026)

Julian approved steps 1 (home page) and 2 (every part of every page) of https://claude.ai/artifact/AWgSmde25y7g1iZ2pMcmLN. Test shops only: it shows where the Helper is on. Step 3 (a whole page from one sentence) is not approved. Why it doesn't go through `shopActions`: `docs/decisions/2026-12-23-website-by-chatting.md` (repo root).

- **The path.** `StudioHelper.tsx` builds the facts from the design in Studio (`siteFacts.ts`: short ids, words, settings, what can be added), asks `op: "website"` (`functions/shopWebsite.js`), turns the answer into checked edits (`helperEdits.ts` `readSite`) and draws `applySite(design, edits)`. The AI only picks from ids and values it was given. An id, value, colour or link that isn't allowed is dropped and the owner is told.
- **Nothing is in the draft until "Keep it".** Waiting edits live in the chat message (`site: { edits, status }`). `helperDesign` in `StudioEditor` is only sent to the preview. Autosave, Save draft and Undo never see it. Keep it is one `change()`, so one Undo takes it back. The edits are data, not a design, so they are applied to the page as it is *now*: work done while the AI was thinking stays.
- **One card waits at a time.** A new ask joins the waiting edits (`mergeEdits`; the same key is replaced) and the old card is "replaced". Undo on a row drops that edit and runs `working` again.
- **Publish.** "Publish it" or the Publish button at the top puts a card in the chat. Its yes keeps what waits and publishes. Where starter words are still on the page the normal Publish dialog opens instead ("look").
- **Another page.** The AI may answer with a page id; Studio opens that page and asks once more there.
- **Anything else** ("how much did I sell") answers `about: "other"` and goes on to the Helper's normal chat.
- **From the rest of the admin** the Helper offers "Open the designer" (`site.design` in `functions/shopDo/website.js`, place `studio/helper`), which opens Studio with the chat (`helper=1`) and says the same words there.
- **Phone:** the page above, the chat as a sheet below (`studioHelper.css`). The button floats, because the top bar has no room.
- **A new kind of setting** (a layout, a piece) needs a line in `siteFacts.ts` *and* an act in `helperEdits.ts`, plus a task in `scripts/siteTasks.mjs`. A new section type needs nothing: it comes from its registry entry. Photos are never chosen by the AI.
- **Tests:** `helperEdits.test.ts` (all starters), `scripts/siteTasks.mjs` (real model, on main, "Shop helper test" › site), `studio-e2e.mjs` "Ask the Helper", fixture `?helper=1`.
