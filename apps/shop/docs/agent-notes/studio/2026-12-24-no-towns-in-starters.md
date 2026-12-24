# No towns in the starters' sample sentences (24 December 2026)

Julian: no shop may be assumed to be in Toronto. A shop keeps a starter's sample sentences until it rewrites them.

- No starter text names a town, street, province or home country, in English (`starterMaker/*.ts`, `starterPages.ts`) or
  French (`demoShop/french/*.ts`, whose keys are the English words, so change both). `starterNoTowns.test.ts` checks it.
- Say "nearby", "our workshop", "to another country". Where a product was made abroad (Porto, Iceland) can stay: it is about
  the product, not the shop.
- Map, opening hours and visit-card addresses in a sample are "12 Mill Street". On a real shop `generalSettings`
  (`presetContent.ts`) swaps them for the shop's own town, or leaves them out. A new section type with an address needs a line there.
- A word change on a home page's first two screens needs the card pictures retaken (`scripts/starter-thumbs.mjs`).
