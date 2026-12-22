# Shop helper: get found on Google (22 December 2026)

Julian asked for the helper to improve the shop's SEO, with AI writing, and approved it the same day.

- "Get found on Google" (or asking in plain words) runs `improveSeo()` in `helper/chat.ts`. `helper/seo.ts` holds the rules.
- It picks up to five products at a time (`SEO_AT_ONCE`): ones with missing or weak search words, and ones Google shows
  but people rarely open. Hidden products and products with almost no description are skipped: the AI has nothing true to work from.
- The words come from the existing `bookSeo` writing task, so they count towards the same monthly AI limit.
- AI words are refused when they are too long, too short, unchanged, or hold a number that is not in the product's own facts.
- It proposes one `product.update` (search title and description only). Nothing changes until the owner says yes, and it can be undone.
- What only the owner can do is listed under the change (home page words, photos, thin descriptions, shop pages), each with a link.
