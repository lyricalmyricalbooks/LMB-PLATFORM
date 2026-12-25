# See every product state while you style it (24 December 2026)

Sold out, sale, new, low stock, countdowns, extras, gift cards, sets and the back-in-stock box only show when a product
happens to be that way, so their settings changed nothing an owner could see. Now the page shows one of the owner's own
products in that state for as long as its settings are open, with a mint strip on top that says so and can hide it.

- **What makes a sample:** `features/site/productSamples.ts` (pure). It changes a copy of the product in the page's
  memory; nothing is saved and it is never an edit or an undo step.
- **How it reaches the page:** the editor posts `PRODUCT_SAMPLE`; `features/site/previewSample.ts` takes it only in a
  `?preview=true` page framed by the designer on the same address. Shoppers never even download the samples.
- **Which topic shows which:** `TOPIC_SAMPLES` in `settingSamples.tsx`. A new topic about a state only some products
  have needs a line there.
- **When it goes away:** closing the settings, Hide, "See it as a shopper", history, trying a look.
- **Basics is never empty:** a piece that is all words (gift card, extras, set) lists them in Basics.
- **Found by looking at the samples:** a product's own tag covered the Sold out badge in the same corner
  (`soldOutCornerRoom`); the gift card, question and notify boxes had no visible outline on a light website; the low stock
  words could be unreadable on a dark tag (`lowStockInk`); "Back" was listed as a word of a part that says "Paperback".
