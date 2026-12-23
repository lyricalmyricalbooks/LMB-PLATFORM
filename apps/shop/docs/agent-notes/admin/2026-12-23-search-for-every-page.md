# Search for every page and photo (platform search plan, stage 1, 23 December 2026)

Plan: https://claude.ai/artifact/KfBL9Pdpg6hvMDbRxNeV2D. Designs Julian picked: https://claude.ai/artifact/4hFnZATru3eKNbKMCto99G.

- **The check** (`src/shared/searchCheck.ts`) covers products, pages, posts, collections, services and events. Places come from
  `admin/searchPlaces.ts` `readSearchPlaces(settings)`. A new kind of page: add it to `CheckKind`, to `KEPT` in
  `functions/shopDo/search.js`, to `helper/seo.ts` and to the icons in `SearchPage.tsx`.
- **"Get found on Google"** (`helper/seo.ts`, `chat.ts improveSeo`) proposes one `search.words` change. The AI is never told of
  that action: the admin page writes the words. Lines carry a `key`; the yes sends `picks` (`shopActions.js picked`), so the
  owner can untick and reword. An action needs `pick: true` for that.
- **The home page's title** is kept in the published design and in Studio's draft. The second line is a `twin`: made with the
  first, never shown. Without it the next Publish would put the old title back.
- **"Describe my photos"** (`chat.ts describePhotos`, `helper/sitePhotos.ts`, `functions/shopDo/products.js photo.describe`):
  products, the website's parts (found with the designer's own field lists, loaded only when asked) and photos inside pages and
  posts. A step `img:<address>` in a line's `at` goes into HTML (`shopDo/common.js`). Only uploaded photos can be looked at.
  The server checks the photo is still where it was before writing.
- **The review card** is `helper/searchReview.tsx`, for both. A photo is a tile with its picture and no "Now", as there is
  nothing to compare.
- **AI words in Google Shopping** (`src/shared/aiWords.ts`): `book.aiWords` keeps a short mark of the words as written. While they
  still match, the feed sends `structured_title` / `structured_description` instead of the plain ones (Google reads the plain
  one if both are there). Words the owner typed in the chat are theirs. Anything new that writes a product's name or
  description with AI must call `withAiWords`.
- The Search page listens for `colophon:search-words` and looks again after a yes or an Undo.
- Try it: `admin-fixture.html?page=search-check&helper=on` (`&search=ready` for a finished shop), `?page=helper&helper=search`.
