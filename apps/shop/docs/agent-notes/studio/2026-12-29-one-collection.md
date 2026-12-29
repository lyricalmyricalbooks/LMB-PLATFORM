# A collection leads to the designer, and back (29 December 2026)

Follows `2026-12-29-one-product-one-order.md`.

- `collectionOnWebsite(collection)` draws two lines inside the collection's own "On your website" card (`WebsiteLinks inside`).
  A hidden collection has none: its page is closed. It replaced the menu's "Design this collection".
- The designer's list of pages now has the shop's collections beside its categories (`previewCollections`); before, only
  categories were listed, so a collection's page read "Choose a page".
- On a collection's page Parts starts with "Open this collection" (`shownCollection`, the admin place `collections/<id>`), and
  clicking its name or words no longer offers Shop categories, where a collection isn't kept (`nameKeptIn` in `MainSite.tsx`).
- A collection's or category's page is headed by its own name, so "Page title" leaves out the shop page's Title and line there
  and says where the name is kept (`named` in `StudioShopPart.tsx`). Before, typing in Title changed nothing on that page.
- Saving collections tells the open admin at once (`tellCollections`, `COLLECTIONS_SAVED`), so the designer has a new or renamed
  one without a reload, and "Back to designer" goes to a renamed collection's new address.
- `Dashboard.tsx` keeps which collection is open (`openCollection`), so Exit returns to it.
- Built-in parts of the shop page picked in Find stay on a category's or collection's page (`pageToTurnTo`).

Checked by `scripts/designer-links-check.mjs`.
