# Stockroom feature notes

Dated notes, one section per feature. Read the section before changing that feature; add new ones here, not to `AGENTS.md`.

## Products sold in sizes (plan 10.5, 28 October 2026)
A product in sizes or colours is one stock item per size, each with its own ledger, so counting, sales and payouts work
exactly as for a book. Items of one product carry `group: { id, name }` (`src/lib/product-groups.js`); the catalogue
shows a group of two or more as one block (`catalogGroups`). The website link sends `product` (the product's name) with
each edition of a product that uses the shop's option picker; adding one such size from the website list then asks once
to add the other sizes (`addOtherSizes` in `main.js`, run last in `saveBookFromModal`). Books and their editions carry
no `product` and no group, so nothing changes for them. After a save the form closes with `closeM` + `resetBookForm`,
not `closeAddBookModal`: the latter's "Discard your unsaved changes?" prompt shares `m-confirm` and swallowed the next
question.

## Words for what the shop sells (plan 10.23, 29 October 2026)
A shop whose sign-up answer isn't a book answer (the profile's `sells`) reads "product", "maker" and "market" instead
of "book", "author" and "book fair" (`src/lib/shop-words.js`, the same swaps as the shop admin's `sells.ts`). The page's
own text is rewritten once at start-up (`applyPageWords(document.body)` in `main.js`): text, `placeholder`, `title`,
`aria-label` and `data-tip`; an `<option>` with no `value` first gets its old text as its value, so saved data never
changes; `[data-keep-words]` keeps a part as written. Messages built in code go through `words(...)` one by one. Never
run the words over owner data (product names, notes): a product called "Sketch book" must stay as named.
`tests/shop-words.test.js` scans the whole page for a clothing shop.

## Your stockroom is ready (plan 17.12, code plan 17.12)

A press with both apps (a shop and a stockroom) sees a one-screen check above All Books the first time its stockroom opens:
**Your stockroom is ready** (`src/lib/stockroom-ready.js`, rendered by `renderSetupGuide` in `main.js` into
`#stockroom-ready-check`). It says how many titles the stockroom holds, and that the shop's sales are linked to it. **Open
books** goes to the Books tab; **Got it** hides it in this browser (`localStorage`, key `stockroom-ready-check`). It never
shows for the author view, a stockroom-only press (its five-step guide shows instead, `setup-guide.js`) or the built-in profile.

The link itself is set up by the platform (`setup/later-steps.js`, step 16): every shop with both apps turns its stockroom
link on at setup and starts its sales from that day (Toronto time). A new press's own books are not the test catalogue, so
step 12 writes that catalogue for the test shop only. Tests: `tests/stockroom-ready.test.js`, `setup/later-steps.test.js`.

## Till payment sheet (v4 mockup 1j, 12 November 2026)
Charge on the till opens `#m-pos-sale-confirm` as one sheet: total in the header, **How they pay** pills
(`.pos-sheet-opt`, the same `#pos-payment-method` select as the till's own pills; `posSyncPaymentSeg` keeps both rows in
step), and for cash the quick amounts, **Cash given** and a Change due / Still to pay tile. Charge (`posSheetCharge`)
calls `posConfirmSale` exactly as before and waits while typed cash is short; no cash typed charges as before. Its
buttons are named actions (`startPosSheet` in `pos.js`), never inline handlers. Tests: `tests/pos-payment-sheet.test.js`.
