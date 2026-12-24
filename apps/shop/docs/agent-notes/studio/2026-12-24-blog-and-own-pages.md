# The blog and the owner's own pages have a short panel (24 December 2026)

Stage 7, second part, of the big designer plan. First part: `2026-12-24-built-in-pages.md`.

- The blog (`/journal`) is a page of its own in the designer: surface `journalPage`, region group `journalLayout`, words in the text
  group "Blog page". It used to draw the shop's header and footer twice and use colours that didn't exist. Now `StoreChrome` draws
  them once and `journalStyle.ts` follows the shop's colours, fonts and page edges.
- Layouts are `design.journalPage.pageJournalList` ("", "list", "lead") and `pageJournalPost` ("", "photo", "beside"). Nothing set is
  photo cards, and the title before the photo.
- `journalPreview.ts`: with no posts, the designer shows samples with the shop's own photos. Never on the live shop or a sample shop
  on the public website. `/journal/sample-1` in the designer is the newest real post, else a sample.
- "Each post" moves the preview to a post. `keepPanel` in `StudioEditor.tsx` keeps the panel open across that reload.
- A written page (`page:<slug>`) has layouts, a photo and colours of its own, for that page only. They use the custom-page settings
  (`pageAlign`, `pageTitleSizePx`…) on that page's surface, so More choices shows the same values. `PageView.tsx` now has
  `data-page-content` around what sits between header and footer: write selectors through it, not `[data-fm-store] > main`.
- When the page's words are a part (Page content), a photo beside them belongs to that part, so those two layouts aren't offered.
- `PagePartSpec.choices` is any extra row of pictures on a page's panel (bookings' services use it too).
- The Helper chat can't change these yet: teaching it needs a paid test run, which waits for the owner's yes.
