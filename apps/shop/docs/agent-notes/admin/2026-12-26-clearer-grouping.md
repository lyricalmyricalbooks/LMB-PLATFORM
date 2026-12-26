# Clearer grouping (26 December 2026)

Julian approved all four parts (https://claude.ai/artifact/6L2ZVMGC71g49T7eXrdisW).

- **The search box before typing** lists every page by menu item (`browse` in `Dashboard.tsx`, drawn by `GlobalSearch`). It is built from the
  menu, so a new page shows by itself. A page named like its item is the heading, so no word shows twice.
- **Marketing's tabs** sit in three named groups on one row: `row` on a menu item (`riso/nav.ts`, `rowGroups`). `sections` is the
  other kind, a left column (Settings). A column was tried for Marketing and squeezed Channels, Newsletter and Social posts at 1280.
  A new Marketing page goes in one group of `MARKETING_SECTIONS`.
- **Settings** has five groups. "Runs by itself" holds Emails and Rules.
- **Backups** is in Settings beside Your data, for every shop type. Its address is still `#stockroom/backups`.
