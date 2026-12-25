# More languages (24 December 2026, Shopify level plan step 10)

An extra feature (`extras.languages`, off by default). English, French, Spanish and German; the shop's own is `design.language`.

- **Rules:** `src/shared/shopLanguages.ts` (languages on, where words live, swapping). `settings.languages.<lang>` is written
  only by `adminApi.setShopLanguage`.
- **The owner's words:** a product, page or post keeps `translations.<lang>` on itself; `of` holds a mark of the original, so
  the page can say it changed since. The website's own words are `settings/words-<lang>`, matched by the original text.
  `categories` and `collections` are never swapped: products find their category by name.
- **Built-in words:** `features/site/words/<lang>.ts`, one key for every `COPY_SCHEMA` key with the same `{blanks}`
  (`words.test.ts`). A new shopper word needs all of them. They load only for a visit in that language.
- **Storefront:** the first part of the address is the language (`/es/products/…`), given to the router as its base
  (`languageAddress.ts`). `inShopperLanguage` swaps the data once, where it is read. Changing language reloads the page.
- **Owner's renamed buttons** give way to the built-in word in another language; the shop's own voice (`OWN_VOICE`) stays
  until it is written.
- **Emails:** checkout sends `locale`; `functions/emailFrench.js` `emailLanguage` picks fr, es (`emailLanguages.js`), de or en.
  Marketing emails stay in the shop's language.
- **Page:** `admin/languages/` (Online store › Languages). `languageWork.ts` lists what there is to write.
- Not translated: category names, booking times' words beyond French, the owner's own email wording.
