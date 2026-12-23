# More ways to be found (platform search plan, stage 3, 23 December 2026)

- **The AI gets a page task's input as sent** (`PAGE_TASKS` in `aiWriter.js`): `bookFacts` keeps only a product's own fields, so a new task about a page or a group goes in that set, with a `handleAiWrite` test, or its facts are dropped.
- **Links that lead nowhere**: the front door tells `functions/missedPagesStore.js` about each GET it answers "not found". It is
  kept in the shop's `helperSearch/missed`: address, times, last day, and only the *name* of the website that sent them (or "own").
  Once an hour per address, 12 new ones an hour per shop, robots' addresses never. Reading the list drops what is over 28
  days old. `shared/missedPages.ts forwards()` picks the page each should go to, and nothing when two are as close.
- In the chat: `op: "missed"` reads, `op: "forward"` makes the card (`address.forward_these`, finisher `addRedirects`).
- **Blog ideas** (`shared/postIdeas.ts`): searches seen 10 times or more that no page is about, questions first, no AI. Before
  Google is connected, titles from the shop's own things. "Draft it" asks the Helper in words, so the draft is the usual one.
- **Introductions** (`shared/collectionIntros.ts`, AI task `collectionIntro`, action `search.intros`): shown collections with nothing
  said and two products or more inside; the AI gets only those products' own words. Five a round.
- **What a report's button does** is one list, `ReportDoes` (`helper/reports.ts`), run by `start()` in `helper/chat.ts`. Add new ones there.
- **Events**: `settings/website.eventPages`, written only by `events.js tellWebsite` (`sweepEventPages` fills it once for shops
  already open). In the sitemap as `/events?event=<id>`; not drawn as pages (`eachEvent: false`).
- **Videos** are photos with a `videoUrl`. In the sitemap and as `VideoObject` on the product page, unless Studio hides videos.
  `videoAddedAt` is kept from now on; an older video uses the product's first day, and with no day at all it is left out.
- **Links between pages**: a blog post with no products picked shows up to six it names in full (8 letters or more). A product with no
  category leads back to the first of the owner's own collections it is in.
- Try it: `admin-fixture.html?page=helper&helper=search` (`&missed=none`).
- `collectionIntro` takes phrases about today's stock out of the products' own words before the AI reads them (`withoutStockWords`):
  telling the AI not to repeat them wasn't enough on the test shop.
- A new photo's alt text starts as the product's name (`startingAlt`), so `describedAlt` is true for nearly every photo. To find
  photos worth describing use `needsDescribing` (`admin/photoStartAlt.ts`), as the Helper and the product editor do.
