# The product page is made of parts (22 December 2026)

`BookDetail.tsx` no longer places its own rows. It hands the photos and buy card, "You may also like", the reviews and the
recently viewed row to `TemplateSections` through `ProductPartsContext` (`components/productParts.tsx`), and
`productPageSections` (`pageParts.ts`) says in which order they and the owner's sections come. `useSEO`, the one `h1` and the
prerender markers stay at page level. Pieces inside the card carry `data-fm-block` in the Studio preview only. A page test that
leaves the real sections out mocks `sectionRender` with `components/productParts.mock.tsx`, or the page draws nothing. How Studio edits it: `docs/agent-notes/studio/2026-12-22-product-page-parts.md`.
